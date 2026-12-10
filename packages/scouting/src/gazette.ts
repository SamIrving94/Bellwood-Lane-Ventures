/**
 * The Gazette — UK government's official journal of public notices.
 *
 * Probate notices over £5k estate value are legally required to be
 * published here under the Trustee Act 1925 (s.27). Every notice
 * includes the deceased's last address (a property) plus solicitor
 * details. Free public REST API, no API key.
 *
 * ---------------------------------------------------------------------------
 * API contract (re-derived 29 Jul 2026 from The Gazette's official developer
 * documentation — github.com/TheGazette/DevDocs, `notice/notice-feed.md`)
 * ---------------------------------------------------------------------------
 *
 * WHY THIS FILE WAS REWRITTEN: the previous implementation requested
 *   /all-notices/notice/data.json?noticetype=deceased-estates
 * and had been returning `Gazette list HTTP 500` every day since at least
 * 27 Jul 2026. `noticetype` is NOT a parameter in The Gazette's documented
 * contract, and `deceased-estates` is not a value it accepts anywhere — the
 * filter is expressed as a CATEGORY PATH SEGMENT, not a query parameter.
 * A bogus filter parameter is the most likely trigger for the 500 (an
 * unparseable facet reaching the search backend), and it is wrong regardless
 * of what the server does with it.
 *
 * CONFIRMED AGAINST THE LIVE SERVER, 2026-07-30T05:15:47Z. The corrected URL
 * returned HTTP 200 with a populated `entry[]` (`f:total` ≈ 879,922 Deceased
 * Estates notices) while the old `?noticetype=deceased-estates` shape was
 * still 500ing. So the outage was ours, not theirs.
 *
 * That response is checked in verbatim as
 * `__tests__/fixtures/gazette-list-live-2026-07-30.json` and asserted against
 * in `__tests__/gazette-live-shape.test.ts`, so a future drift in the real
 * feed shape breaks a test rather than the daily cron. Re-capture with:
 *
 *   curl -sS -H 'Accept: application/json' \
 *     'https://www.thegazette.co.uk/wills-and-probate/notice/data.json?noticecode=2903&results-page=1&results-page-size=10'
 *
 * Two things that sample made obvious, both already handled below: a
 * meaningful share of notices are OVERSEAS (South Africa, Mauritius, Nigeria
 * in a single page of ten) and are dropped by the UK-postcode requirement in
 * `parseNoticeDetail`; and some addresses carry a literal `/n` where a line
 * break belongs.
 *
 * The real shapes are:
 *
 *   List:   https://www.thegazette.co.uk/{category}/notice/data.json
 *           where {category} scopes the feed. `wills-and-probate` constrains
 *           results to Deceased Estates (notice code 2903) — exactly what we
 *           want. `all-notices` is the unscoped feed.
 *
 *   Detail: https://www.thegazette.co.uk/notice/{id}/data.json?view=linked-data
 *
 * Documented list query parameters (the ONLY ones we send):
 *   - `noticecode`         2903 = Deceased Estates
 *   - `results-page`       1-based positive integer
 *   - `results-page-size`  positive integer (we cap at 100)
 *
 * `start-publish-date` is documented too, but we do NOT send it — it is the
 * one difference between a request observed returning 200 and one observed
 * returning 500. See `buildListUrl`.
 *
 * Response is Atom-shaped JSON: `{ entry: [...], link: [{ '@rel': 'next' }] }`.
 * Pagination is HATEOAS — the presence of a `rel="next"` link is the only
 * reliable "there is more" signal, so we follow that rather than guessing a
 * total page count.
 *
 * NON-OBVIOUS: notice IDs are not always numeric. The London Gazette uses
 * integers (`4324094`) but the Edinburgh and Belfast Gazettes use compound
 * refs like `E-25991-2455-105`. The old `(\d+)` id regex silently dropped
 * every Scottish and Northern Irish notice.
 *
 * NON-OBVIOUS: the list feed returns notice HEADERS only — the deceased's
 * address lives exclusively on the per-notice linked-data document, so one
 * detail fetch per candidate notice is unavoidable. We date-filter CLIENT-side
 * after that fetch; see `buildListUrl` for why the server-side
 * `start-publish-date` filter was removed, and why it costs us almost nothing.
 *
 * FAILURE CONTRACT: a persistent failure of the LIST fetch THROWS. It must
 * never silently return [] — the scouting pipeline's health reporting can
 * only see a source that throws, and a source that swallows its own error
 * becomes invisible (this is exactly how the HMCTS outage stayed hidden for
 * weeks). Individual notice-detail failures stay graceful and yield partial
 * results, because one bad notice should not blind the whole source.
 */

