/**
 * The scout's five numbers, read from the database in one go.
 *
 *   npx tsx --conditions=react-server scripts/run-with-prod-env.mts scripts/scout-numbers.mts
 *
 * READ-ONLY. It runs SELECTs and prints. It writes nothing, anywhere.
 *
 * The Dec 2026 research report ("Teach the scout to read, then measure",
 * reports/) ranks eight improvements and says five numbers decide which of
 * them are worth building. None can be read from the code. This prints
 * all five, plus what the score freeze has collected so far:
 *
 *   1. Leads per source, last 90 days.
 *      (Small Gazette / Companies House share = the notice reader matters
 *      less.)
 *   2. Leads with no house number in the address.
 *      (Was 109 of 196 in Oct 2026. Decides the address-matching work.)
 *   3. Company leads that sit on the company's registered office, not on
 *      the property.
 *   4. Leads rated, and leads that became deals.
 *      (Under about 100 outcomes, scoring can only collect, not learn.)
 *   5. Which model the two scout reads use today.
 *   6. Score freeze: rows collected, and the outcome of each frozen lead.
 *
 * And three follow-ups the first reading raised (3 Dec 2026: every stored
 * lead came from a listing, 82% had no house number, 21 of 24 ratings were
 * 1-2 stars):
 *
 *   7. What each source FOUND on recent runs. Tells a source that finds
 *      nothing from one whose finds never make the list.
 *   8. Street-only leads: what has already been tried to find the house,
 *      and whether the listing's own text names a number. Number 2 counts
 *      the address shown on the lead; this one also reads the listing's
 *      precise address and the paid lookup, as the matcher does.
 *   9. Why leads were passed, and the notes left on low ratings.
 *
 * Each number uses the SAME rule the live code uses (`addressKey` for a
 * house number, `extractPostcode` for charge particulars), so the count is
 * what the scout itself would see. Where stored data cannot answer, it
 * says so and does not estimate.
 *
 * `--conditions=react-server` lets the server-only property-data module
 * load outside Next (same as scripts/backfill-lead-uprns.mts).
 */

import { PrismaClient } from '../packages/database/generated/client/index.js';
import * as PlanNs from '../apps/api/app/cron/_lib/uprn-plan.ts';
import * as UprnNs from '../packages/property-data/src/uprn.ts';
import * as AddressNs from '../packages/scouting/src/address-normalise.ts';

// Workspace TS source arrives CJS-wrapped under tsx (named exports under
// `default`). Same unwrap as scripts/backfill-lead-uprns.mts.
function unwrap<T>(ns: T): T {
  return ((ns as { default?: T }).default ?? ns) as T;
}
const { addressKey } = unwrap(UprnNs);
const { rightmoveListingUrl } = unwrap(PlanNs);
const { extractPostcode } = unwrap(AddressNs);

const db = new PrismaClient();
const DAY = 24 * 60 * 60 * 1000;

/** The scout's two model reads, and the code default when nothing is set. */
const SCOUT_READS = ['listing_motivation_read', 'dealbreaker_screen'];
const CODE_DEFAULT = 'code default (Claude Haiku 4.5)';

const pct = (n: number, of: number) =>
  of === 0 ? 'none' : `${n} of ${of} (${Math.round((n / of) * 100)}%)`;

function heading(text: string): void {
  console.log(`\n${text}\n${'-'.repeat(text.length)}`);
}

async function leadsPerSource(): Promise<void> {
  heading('1. Leads per source, last 90 days');
  const rows = await db.scoutLead.groupBy({
    by: ['source'],
    where: { createdAt: { gte: new Date(Date.now() - 90 * DAY) } },
    _count: { _all: true },
  });
  const total = rows.reduce((n, r) => n + r._count._all, 0);
  if (total === 0) {
    console.log('No leads in the last 90 days.');
    return;
  }
  for (const r of rows.sort((a, b) => b._count._all - a._count._all)) {
    console.log(`  ${r.source.padEnd(34)} ${pct(r._count._all, total)}`);
  }
}

type LeadRow = {
  id: string;
  address: string;
  source: string;
  status: string;
  convertedDealId: string | null;
  uprn: string | null;
  uprnConfidence: string | null;
  uprnReason: string | null;
  uprnCheckedAt: Date | null;
  rawPayload: unknown;
};

