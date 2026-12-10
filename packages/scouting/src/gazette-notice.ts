/**
 * Reading one Gazette deceased-estate notice (gazette-notice.ts)
 *
 * Pure helpers, no network: `gazette.ts` does the fetching and hands the
 * JSON here. Split out so every rule below is unit-tested against the real
 * feed sample (`__tests__/fixtures/gazette-list-live-2026-07-30.json`).
 *
 * WHY THIS EXISTS (Dec 2026). The scout used to find a notice's address by
 * pattern-matching loose prose on the per-notice page: walk back from a
 * postcode to the last "of". Three things were wrong with that:
 *
 *   1. The LIST feed already carries the answer as its own field. Every
 *      entry's `content` is a definition list with "Address of Deceased" and
 *      "Date of Claim Deadline". Both were ignored. Reading the field beats
 *      guessing from prose, and needs no model.
 *   2. "The last 'of'" cuts any address with "of" inside it ("Isle of Wight
 *      Road", "Vale of Health") and, with no marker at all, fell back to
 *      "the 80 characters before the postcode", which is a guess.
 *   3. The deceased's name was stored in `executorName`, which the
 *      enrichment step copies to the lead's CONTACT name. A lead's contact
 *      was a person who has died.
 *
 * The rules, in the spirit of "never fabricate identifiers" (CLAUDE.md):
 * read the field the publisher gave us; where there is none, read the prose
 * only where a marker says what it is; otherwise return null. A dropped
 * notice is better than a wrong address.
 */

import { type ProbateLead, ProbateLeadSchema } from './probate-data';
import { outwardCode } from './track';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** How the lead's address was established. Shown to the founder verbatim. */
export type GazetteAddressSource =
  /** The feed's own "Address of Deceased" field. */
  | 'feed_field'
  /** The notice text, at an "of …" marker (feed field missing). */
  | 'notice_text'
  /**
   * The feed field was a care home, so this is the notice's "formerly of" /
   * "lately of" address. Weaker: that home may already have been sold.
   */
  | 'former_address';

/** What the notice itself says. Rides on the lead (and into rawPayload). */
export interface GazetteNoticeFields {
  noticeId: string;
  noticeUrl: string;
  /** The person who died. NOT a contact: never copy this to contactName. */
  deceasedName: string | null;
  /** ISO date, only when the notice states it ("died on 2 June 2026"). */
  dateOfDeath: string | null;
  /** ISO date from the feed's "Date of Claim Deadline" field. */
  claimDeadline: string | null;
  addressSource: GazetteAddressSource;
}

export type GazetteProbateLead = ProbateLead & { gazette: GazetteNoticeFields };

/** One entry of the list feed, read. */
export interface ListedNotice {
  id: string;
  deceasedName: string | null;
  publishedMs: number | null;
  /** True when the entry carried an "Address of Deceased" field at all. */
  hasAddressField: boolean;
  /** That field, tidied, with the postcode removed. Null when no UK postcode. */
  address: string | null;
  /** UK postcode found in that field, "M22 8UG" form. */
  postcode: string | null;
  claimDeadline: string | null;
}

/** One address found in the notice prose. */
export interface ProseAddress {
  marker: 'of' | 'former';
  address: string;
  postcode: string;
}

// ---------------------------------------------------------------------------
// Postcodes
// ---------------------------------------------------------------------------

// Stricter than "letters digits letters": the area/inward letter sets are
// the ones Royal Mail actually uses, so a reference number or a date in the
// prose is not mistaken for a postcode.
const UK_POSTCODE_SOURCE =
  '\\b([A-PR-UWYZ][A-HK-Y]?\\d[A-Z\\d]?)\\s*(\\d[ABD-HJLNP-UW-Z]{2})\\b';

interface PostcodeHit {
  postcode: string;
  index: number;
  length: number;
}

/** Every UK postcode in a string, in order, normalised to "M22 8UG". */
export function findPostcodes(text: string): PostcodeHit[] {
  const re = new RegExp(UK_POSTCODE_SOURCE, 'gi');
  const hits: PostcodeHit[] = [];
  for (const m of text.matchAll(re)) {
    if (m.index === undefined) {
      continue;
    }
    hits.push({
      postcode: `${m[1]} ${m[2]}`.toUpperCase(),
      index: m.index,
      length: m[0].length,
    });
  }
  return hits;
}