import 'server-only';

import {
  type GazetteProbateLead,
  type ListedNotice,
  buildGazetteLead,
  inDistricts,
  readListEntry,
} from './gazette-notice';

export type {
  GazetteNoticeFields,
  GazetteProbateLead,
} from './gazette-notice';

const GAZETTE_ORIGIN = 'https://www.thegazette.co.uk';

/** Deceased Estates. The Gazette's notice code for a s.27 probate notice. */
const NOTICE_CODE_DECEASED_ESTATES = '2903';

/**
 * Candidate list feeds, most specific first.
 *
 * We keep the unscoped `all-notices` feed as a documented fallback purely so a
 * change to the category taxonomy cannot take the source offline again — the
 * `noticecode=2903` filter makes it return the same notices, just via a
 * broader route. Two shapes is the whole budget: if both fail we throw.
 */
const LIST_FEEDS: ReadonlyArray<{ label: string; path: string }> = [
  { label: 'wills-and-probate', path: '/wills-and-probate/notice/data.json' },
  { label: 'all-notices', path: '/all-notices/notice/data.json' },
];

const REQUEST_TIMEOUT_MS = 12_000;
const MAX_FETCH_ATTEMPTS = 3;
const RETRY_BASE_MS = 500;
/** Hard ceiling on Retry-After compliance so a silly header can't stall a cron. */
const MAX_RETRY_AFTER_MS = 5_000;

const MAX_PAGE_SIZE = 100;
const MIN_PAGE_SIZE = 10;
/** Bounds total list traffic per run; we stop earlier once `limit` is met. */
const MAX_LIST_PAGES = 5;
/**
 * Page cap for an AREA scan (districts given). Out-of-area notices cost one
 * list row and no request of their own, so reading 40 pages is 40 polite
 * requests, where the national scan spends up to 5 pages plus one request
 * per notice. How many days that reaches back depends on how many notices
 * are published; the log line reports why each scan stopped.
 */
const MAX_AREA_SCAN_PAGES = 40;
/** Stop asking for further pages after this long, whatever is left. */
const SCAN_BUDGET_MS = 60_000;

/**
 * Detail fetches run in small serial batches, not one big Promise.all.
 * This is a free public government endpoint — modest, paced concurrency is
 * the price of being allowed to keep using it.
 */
const DETAIL_BATCH_SIZE = 3;
const DETAIL_BATCH_PAUSE_MS = 200;
const LIST_PAGE_PAUSE_MS = 300;

// The Gazette sits behind a government WAF that rejects/serves 5xx to
// User-Agent-less clients. Identify ourselves and give a contact URL.
const GAZETTE_USER_AGENT =
  'BellwoodScout/1.0 (+https://bellwoodslane.co.uk; property sourcing bot)';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** What a scan did with the notices it saw. Logged, so a quiet run explains itself. */
interface ScanStats {
  listed: number;
  stale: number;
  noUkAddress: number;
  outOfArea: number;
  careSetting: number;
  otherDropped: number;
  detailsFetched: number;
  detailsFailed: number;
}

export interface GazetteFetchOptions {
  /**
   * Postcode districts we scan (e.g. ['M22', 'SK4']). When given, a notice
   * outside them is skipped straight from the list feed, with NO per-notice
   * request, and the scan reads much further back for the same traffic.
   * The feed is national: without this, a run returns the newest notices
   * from anywhere in the UK (Wythenshawe, Worcester, Kwazulu Natal).
   */
  districts?: readonly string[];
}

/**
 * Pull recent UK probate (deceased-estate) notices from The Gazette.
 *
 * The address and the claim deadline come from the list feed's own fields
 * (see gazette-notice.ts). The per-notice page is fetched only for notices
 * we are going to keep, for the solicitor to write to and the date of death.
 *
 * @param sinceDays  How many days back to keep notices for (default 30)
 * @param limit      Max records returned (default 50)
 */