function noHouseNumber(leads: LeadRow[]): void {
  heading('2. Leads with no house number');
  // Same test the UPRN matcher applies before it spends a credit.
  const without = leads.filter((l) => !addressKey(l.address).designator);
  console.log(`  ${pct(without.length, leads.length)} stored leads`);
  const bySource = new Map<string, { all: number; without: number }>();
  for (const l of leads) {
    const s = bySource.get(l.source) ?? { all: 0, without: 0 };
    s.all++;
    if (!addressKey(l.address).designator) s.without++;
    bySource.set(l.source, s);
  }
  for (const [source, s] of [...bySource].sort(
    (a, b) => b[1].without - a[1].without
  )) {
    if (s.without > 0) {
      console.log(`  ${source.padEnd(34)} ${pct(s.without, s.all)}`);
    }
  }
}

function registeredOffice(leads: LeadRow[]): void {
  heading('3. Company leads on a registered office, not the property');
  let insolvency = 0;
  let dissolved = 0;
  let chargeOnOffice = 0;
  let chargeOnProperty = 0;
  for (const l of leads) {
    const raw = (l.rawPayload ?? {}) as Record<string, unknown>;
    if (raw.insolvencySignal) {
      // By construction: an insolvency filing carries no property address.
      insolvency++;
    } else if (raw.dissolvedCompany) {
      dissolved++;
    } else if (raw.chargeSignal) {
      // A charge lead uses the property only when the charge particulars
      // contain a postcode; otherwise it falls back to the office.
      const particulars = (raw.chargeSignal as { particulars?: unknown })
        .particulars;
      if (typeof particulars === 'string' && extractPostcode(particulars)) {
        chargeOnProperty++;
      } else {
        chargeOnOffice++;
      }
    }
  }
  const company = insolvency + dissolved + chargeOnOffice + chargeOnProperty;
  if (company === 0) {
    console.log(
      '  No stored lead carries a company signal. Either none were kept, or the signal is not stored on the lead. This cannot be told apart from here.'
    );
    return;
  }
  console.log(
    `  On a registered office: ${pct(insolvency + dissolved + chargeOnOffice, company)} company leads`
  );
  console.log(`    insolvency filings (always the office): ${insolvency}`);
  console.log(`    dissolved companies (always the office): ${dissolved}`);
  console.log(
    `    charges with no postcode in the particulars: ${chargeOnOffice}`
  );
  console.log(
    `  On the property (charge names a postcode): ${chargeOnProperty}`
  );
}

async function ratedAndConverted(leads: LeadRow[]): Promise<void> {
  heading('4. Leads rated, and leads that became deals');
  const ratings = await db.founderFeedback.findMany({
    where: { targetType: 'scout_lead' },
    select: { targetId: true, rating: true },
  });
  const ratedLeads = new Set(ratings.map((r) => r.targetId)).size;
  const up = ratings.filter((r) => r.rating >= 4).length;
  const down = ratings.filter((r) => r.rating <= 2).length;
  const converted = leads.filter((l) => l.convertedDealId).length;
  console.log(`  Leads stored:         ${leads.length}`);
  console.log(
    `  Leads rated:          ${ratedLeads} (${ratings.length} ratings: ${up} at 4-5 stars, ${down} at 1-2)`
  );
  console.log(`  Leads that became deals: ${converted}`);
  const byStatus = new Map<string, number>();
  for (const l of leads) {
    byStatus.set(l.status, (byStatus.get(l.status) ?? 0) + 1);
  }
  console.log(
    `  By status: ${
      [...byStatus]
        .sort((a, b) => b[1] - a[1])
        .map(([s, n]) => `${s} ${n}`)
        .join(', ') || 'none'
    }`
  );
  const outcomes = ratedLeads + converted;
  console.log(
    outcomes < 100
      ? `  Read: about ${outcomes} outcomes. Under 100, the scorer can collect but not learn.`
      : `  Read: about ${outcomes} outcomes. Enough to start testing a learned ranking beside the rules.`
  );
}

async function modelRouting(): Promise<void> {
  heading('5. Which model the scout reads use today');
  const row = await db.setting.findUnique({ where: { key: 'model_routing' } });
  const table = (row?.value ?? {}) as Record<
    string,
    { model?: string; shadowModel?: string } | undefined
  >;
  for (const feature of SCOUT_READS) {
    const route = table[feature];
    const shadow = route?.shadowModel ? `, shadow ${route.shadowModel}` : '';
    console.log(
      `  ${feature.padEnd(26)} ${route?.model ?? CODE_DEFAULT}${shadow}`
    );
  }
  if (!row) {
    console.log(
      '  No model_routing row: every feature is on its code default.'
    );
  }
}