// ---------------------------------------------------------------------------
// List entry
// ---------------------------------------------------------------------------

const ADDRESS_FIELD =
  /<dt>\s*Address of Deceased\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i;
const CLAIM_DEADLINE_FIELD =
  /<dt>\s*Date of Claim Deadline\s*<\/dt>\s*<dd>[\s\S]*?datetime="(\d{4}-\d{2}-\d{2})/i;

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&apos;': "'",
  '&#39;': "'",
  '&#x27;': "'",
  '&quot;': '"',
  '&nbsp;': ' ',
};

/**
 * Tidy a field out of the feed's HTML: tags out, entities decoded, and the
 * literal `/n` the feed uses where a line break belongs turned into a comma
 * (seen in the live sample: "76 Longfield Avenue,/nLondon/nNW7 2SB").
 */
export function tidyFieldText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:amp|apos|quot|nbsp|#39|#x27);/gi, (e) => {
      return ENTITIES[e.toLowerCase()] ?? e;
    })
    .replace(/\/n|\\n|\r?\n/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/\s+,/g, ',')
    .replace(/,(?:\s*,)+/g, ',')
    .replace(/^[\s,]+|[\s,.]+$/g, '')
    .trim();
}

/** Remove one postcode from an address and tidy the commas it leaves. */
function withoutPostcode(text: string, hit: PostcodeHit): string {
  return `${text.slice(0, hit.index)}${text.slice(hit.index + hit.length)}`
    .replace(/\s+/g, ' ')
    .replace(/\s+,/g, ',')
    .replace(/,(?:\s*,)+/g, ',')
    .replace(/^[\s,]+|[\s,.]+$/g, '')
    .trim();
}