export async function fetchGazetteProbateNotices(
  sinceDays = 30,
  limit = 50,
  options: GazetteFetchOptions = {}
): Promise<GazetteProbateLead[]> {
  const startedMs = Date.now();
  const pageSize = Math.min(Math.max(limit, MIN_PAGE_SIZE), MAX_PAGE_SIZE);
  const cutoffMs = startedMs - sinceDays * 86_400_000;

  const districtSet =
    options.districts && options.districts.length > 0
      ? new Set(
          options.districts.map((d) => d.toUpperCase().replace(/\s+/g, ''))
        )
      : null;
  // Skipping out-of-area notices costs nothing per notice, so an area scan
  // can afford to read further back. Still bounded, by pages and by time.
  const maxPages = districtSet ? MAX_AREA_SCAN_PAGES : MAX_LIST_PAGES;

  // ---- 1. Resolve which documented feed shape the server actually serves ----
  // Throws (never returns []) if no shape works — see FAILURE CONTRACT above.
  const { feed, json: firstPage } = await resolveListFeed(pageSize);

  const leads: GazetteProbateLead[] = [];
  const seenIds = new Set<string>();
  const stats: ScanStats = {
    listed: 0,
    stale: 0,
    noUkAddress: 0,
    outOfArea: 0,
    careSetting: 0,
    otherDropped: 0,
    detailsFetched: 0,
    detailsFailed: 0,
  };
  let page = firstPage;
  let pageNumber = 1;
  let stoppedBecause = 'end of feed';

  // ---- 2. Walk pages, converting each into leads before asking for more ----
  // Paging lazily means a run that only needs 20 leads never asks the server
  // for pages 2..5 or spends detail requests it will not use.
  while (leads.length < limit && pageNumber <= maxPages) {
    const entries = Array.isArray((page as { entry?: unknown[] }).entry)
      ? ((page as { entry: unknown[] }).entry as unknown[])
      : [];
    stats.listed += entries.length;

    // ---- 2a. Decide from the LIST entry alone which notices to keep ----
    const wanted: ListedNotice[] = [];
    let datedEntries = 0;
    let staleEntries = 0;
    for (const entry of entries) {
      const id = extractNoticeId(entry);
      if (!id || seenIds.has(id)) continue;
      seenIds.add(id);
      const listed = readListEntry(entry, id);

      if (listed.publishedMs !== null) {
        datedEntries++;
        if (listed.publishedMs < cutoffMs) {
          staleEntries++;
          stats.stale++;
          continue;
        }
      }
      if (listed.hasAddressField) {
        // Overseas or no postcode: nothing the page could add would fix it.
        if (!listed.postcode) {
          stats.noUkAddress++;
          continue;
        }
        if (districtSet && !inDistricts(listed.postcode, districtSet)) {
          stats.outOfArea++;
          continue;
        }
      }
      wanted.push(listed);
    }

    // ---- 2b. Fetch the notice page only for those ----
    for (
      let i = 0;
      i < wanted.length && leads.length < limit;
      i += DETAIL_BATCH_SIZE
    ) {
      const slice = wanted.slice(i, i + DETAIL_BATCH_SIZE);
      const batch = await Promise.all(
        // A single unreachable notice must not abort the whole source.
        slice.map((listed) => fetchNoticeDetail(listed.id).catch(() => null))
      );

      for (const [j, detail] of batch.entries()) {
        const listed = slice[j];
        if (!listed) continue;
        if (detail) stats.detailsFetched++;
        else stats.detailsFailed++;
        // Without the feed's own address field the page is the only source
        // of the address, so a failed page is a lost notice (as before).
        if (!(detail || listed.address)) continue;

        const built = buildGazetteLead(listed, detail, startedMs);
        if (!built.lead) {
          if (built.dropped === 'care_setting') stats.careSetting++;
          else if (built.dropped === 'no_uk_address') stats.noUkAddress++;
          else stats.otherDropped++;
          continue;
        }
        const lead = built.lead;
        // The address may have come from the page (feed field missing, or a
        // former address behind a care home), so re-check both gates.
        if (districtSet && !inDistricts(lead.postcode, districtSet)) {
          stats.outOfArea++;
          continue;
        }
        const pubMs = new Date(lead.grantDate).getTime();
        if (Number.isFinite(pubMs) && pubMs < cutoffMs) {
          stats.stale++;
          continue;
        }
        leads.push(lead);
        if (leads.length >= limit) break;
      }

      if (i + DETAIL_BATCH_SIZE < wanted.length)
        await sleep(DETAIL_BATCH_PAUSE_MS);
    }

    if (leads.length >= limit) {
      stoppedBecause = 'limit reached';
      break;
    }
    // The feed is newest-first: a page whose every dated notice is older
    // than the cutoff means nothing newer follows.
    if (datedEntries > 0 && staleEntries === datedEntries) {
      stoppedBecause = 'reached the date cutoff';
      break;
    }
    // HATEOAS: no rel="next" means we have genuinely reached the end.
    if (!hasNextLink(page)) break;
    if (pageNumber >= maxPages) {
      stoppedBecause = 'page cap';
      break;
    }
    if (Date.now() - startedMs > SCAN_BUDGET_MS) {
      stoppedBecause = 'time budget';
      break;
    }

    await sleep(LIST_PAGE_PAUSE_MS);
    pageNumber++;
    const url = buildListUrl(feed.path, pageNumber, pageSize);
    const next = await fetchListPage(url);
    if (!next) {
      stoppedBecause = 'a page failed';
      break;
    }
    page = next;
  }

  console.info(
    `[scouting/gazette] feed=${feed.label} area=${districtSet ? `${districtSet.size} districts` : 'national'} pages=${pageNumber} listed=${stats.listed} kept=${leads.length} outOfArea=${stats.outOfArea} noUkAddress=${stats.noUkAddress} careSetting=${stats.careSetting} stale=${stats.stale} otherDropped=${stats.otherDropped} details=${stats.detailsFetched} detailsFailed=${stats.detailsFailed} stopped="${stoppedBecause}"`
  );
  return leads;
}