async function scoreFreeze(): Promise<void> {
  heading('6. Score freeze (collected from Dec 2026)');
  let rows: {
    address: string;
    postcode: string;
    verdict: string;
    newLead: boolean | null;
  }[];
  try {
    rows = await db.scoutScoreSnapshot.findMany({
      select: { address: true, postcode: true, verdict: true, newLead: true },
    });
  } catch {
    console.log(
      '  The ScoutScoreSnapshot table is not on this database yet. Run `pnpm migrate:add-only`.'
    );
    return;
  }
  if (rows.length === 0) {
    console.log('  No scores frozen yet. The next scout run writes the first.');
    return;
  }
  const firstSightings = rows.filter((r) => r.newLead !== false);
  console.log(
    `  ${rows.length} scores frozen, ${firstSightings.length} of them first sightings.`
  );
  // How each verdict turned out, joined at read time on the lead's unique
  // key (address + postcode). Never written back to the frozen row.
  const stored = await db.scoutLead.findMany({
    select: { address: true, postcode: true, convertedDealId: true },
  });
  const dealByKey = new Map(
    stored.map((l) => [
      `${l.address}|${l.postcode}`,
      Boolean(l.convertedDealId),
    ])
  );
  const byVerdict = new Map<
    string,
    { n: number; deals: number; gone: number }
  >();
  for (const r of firstSightings) {
    const v = byVerdict.get(r.verdict) ?? { n: 0, deals: 0, gone: 0 };
    v.n++;
    const deal = dealByKey.get(`${r.address}|${r.postcode}`);
    if (deal === undefined) v.gone++;
    else if (deal) v.deals++;
    byVerdict.set(r.verdict, v);
  }
  for (const [verdict, v] of byVerdict) {
    console.log(
      `  ${verdict.padEnd(18)} ${v.n} frozen, ${v.deals} became deals, ${v.gone} since cleared`
    );
  }
}

/** Count by key, biggest first, as "a 3, b 1". */
function tally(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return (
    [...counts]
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `${k} ${n}`)
      .join(', ') || 'none'
  );
}

async function whatSourcesFound(): Promise<void> {
  heading('7. What each source found, last 10 scout runs');
  const events = await db.agentEvent.findMany({
    where: { eventType: 'leads_created' },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { createdAt: true, payload: true },
  });
  type Health = {
    key?: string;
    status?: string;
    count?: number;
    detail?: string | null;
  };
  const runs = events
    .map((e) => (e.payload as { sourceHealth?: Health[] } | null)?.sourceHealth)
    .filter((h): h is Health[] => Array.isArray(h) && h.length > 0);
  if (runs.length === 0) {
    console.log(
      `  ${events.length} run events found, none carries per-source health. Cannot be read from here.`
    );
    return;
  }
  console.log(
    `  ${runs.length} runs with source health (newest ${events[0]?.createdAt.toISOString().slice(0, 10)}).`
  );
  const keys = [...new Set(runs.flatMap((r) => r.map((h) => h.key ?? '?')))];
  for (const key of keys) {
    const seen = runs
      .map((r) => r.find((h) => h.key === key))
      .filter((h): h is Health => Boolean(h));
    const found = seen.reduce((n, h) => n + (h.count ?? 0), 0);
    const latest = seen[0];
    const detail = latest?.detail ? ` (${latest.detail.slice(0, 90)})` : '';
    console.log(
      `  ${key.padEnd(18)} found ${String(found).padStart(5)} in ${seen.length} runs. Status: ${tally(seen.map((h) => h.status ?? '?'))}${detail}`
    );
  }
  console.log(
    '  Read: "found" counts candidates before the shortlist. A source that finds many and keeps none is being cut later, not failing.'
  );
}

/** Regex-safe copy of a street phrase, any run of spaces allowed between words. */
function streetPattern(phrase: string): string {
  return phrase
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s+');
}