function parseDateMs(value: unknown): number | null {
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Read one list-feed entry. `id` is resolved by the caller (it has to cope
 * with ids in `id` or in a `link` href), so it is passed in.
 */
export function readListEntry(entry: unknown, id: string): ListedNotice {
  const rec = (entry && typeof entry === 'object' ? entry : {}) as Record<
    string,
    unknown
  >;
  const content = typeof rec.content === 'string' ? rec.content : '';

  const addressMatch = content.match(ADDRESS_FIELD);
  const fieldText = addressMatch?.[1] ? tidyFieldText(addressMatch[1]) : '';
  // The property's postcode closes the address, so take the LAST one.
  const hits = fieldText ? findPostcodes(fieldText) : [];
  const hit = hits.at(-1) ?? null;
  const address = hit ? withoutPostcode(fieldText, hit) : null;

  const title = typeof rec.title === 'string' ? rec.title.trim() : '';

  return {
    id,
    deceasedName: title || null,
    publishedMs: parseDateMs(rec.published) ?? parseDateMs(rec.updated),
    hasAddressField: Boolean(addressMatch),
    address: address || null,
    postcode: address && hit ? hit.postcode : null,
    claimDeadline: content.match(CLAIM_DEADLINE_FIELD)?.[1] ?? null,
  };
}

// ---------------------------------------------------------------------------
// Care homes
// ---------------------------------------------------------------------------

// The deceased's LAST address is often where they were cared for, not a home
// anyone can sell. One of the four entries in the live sample is "The
// Belmont Care Home, John Comyn Drive, Worcester". Scored as a house, that
// is a wrong lead with a real address.
const CARE_SETTING =
  /\b(care home|care centre|care center|nursing home|residential home|rest home|retirement home|hospice|hospital|nursing centre|care village)\b/i;

export function isCareSetting(address: string | null | undefined): boolean {
  return Boolean(address && CARE_SETTING.test(address));
}

// ---------------------------------------------------------------------------
// Notice prose
// ---------------------------------------------------------------------------

const FORMER_MARKER = /\b(?:lately|formerly|previously|late)\s+of\s+/i;
const OF_MARKER = /\bof\s+/i;

/**
 * Addresses in the notice prose, each one ending at a postcode.
 *
 * "O'HANLON David William, of 5 Hewitt Avenue, Coundon, Coventry, CV6 1NJ,
 *  lately of 38 Parkville Highway, Coventry, CV6 4HZ, died on 2 June 2026."
 *   → [{ of, "5 Hewitt Avenue, Coundon, Coventry", "CV6 1NJ" },
 *      { former, "38 Parkville Highway, Coventry", "CV6 4HZ" }]
 *
 * Each stretch of text between two postcodes is read from its FIRST marker
 * ("of", "lately of", "formerly of"), so an "of" inside the address itself
 * no longer cuts it. A stretch with no marker is skipped: without one there
 * is no telling a name from a street.
 */
export function readProseAddresses(prose: string): ProseAddress[] {
  const out: ProseAddress[] = [];
  let from = 0;
  for (const hit of findPostcodes(prose)) {
    const segment = prose.slice(from, hit.index);
    from = hit.index + hit.length;

    const former = segment.match(FORMER_MARKER);
    const plain = segment.match(OF_MARKER);
    // "lately of" also contains "of": if the former marker starts at or
    // before the plain one, this stretch is a former address.
    const isFormer =
      former?.index !== undefined &&
      (plain?.index === undefined || former.index <= plain.index);
    const marker = isFormer ? former : plain;
    if (!marker || marker.index === undefined) {
      continue;
    }
    const address = segment
      .slice(marker.index + marker[0].length)
      .replace(/\s+/g, ' ')
      .replace(/^[\s,]+|[\s,]+$/g, '')
      .trim();
    if (!address) {
      continue;
    }
    out.push({
      marker: isFormer ? 'former' : 'of',
      address,
      postcode: hit.postcode,
    });
  }
  return out;
}

const MONTHS: Record<string, string> = {
  january: '01',
  february: '02',
  march: '03',
  april: '04',
  may: '05',
  june: '06',
  july: '07',
  august: '08',
  september: '09',
  october: '10',
  november: '11',
  december: '12',
};

/** "died on 2 June 2026" → "2026-06-02". Null unless stated exactly so. */
export function readDateOfDeath(prose: string | null): string | null {
  if (!prose) {
    return null;
  }
  const m = prose.match(
    /\bdied\s+(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([A-Za-z]+),?\s+(\d{4})\b/i
  );
  if (!m) {
    return null;
  }
  const month = MONTHS[(m[2] ?? '').toLowerCase()];
  const day = Number(m[1]);
  if (!month || day < 1 || day > 31) {
    return null;
  }
  return `${m[3]}-${month}-${String(day).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Detail document → lead
// ---------------------------------------------------------------------------

function arrayOf(v: unknown): unknown[] {
  if (Array.isArray(v)) {
    return v;
  }
  return v == null ? [] : [v];
}

function stringOrNull(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/** "Wednesday, 13-May-2026 19:20:09 UTC" → epoch ms, or null. */
export function parsePublicationDate(raw: string | null): number | null {
  if (!raw) {
    return null;
  }
  const cleaned = raw.replace(/^[A-Za-z]+, /, '').replace(/-/g, ' ');
  const ms = Date.parse(cleaned);
  return Number.isFinite(ms) ? ms : null;
}

interface NoticeDetail {
  isDeceasedEstate: boolean;
  noticeId: string | null;
  publishedMs: number | null;
  deceasedName: string | null;
  prose: string | null;
  solicitorFirm: string | null;
}

/** Pull the fields we use out of the per-notice linked-data document. */
export function readNoticeDetail(json: unknown): NoticeDetail | null {
  if (!json || typeof json !== 'object') {
    return null;
  }
  const result = (json as Record<string, unknown>).result as
    | Record<string, unknown>
    | undefined;
  const topic = result?.primaryTopic as Record<string, unknown> | undefined;
  if (!topic) {
    return null;
  }
  const isAbout = topic.isAbout as Record<string, unknown> | undefined;
  const types = [...arrayOf(topic.type), ...arrayOf(isAbout?.type)].map((t) =>
    String(t).toLowerCase()
  );
  const person = isAbout?.person as Record<string, unknown> | undefined;

  let deceasedName = stringOrNull(person?.name);
  if (!deceasedName && person) {
    const joined = [
      stringOrNull(person.firstName),
      stringOrNull(person.familyName),
    ]
      .filter(Boolean)
      .join(' ');
    deceasedName = joined || null;
  }

  // Who claims are sent to: the solicitor or administrator named on the
  // notice. This is the route to the estate, and it is a firm, not a person.
  const administrator = (isAbout?.administrator ??
    isAbout?.hasOfficialReceiver) as Record<string, unknown> | undefined;
  const solicitorFirm = administrator
    ? (stringOrNull(
        (administrator.adr as Record<string, unknown> | undefined)
          ?.extendedAddress
      ) ?? stringOrNull(administrator.name))
    : null;

  return {
    isDeceasedEstate: types.some(
      (t) => t.includes('deceased') || t.includes('estate-of')
    ),
    noticeId:
      stringOrNull(topic.hasNoticeID) ?? stringOrNull(topic.hasNoticeNumber),
    publishedMs: parsePublicationDate(stringOrNull(topic.hasPublicationDate)),
    deceasedName,
    prose: stringOrNull(person?.hasPersonDetails),
    solicitorFirm,
  };
}

export type NoticeDropReason =
  | 'not_deceased_estate'
  | 'no_uk_address'
  | 'care_setting'
  | 'no_publication_date'
  | 'invalid';

export type BuildResult =
  | { lead: GazetteProbateLead; dropped?: undefined }
  | { lead?: undefined; dropped: NoticeDropReason };

/**
 * Build a lead from what the list feed said and (when it could be fetched)
 * the per-notice document.
 *
 * `detailJson` may be null: the feed alone gives the address, the name, the
 * date and the claim deadline, so a notice whose page failed to load is
 * still a lead. It just has no solicitor to write to yet.
 */
export function buildGazetteLead(
  listed: ListedNotice,
  detailJson: unknown,
  nowMs: number = Date.now()
): BuildResult {
  const detail = readNoticeDetail(detailJson);
  if (detail && !detail.isDeceasedEstate) {
    return { dropped: 'not_deceased_estate' };
  }

  const proseAddresses = detail?.prose ? readProseAddresses(detail.prose) : [];

  // ---- Address: the feed's field first ----
  let address = listed.address;
  let postcode = listed.postcode;
  let addressSource: GazetteAddressSource = 'feed_field';

  if (!(address && postcode) && !listed.hasAddressField) {
    // Feed shape drifted (no field at all): read the prose at its marker.
    const current = proseAddresses.find((a) => a.marker === 'of');
    address = current?.address ?? null;
    postcode = current?.postcode ?? null;
    addressSource = 'notice_text';
  }
  if (!(address && postcode)) {
    return { dropped: 'no_uk_address' };
  }

  if (isCareSetting(address)) {
    // Not a home anyone can sell. The notice may name where they lived
    // before; that one is a (weaker) lead, and is labelled as such.
    const former = proseAddresses.find(
      (a) => a.marker === 'former' && !isCareSetting(a.address)
    );
    if (!former) {
      return { dropped: 'care_setting' };
    }
    address = former.address;
    postcode = former.postcode;
    addressSource = 'former_address';
  }

  // ---- Date: the notice's own, else the feed's. Never "now". ----
  const publishedMs = detail?.publishedMs ?? listed.publishedMs;
  if (publishedMs === null) {
    return { dropped: 'no_publication_date' };
  }

  // The id we fetched the notice by is real, so it is a sound reference
  // when the document does not repeat it. (This used to fall back to a
  // reference invented from the clock and a random string.)
  const noticeId = detail?.noticeId ?? listed.id;

  const parsed = ProbateLeadSchema.safeParse({
    probateRef: `gazette-${noticeId}`,
    address,
    postcode,
    grantDate: new Date(publishedMs).toISOString().slice(0, 10),
    // Deliberately null. The name on a deceased-estate notice is the person
    // who died; `executorName` becomes the lead's contact name.
    executorName: null,
    solicitorFirm: detail?.solicitorFirm ?? null,
    estateValuePence: null,
    grantType: 'probate',
    source: 'gazette',
    daysSinceGrant: Math.max(0, Math.floor((nowMs - publishedMs) / 86_400_000)),
  });
  if (!parsed.success) {
    return { dropped: 'invalid' };
  }

  return {
    lead: {
      ...parsed.data,
      gazette: {
        noticeId,
        noticeUrl: `https://www.thegazette.co.uk/notice/${encodeURIComponent(noticeId)}`,
        // The notice's own structured name first; the feed's entry title
        // (the name alone, in the live sample) when the page did not load.
        deceasedName: detail?.deceasedName ?? listed.deceasedName ?? null,
        dateOfDeath: readDateOfDeath(detail?.prose ?? null),
        claimDeadline: listed.claimDeadline,
        addressSource,
      },
    },
  };
}

/** Is this postcode inside one of the districts we scan? */
export function inDistricts(
  postcode: string | null,
  districts: ReadonlySet<string>
): boolean {
  const outward = outwardCode(postcode);
  return outward !== null && districts.has(outward);
}