// ---------------------------------------------------------------------------
// List fetching
// ---------------------------------------------------------------------------

/**
 * Build a list-feed URL.
 *
 * NOTE the parameter that ISN'T here: `start-publish-date`.
 *
 * It was added as an optimisation — filter by date server-side so we don't
 * spend a detail request per notice we'd only discard. It is documented, and
 * it could not be tested (no egress). Then production told us what a test
 * couldn't. Two requests, same host, same day:
 *
 *   ?noticecode=2903&results-page=1&results-page-size=10                → 200
 *   ?noticecode=2903&results-page=1&results-page-size=30
 *     &start-publish-date=2026-06-30                                    → 500
 *
 * The date parameter is the only meaningful difference between a feed that
 * works and one that has been down since we shipped it — the same failure
 * mode as the `noticetype` parameter it replaced, on the same endpoint,
 * introduced by the fix for the first one.
 *
 * It is dropped rather than made conditional, because the optimisation was
 * close to worthless anyway: **the feed is sorted newest-first**. Verified
 * against a live response — page 1 came back with notices published within
 * the hour, descending. Paging from page 1 already yields recent notices, so
 * a daily cron looking back 30 days walks a couple of pages either way. The
 * client-side date filter in `fetchGazetteProbateNotices` still bounds the
 * window; all we lose is a handful of detail fetches.
 *
 * Trading the entire probate source for that was a bad deal.
 */
function buildListUrl(path: string, page: number, pageSize: number): string {
  const url = new URL(path, GAZETTE_ORIGIN);
  url.searchParams.set('noticecode', NOTICE_CODE_DECEASED_ESTATES);
  url.searchParams.set('results-page', String(page));
  url.searchParams.set('results-page-size', String(pageSize));
  return url.toString();
}

/**
 * Try each documented feed shape until one returns a usable JSON body.
 *
 * Throws a single error naming every shape tried and exactly how each failed,
 * so a future outage is diagnosable straight from the cron log instead of
 * needing someone to re-run curl by hand (which is how this bug survived
 * three days of identical "Gazette list HTTP 500" lines).
 */
async function resolveListFeed(pageSize: number): Promise<{
  feed: (typeof LIST_FEEDS)[number];
  json: Record<string, unknown>;
}> {
  const failures: string[] = [];

  for (const feed of LIST_FEEDS) {
    const url = buildListUrl(feed.path, 1, pageSize);
    try {
      const json = await requestListPage(url);
      return { feed, json };
    } catch (err) {
      failures.push(
        `${feed.label} → ${(err as Error)?.message ?? String(err)}`
      );
    }
  }

  throw new Error(
    `Gazette list failed for all feed shapes: ${failures.join('; ')}`
  );
}

/** Fetch + validate one list page. Throws with a message naming the URL. */
async function requestListPage(url: string): Promise<Record<string, unknown>> {
  const res = await timedFetch(url, REQUEST_TIMEOUT_MS);
  if (!res.ok) {
    throw new Error(`Gazette list HTTP ${res.status} (${url})`);
  }
  const json = await res.json().catch(() => null);
  if (!json || typeof json !== 'object') {
    throw new Error(`Gazette list returned non-JSON / empty body (${url})`);
  }
  return json as Record<string, unknown>;
}

