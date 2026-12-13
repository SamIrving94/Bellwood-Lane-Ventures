/**
 * Auction House UK — unsold lots.
 *
 * Source: https://www.auctionhouse.co.uk/unsold
 *
 * One public page, server-rendered, every branch on it (418 lots when this
 * was written, 13 Dec 2026). The site's robots.txt allows it. Each lot is
 * one card:
 *
 *   <div class="… lot-search-result">
 *     <a href="/northwest/auction/lot/154721" class="home-lot-wrapper-link">
 *       <img alt="Property for Auction in North West - 2 Some Road, Town M1 1AA">
 *       <div class="image-sticker …">Lot 2</div>
 *       <div Class="… grid-view-guide">*Guide | £40,000 (plus fees)</div>
 *       <p class="fw-bold blue-text">2 Bed Town House</p>
 *       <p class="… grid-address">2 Some Road, Town, County M1 1AA</p>
 *
 * The number in the URL is the lot's own id and is what we key on: the
 * "Lot 2" on the sticker repeats at every branch and every sale.
 *
 * The list does not print the sale date or an "available at" price, so
 * both stay null. The lot page prints the date; the founder is one click
 * from it.
 */

import 'server-only';
import { load } from 'cheerio';
import {
  type UnsoldFetchDeps,
  type UnsoldLot,
  type UnsoldSourceResult,
  classifyUnsoldType,
  fetchUnsoldHtml,
  postcodeAtEnd,
  tidy,
} from '../unsold-shared';
import { parseGuideText } from './auction-house';

export const AUCTION_HOUSE_UNSOLD_URL = 'https://www.auctionhouse.co.uk/unsold';
const ORIGIN = 'https://www.auctionhouse.co.uk';
const LOT_HREF = /^\/([a-z0-9-]+)\/auction\/lot\/(\d+)\/?$/i;
const LOT_NUMBER = /\blot\s+(\d+[a-z]?)\b/i;
const BRANCH_IN_ALT = /^Property for Auction in (.+?) - /i;

export interface ParsedUnsoldPage {
  lots: UnsoldLot[];
  /** Cards found on the page, before any were dropped. */
  cards: number;
  /** Cards dropped: no lot id in the link, or no postcode in the address. */
  dropped: number;
}

/** Read every lot card off the unsold page. Pure; exported for tests. */
export function parseAuctionHouseUnsold(html: string): ParsedUnsoldPage {
  const $ = load(html);
  const lots: UnsoldLot[] = [];
  const seen = new Set<string>();
  let cards = 0;
  let dropped = 0;

  $('.lot-search-result').each((_i, el) => {
    cards++;
    const card = $(el);
    const href = card.find('a.home-lot-wrapper-link').attr('href') ?? '';
    const link = href.match(LOT_HREF);
    const address = tidy(card.find('.grid-address').first().text());
    const postcode = postcodeAtEnd(address);
    if (!(link && postcode)) {
      dropped++;
      return;
    }
    const [, branchSlug, lotId] = link;
    if (seen.has(lotId)) {
      return;
    }
    seen.add(lotId);

    const typeLabel = tidy(card.find('.summary-info-wrapper p').first().text());
    const sticker = tidy(card.find('.image-sticker').first().text());
    const guide = parseGuideText(tidy(card.find('.grid-view-guide').text()));
    const alt = card.find('img.lot-image').attr('alt') ?? '';
    const branch = alt.match(BRANCH_IN_ALT)?.[1] ?? null;

    lots.push({
      sourceHouse: 'auction_house_uk',
      sourceLotRef: lotId,
      lotNumber: sticker.match(LOT_NUMBER)?.[1] ?? null,
      branch: branch ? tidy(branch) : branchSlug,
      address,
      postcode,
      propertyType: classifyUnsoldType(typeLabel),
      summary: typeLabel || null,
      guidePriceMinPence: guide.minPence,
      guidePriceMaxPence: guide.maxPence,
      availablePricePence: null,
      auctionDate: null,
      lotUrl: `${ORIGIN}/${branchSlug}/auction/lot/${lotId}`,
    });
  });

  return { lots, cards, dropped };
}

export async function fetchAuctionHouseUKUnsold(
  deps: UnsoldFetchDeps = {}
): Promise<UnsoldSourceResult> {
  const fetchHtml = deps.fetchHtml ?? fetchUnsoldHtml;
  const base = {
    sourceHouse: 'auction_house_uk' as const,
    waiting: 0,
  };
  const html = await fetchHtml(AUCTION_HOUSE_UNSOLD_URL);
  if (!html) {
    return {
      ...base,
      ok: false,
      listed: [],
      lots: [],
      dropped: 0,
      note: 'auction_house_uk: page did not load',
    };
  }
  const parsed = parseAuctionHouseUnsold(html);
  // Zero lots off a page that loaded means the markup moved, not that every
  // lot in the country sold overnight. Say so, and mark nothing gone.
  const ok = parsed.lots.length > 0;
  return {
    ...base,
    ok,
    listed: parsed.lots.map((l) => ({
      sourceLotRef: l.sourceLotRef,
      availablePricePence: null,
    })),
    lots: parsed.lots,
    dropped: parsed.dropped,
    note: ok
      ? `auction_house_uk: ${parsed.lots.length} lots read from ${parsed.cards} cards (${parsed.dropped} dropped, no postcode)`
      : `auction_house_uk: page loaded but 0 lots read from ${parsed.cards} cards. The page layout may have changed`,
  };
}
