/**
 * Auction House UK — one lot's own page.
 *
 * Source: https://www.auctionhouse.co.uk/<branch>/auction/lot/<id>
 *
 * The unsold LIST prints an address and a guide. The lot PAGE prints what
 * decides whether to ring: the sale it failed at, the tenure, the branch's
 * phone number and the description ("By Order of the Executors", "Vacant",
 * "in Need of Refurbishment"). All 418 pages were read on 13 Dec 2026; the
 * site's robots.txt allows `/auction/lot/`.
 *
 * The page is read as text, not by CSS class: the two page templates in
 * use (the London team's and the regional one) share their printed labels
 * ("Auction Date", "Tenure", "Call the team on") but not their markup.
 *
 * A lot whose page has been taken down redirects to the branch's home
 * page. That page prints no "Auction Date" label and no description, so it
 * comes back as `gone: true`: the lot is still on the unsold list but can
 * no longer be opened. Five lots were like that on 13 Dec.
 */

import {
  type UnsoldSignal,
  readRentPerYearPence,
  readUnsoldSignals,
} from '../unsold-signals';

export interface AuctionHouseLotPage {
  /** True when the page is no longer this lot's page. Nothing else is set. */
  gone: boolean;
  /** The sale it was offered at, noon UTC. Null when not printed. */
  auctionDate: Date | null;
  /** As printed: "Freehold", "Leasehold", "See Legal Pack". */
  tenure: string | null;
  /** The branch's own number, as printed. */
  phone: string | null;
  /** The first line of the description: the auctioneer's own summary. */
  headline: string | null;
  signals: UnsoldSignal[];
  /** Rent the page states, pence a year. */
  rentPerYearPence: number | null;
  /** "A" to "G" when printed. */
  epcRating: string | null;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  nbsp: ' ',
  pound: '£',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  rsquo: '’',
  lsquo: '‘',
  ndash: '–',
  mdash: '—',
  bull: '•',
};

function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, n) =>
      String.fromCodePoint(Number.parseInt(n, 16))
    )
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

/** The page as lines of visible text. */
export function pageLines(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '\n');
  return decodeEntities(stripped)
    .replace(/[ \t\r ]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n');
}

const AUCTION_DATE = /Auction Date\n\s*\w{3} (\d\d)\/(\d\d)\/(\d{4})/;
// Only the tenures the pages really print. A looser match read the next
// heading ("Council Tax", "Important registration information") as one.
const TENURE =
  /\nTenure\n\s*:?\s*((?:Share of |Long |Virtual )?(?:Freehold|Leasehold)(?: with Flying Freehold)?|See Legal Pack)/i;
const PHONE = /Call the team on\s*\n?\s*(0[\d ]{9,14})/;
const EPC = /Current Rating ([A-G])\b/;
const DESCRIPTION_START = 'Previous\nNext\n';
const DESCRIPTION_END = 'Important Notice to Prospective Buyers';
/** Enough to read every signal; the full text is never stored. */
const DESCRIPTION_MAX = 6000;
const HEADLINE_MAX = 240;

function description(text: string): string {
  let start = text.indexOf(DESCRIPTION_START);
  if (start >= 0) {
    start += DESCRIPTION_START.length;
  } else {
    // The regional template has no image carousel; the description follows
    // the map disclaimer instead.
    const after = text.indexOf('before bidding.');
    start = after >= 0 ? after + 'before bidding.'.length : -1;
  }
  if (start < 0) {
    return '';
  }
  const end = text.indexOf(DESCRIPTION_END, start);
  return text
    .slice(start, end > start ? end : start + DESCRIPTION_MAX)
    .slice(0, DESCRIPTION_MAX)
    .trim();
}

/** Read one lot page. Pure; exported for tests. */
export function parseAuctionHouseLotPage(html: string): AuctionHouseLotPage {
  const text = pageLines(html);
  const date = text.match(AUCTION_DATE);
  const body = description(text);
  if (!(date || body)) {
    return {
      gone: true,
      auctionDate: null,
      tenure: null,
      phone: null,
      headline: null,
      signals: [],
      rentPerYearPence: null,
      epcRating: null,
    };
  }

  let auctionDate: Date | null = null;
  if (date) {
    const day = Number(date[1]);
    const month = Number(date[2]) - 1;
    const year = Number(date[3]);
    const d = new Date(Date.UTC(year, month, day, 12));
    // Date.UTC rolls 31/11 into December; refuse that, do not store it.
    auctionDate = d.getUTCMonth() === month ? d : null;
  }

  const headline =
    body
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.length > 12) ?? null;

  return {
    gone: false,
    auctionDate,
    tenure: text.match(TENURE)?.[1].trim() ?? null,
    phone: text.match(PHONE)?.[1].trim() ?? null,
    headline: headline ? headline.slice(0, HEADLINE_MAX) : null,
    signals: readUnsoldSignals(body),
    rentPerYearPence: readRentPerYearPence(body),
    epcRating: text.match(EPC)?.[1] ?? null,
  };
}

const PHOTO_HOST = 'https://www.auctionhouse.co.uk';
/** An <img> tag. Attributes are read one by one: their order varies. */
const IMG_TAG = /<img\b[^>]*>/gi;
const SRC = /\bsrc\s*=\s*["']([^"']+)["']/i;
const CLASS = /\bclass\s*=\s*["']([^"']*)["']/i;

/**
 * The lot's own photos, in the order the page shows them.
 *
 * Both page templates put them in one carousel as
 * `<img src="/lot-image/<id>?w=670" class="img-full-width main">`. The
 * thumbnails repeat the same pictures and the floor plan is a
 * `/lot-image/` too, so only the carousel's `main` pictures count: a floor
 * plan tells the photo reader nothing about condition. 16 photos on lot
 * 154721 and 26 on lot 154971 on 13 Dec 2026.
 *
 * `/lot-image/` is not in the site's robots.txt disallow list.
 */
export function readLotPagePhotoUrls(html: string): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const tag of html.match(IMG_TAG) ?? []) {
    const src = tag.match(SRC)?.[1];
    const classes = tag.match(CLASS)?.[1]?.split(/\s+/) ?? [];
    if (!(src && classes.includes('main'))) {
      continue;
    }
    const id = src.match(
      /^(?:https:\/\/www\.auctionhouse\.co\.uk)?\/lot-image\/(\d+)/
    )?.[1];
    if (!id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    // 670 px wide is the size the page shows: plenty to judge a kitchen,
    // and about 30 KB, so ten photos stay small.
    urls.push(`${PHOTO_HOST}/lot-image/${id}?w=670`);
  }
  return urls;
}