/**
 * Fetch a follow-on page. Unlike page 1 this is best-effort: we already have
 * leads in hand, so a failure part-way through pagination returns what we got
 * rather than discarding it.
 */
async function fetchListPage(
  url: string
): Promise<Record<string, unknown> | null> {
  try {
    return await requestListPage(url);
  } catch (err) {
    console.warn(
      `[scouting/gazette] pagination stopped early: ${(err as Error)?.message}`
    );
    return null;
  }
}

/** HATEOAS `link` array: `[{ '@rel': 'next', '@href': ... }]`. */
function hasNextLink(page: Record<string, unknown>): boolean {
  const links = arrayOf(page.link);
  return links.some((l) => {
    if (!l || typeof l !== 'object') return false;
    const rec = l as Record<string, unknown>;
    const rel = rec['@rel'] ?? rec.rel;
    return typeof rel === 'string' && rel.toLowerCase() === 'next';
  });
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

/**
 * Fetch with timeout and bounded exponential backoff.
 *
 * Only transient conditions are retried — 5xx (WAF/load) and 429. A 4xx means
 * we asked the wrong question and retrying just adds load to a public service,
 * so those return immediately and let the caller try the next feed shape.
 */
async function timedFetch(url: string, ms: number): Promise<Response> {
  let lastErr: unknown = null;

  for (let attempt = 1; attempt <= MAX_FETCH_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': GAZETTE_USER_AGENT,
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      const transient = res.status >= 500 || res.status === 429;
      if (transient && attempt < MAX_FETCH_ATTEMPTS) {
        await sleep(backoffMs(attempt, res));
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      // Network-level failure (DNS, reset, timeout) — always worth a retry.
      if (attempt < MAX_FETCH_ATTEMPTS) {
        await sleep(backoffMs(attempt, null));
      }
    }
  }

  throw lastErr ?? new Error(`Gazette fetch failed after retries (${url})`);
}

/**
 * Exponential backoff with jitter, honouring `Retry-After` when the server
 * sends one. Jitter matters because every Bellwood cron fires on the same
 * schedule — without it our retries would arrive in lockstep.
 */
function backoffMs(attempt: number, res: Response | null): number {
  const retryAfter = res?.headers?.get?.('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
    }
  }
  const base = RETRY_BASE_MS * 2 ** (attempt - 1);
  return base + Math.floor(Math.random() * RETRY_BASE_MS);
}

async function fetchNoticeDetail(id: string): Promise<unknown | null> {
  const url = `${GAZETTE_ORIGIN}/notice/${encodeURIComponent(id)}/data.json?view=linked-data`;
  const res = await timedFetch(url, REQUEST_TIMEOUT_MS);
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

// ---------------------------------------------------------------------------
// Entry / id handling
// ---------------------------------------------------------------------------

/**
 * Pull a notice id out of a feed entry.
 *
 * Ids are alphanumeric-with-hyphens, not just digits — the Edinburgh and
 * Belfast Gazettes publish refs like `E-25991-2455-105`. We check `id` first
 * and fall back to the entry's `link` href, because the feed has historically
 * carried the canonical URL in either place.
 */
function extractNoticeId(entry: unknown): string | null {
  if (!entry || typeof entry !== 'object') return null;
  const rec = entry as Record<string, unknown>;

  const fromId = matchNoticeId(rec.id);
  if (fromId) return fromId;

  for (const link of arrayOf(rec.link)) {
    if (typeof link === 'string') {
      const m = matchNoticeId(link);
      if (m) return m;
    } else if (link && typeof link === 'object') {
      const href =
        (link as Record<string, unknown>)['@href'] ??
        (link as Record<string, unknown>).href;
      const m = matchNoticeId(href);
      if (m) return m;
    }
  }
  return null;
}

function matchNoticeId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  // Trailing segments like `/data.json` must not be mistaken for the id.
  const m = value.match(/\/notice\/([A-Za-z0-9-]+)/);
  const id = m?.[1];
  if (!id || id.toLowerCase().startsWith('data.')) return null;
  return id;
}

// Reading a notice (address, dates, names) lives in gazette-notice.ts: pure,
// and tested against the real feed sample.

function arrayOf(v: unknown): unknown[] {
  if (Array.isArray(v)) return v;
  if (v == null) return [];
  return [v];
}