function streetOnlyLeads(leads: LeadRow[]): void {
  heading('8. Street-only leads: what has been tried');
  // Number 2 reads the address a person sees on the lead. The matcher reads
  // more: the listing's own precise address, then a paid listing lookup
  // (uprn-plan.ts). So some "street-only" leads are already known houses.
  const streetOnly = leads.filter((l) => !addressKey(l.address).designator);
  if (streetOnly.length === 0) {
    console.log('  No street-only leads.');
    return;
  }
  let preciseHasHouse = 0;
  let lookedUpResolved = 0;
  let lookedUpNoAnswer = 0;
  let notLookedUp = 0;
  let nothingToLookUp = 0;
  let unknownWithBlurb = 0;
  let blurbNamesNumber = 0;
  for (const l of streetOnly) {
    const pd = (
      (l.rawPayload ?? {}) as { propertyData?: Record<string, unknown> }
    ).propertyData;
    const lookup = pd?.listingLookup as { resolved?: boolean } | undefined;
    const precise =
      typeof pd?.preciseAddress === 'string' ? pd.preciseAddress : '';
    if (precise && addressKey(precise).designator) {
      preciseHasHouse++;
      continue;
    }
    if (lookup?.resolved) {
      lookedUpResolved++;
      continue;
    }
    if (lookup) lookedUpNoAnswer++;
    else if (rightmoveListingUrl(pd?.id)) notLookedUp++;
    else nothingToLookUp++;

    // House still unknown. Does the listing's own text give a number right
    // before this street name? Strict on purpose ("12 Acacia Road", whole
    // street phrase), and it only counts: nothing here becomes an address.
    const summary = typeof pd?.summary === 'string' ? pd.summary : '';
    const street = l.address.split(',')[0] ?? '';
    if (summary && street.trim().length >= 4) {
      unknownWithBlurb++;
      const re = new RegExp(
        `\\b\\d{1,3}[a-z]?,?\\s+${streetPattern(street)}\\b`,
        'i'
      );
      if (re.test(summary)) blurbNamesNumber++;
    }
  }
  const unknown = lookedUpNoAnswer + notLookedUp + nothingToLookUp;
  console.log(
    `  Street-only on the lead's shown address: ${streetOnly.length}`
  );
  console.log(
    `    listing's precise address has the house:   ${preciseHasHouse}`
  );
  console.log(
    `    listing looked up (paid), house found:     ${lookedUpResolved}`
  );
  console.log(
    `  House still unknown: ${pct(unknown, leads.length)} stored leads`
  );
  console.log(
    `    listing looked up (paid), no answer:       ${lookedUpNoAnswer}`
  );
  console.log(`    Rightmove listing, not looked up yet:      ${notLookedUp}`);
  console.log(
    `    not a Rightmove listing, nothing to ask:   ${nothingToLookUp}`
  );
  console.log(
    `    blurb names a number before the street:    ${pct(blurbNamesNumber, unknownWithBlurb)} with a blurb`
  );

  const withUprn = leads.filter((l) => l.uprn);
  console.log(
    `  Leads with a property ID (UPRN): ${pct(withUprn.length, leads.length)}`
  );
  console.log(
    `    confidence: ${tally(withUprn.map((l) => l.uprnConfidence ?? 'unknown'))}`
  );
  console.log(
    `    no ID, why: ${tally(
      leads
        .filter((l) => !l.uprn)
        .map(
          (l) =>
            l.uprnReason ??
            (l.uprnCheckedAt ? 'checked, no reason' : 'never checked')
        )
    )}`
  );
}

async function whyPassed(leads: LeadRow[]): Promise<void> {
  heading('9. Why leads were passed, and notes on low ratings');
  const passed = leads.filter((l) => l.status === 'passed');
  const parked = passed.filter(
    (l) => ((l.rawPayload ?? {}) as { dealbreaker?: unknown }).dealbreaker
  );
  console.log(`  Passed: ${passed.length}`);
  console.log(
    `    parked by a dealbreaker rule on arrival: ${parked.length} (${tally(
      parked.map((l) =>
        String(
          (l.rawPayload as { dealbreaker?: { rule?: unknown } }).dealbreaker
            ?.rule ?? '?'
        ).slice(0, 40)
      )
    )})`
  );
  console.log(`    passed by a person: ${passed.length - parked.length}`);

  const low = await db.founderFeedback.findMany({
    where: { targetType: 'scout_lead', rating: { lte: 2 } },
    orderBy: { createdAt: 'desc' },
    select: { targetId: true, rating: true, notes: true },
  });
  const byId = new Map(leads.map((l) => [l.id, l]));
  console.log(
    `  Low ratings (1-2 stars): ${low.length}. By the list the lead came from: ${tally(
      low.map((f) => byId.get(f.targetId)?.source ?? 'lead since cleared')
    )}`
  );
  const withNotes = low.filter((f) => f.notes?.trim());
  console.log(`  With a note: ${withNotes.length}`);
  for (const f of withNotes.slice(0, 25)) {
    console.log(
      `    ${f.rating}* ${(f.notes ?? '').replace(/\s+/g, ' ').trim().slice(0, 160)}`
    );
  }
}

async function main(): Promise<void> {
  const leads: LeadRow[] = await db.scoutLead.findMany({
    select: {
      id: true,
      address: true,
      source: true,
      status: true,
      convertedDealId: true,
      uprn: true,
      uprnConfidence: true,
      uprnReason: true,
      uprnCheckedAt: true,
      rawPayload: true,
    },
  });
  console.log(`Scout numbers. ${leads.length} leads stored in total.`);
  await leadsPerSource();
  noHouseNumber(leads);
  registeredOffice(leads);
  await ratedAndConverted(leads);
  await modelRouting();
  await scoreFreeze();
  await whatSourcesFound();
  streetOnlyLeads(leads);
  await whyPassed(leads);
  console.log('');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
