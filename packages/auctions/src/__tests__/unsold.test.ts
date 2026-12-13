import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  AUCTION_HOUSE_UNSOLD_URL,
  fetchAuctionHouseUKUnsold,
  parseAuctionHouseUnsold,
} from '../sources/auction-house-unsold';
import {
  CLIVE_EMSON_UNSOLD_URL,
  fetchCliveEmsonUnsold,
  parseCliveEmsonLotPage,
  parseCliveEmsonUnsoldList,
  parsePrintedDate,
} from '../sources/clive-emson-unsold';
import {
  type StoredUnsoldLot,
  type UnsoldLot,
  type UnsoldSourceResult,
  classifyUnsoldType,
  getUnsoldLots,
  planUnsoldSync,
  postcodeAtEnd,
} from '../unsold';

// Real pages, saved 13 Dec 2026 and trimmed (see the comment at the top of
// each file). The parsers are tested against what the sites really print,
// not against markup we imagined.
const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const AH_PAGE = fixture('auction-house-unsold-2026-12-13.html');
const CE_LIST = fixture('clive-emson-unsold-2026-12-13.html');
const CE_LOT = fixture('clive-emson-lot-269-78-2026-12-13.html');

describe('postcodeAtEnd', () => {
  it('reads the postcode an address ends with', () => {
    expect(
      postcodeAtEnd('2 Grinton Walk, Chesterfield, Derbyshire S40 2SS')
    ).toBe('S40 2SS');
    expect(
      postcodeAtEnd('Flat 9, 142-144 Eastern Road, Brighton, BN2 0AE')
    ).toBe('BN2 0AE');
    expect(postcodeAtEnd('1 High St, London sw1a1aa')).toBe('SW1A 1AA');
  });

  it('returns null rather than guess', () => {
    expect(postcodeAtEnd('Ryde - Isle of Wight')).toBeNull();
    // A postcode-shaped unit number mid-address is not the postcode.
    expect(postcodeAtEnd('Unit M1 2AB Works, Mill Lane, Bolton')).toBeNull();
    expect(postcodeAtEnd('')).toBeNull();
  });
});

describe('classifyUnsoldType', () => {
  it('maps the advertised words', () => {
    expect(classifyUnsoldType('2 Bed Flat')).toBe('flat');
    expect(classifyUnsoldType('7 Bed Semi-Detached House')).toBe(
      'semi_detached'
    );
    expect(classifyUnsoldType('3 Bed End of Terrace House')).toBe(
      'terraced_house'
    );
    expect(classifyUnsoldType('4 Bed Detached House')).toBe('detached');
    expect(classifyUnsoldType('Land For Sale')).toBe('land');
    expect(classifyUnsoldType('Retail Property (high street)')).toBe(
      'commercial'
    );
  });

  it('says "other" where the words would mislead', () => {
    expect(classifyUnsoldType('Block of Apartments')).toBe('other');
    expect(classifyUnsoldType('2 Bed Town House')).toBe('other');
    expect(
      classifyUnsoldType(
        'FREEHOLD TOWN CENTRE PUBLIC HOUSE WITH TWO-BEDROOM FLAT'
      )
    ).toBe('commercial');
  });
});

describe('Auction House UK unsold page', () => {
  const parsed = parseAuctionHouseUnsold(AH_PAGE);

  it('reads every card on the saved page', () => {
    expect(parsed.cards).toBe(18);
    expect(parsed.dropped).toBe(0);
    expect(parsed.lots).toHaveLength(18);
  });

  it('reads a lot in full, keyed on the id in its link', () => {
    expect(parsed.lots[0]).toEqual({
      sourceHouse: 'auction_house_uk',
      sourceLotRef: '154721',
      lotNumber: '2',
      branch: 'Chesterfield & North Derbyshire',
      address: '2 Grinton Walk, Chesterfield, Derbyshire S40 2SS',
      postcode: 'S40 2SS',
      propertyType: 'other',
      summary: '2 Bed Town House',
      guidePriceMinPence: 4_000_000,
      guidePriceMaxPence: 4_000_000,
      availablePricePence: null,
      auctionDate: null,
      lotUrl:
        'https://www.auctionhouse.co.uk/chesterfieldandnorthderbyshire/auction/lot/154721',
    });
  });

  it('never invents a date or an "available at" price the page does not print', () => {
    for (const lot of parsed.lots) {
      expect(lot.auctionDate).toBeNull();
      expect(lot.availablePricePence).toBeNull();
    }
  });

  it('gives every lot a real postcode and a unique id', () => {
    for (const lot of parsed.lots) {
      expect(lot.postcode).toMatch(/^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/);
      expect(lot.address.toUpperCase().endsWith(lot.postcode)).toBe(true);
    }
    expect(new Set(parsed.lots.map((l) => l.sourceLotRef)).size).toBe(18);
  });

  it('reads a guide range, and a lot with no lot number or guide', () => {
    const ranged = parsed.lots.find(
      (l) =>
        l.guidePriceMinPence !== null &&
        l.guidePriceMaxPence !== null &&
        l.guidePriceMaxPence > l.guidePriceMinPence
    );
    expect(ranged).toBeDefined();
    expect(parsed.lots.some((l) => l.lotNumber === null)).toBe(true);
    expect(parsed.lots.some((l) => l.guidePriceMinPence === null)).toBe(true);
  });

  it('drops a card with no postcode instead of guessing one', () => {
    const broken = AH_PAGE.replace(
      '2 Grinton Walk, Chesterfield, Derbyshire S40 2SS</p>',
      '2 Grinton Walk, Chesterfield, Derbyshire</p>'
    );
    const again = parseAuctionHouseUnsold(broken);
    expect(again.dropped).toBe(1);
    expect(again.lots).toHaveLength(17);
    expect(again.lots.some((l) => l.sourceLotRef === '154721')).toBe(false);
  });

  it('reports a page that loads with no lots as not ok', async () => {
    const result = await fetchAuctionHouseUKUnsold({
      fetchHtml: async () => '<html><body><h1>Unsold Lots</h1></body></html>',
    });
    expect(result.ok).toBe(false);
    expect(result.listed).toHaveLength(0);
  });

  it('reports a page that does not load as not ok', async () => {
    const result = await fetchAuctionHouseUKUnsold({
      fetchHtml: async () => null,
    });
    expect(result.ok).toBe(false);
  });

  it('fetches the one page and lists what it read', async () => {
    const fetchHtml = vi.fn(async () => AH_PAGE);
    const result = await fetchAuctionHouseUKUnsold({ fetchHtml });
    expect(fetchHtml).toHaveBeenCalledTimes(1);
    expect(fetchHtml).toHaveBeenCalledWith(AUCTION_HOUSE_UNSOLD_URL);
    expect(result.ok).toBe(true);
    expect(result.listed).toHaveLength(18);
    expect(result.lots).toHaveLength(18);
  });
});

describe('Clive Emson unsold list', () => {
  const rows = parseCliveEmsonUnsoldList(CE_LIST);

  it('reads each available lot once, though the page prints it twice', () => {
    expect(rows.map((r) => r.sourceLotRef)).toEqual([
      '269/9',
      '269/42',
      '269/59',
      '269/65',
      '269/78',
      '269/92',
    ]);
  });

  it('reads the title, the town and the price it can be bought at', () => {
    expect(rows[4]).toEqual({
      sourceLotRef: '269/78',
      availablePricePence: 14_500_000,
      auctionId: '269',
      lotNumber: '78',
      heading:
        'VACANT FOUR STOREY FREEHOLD TOWN CENTRE BUILDING WITH POTENTIAL',
      location: 'Ryde - Isle of Wight',
      lotUrl: 'https://www.cliveemson.co.uk/properties/269/78/',
    });
  });

  it('skips a lot the house no longer marks available', () => {
    const sold = CE_LIST.replace(
      'data-lot="9" data-ceastatus="Available"',
      'data-lot="9" data-ceastatus="Sold After"'
    );
    expect(
      parseCliveEmsonUnsoldList(sold).some((r) => r.sourceLotRef === '269/9')
    ).toBe(false);
  });
});

describe('Clive Emson lot page', () => {
  it('reads the full address and the sale date', () => {
    const page = parseCliveEmsonLotPage(CE_LOT);
    expect(page?.address).toBe(
      '73 & 74 Union Street, Ryde, Isle Of Wight, PO33 2LN'
    );
    expect(page?.postcode).toBe('PO33 2LN');
    expect(page?.auctionDate?.toISOString()).toBe('2026-11-05T12:00:00.000Z');
  });

  it('returns null when the page prints no postcode', () => {
    expect(parseCliveEmsonLotPage(CE_LOT.replace(', PO33 2LN', ''))).toBeNull();
  });

  it('parses a printed date, and refuses one that does not exist', () => {
    expect(
      parsePrintedDate('Auction Date: 1st March 2026')?.toISOString()
    ).toBe('2026-03-01T12:00:00.000Z');
    expect(parsePrintedDate('31st November 2026')).toBeNull();
    expect(parsePrintedDate('next Tuesday')).toBeNull();
  });
});

describe('fetchCliveEmsonUnsold', () => {
  const deps = () => {
    const fetchHtml = vi.fn(async (url: string) =>
      url === CLIVE_EMSON_UNSOLD_URL ? CE_LIST : CE_LOT
    );
    const sleep = vi.fn(async () => undefined);
    return { fetchHtml, sleep };
  };

  it('opens a lot page only for lots it has not stored', async () => {
    const d = deps();
    const result = await fetchCliveEmsonUnsold({
      knownRefs: new Set(['269/9', '269/42', '269/59', '269/65', '269/92']),
      deps: d,
    });
    expect(result.ok).toBe(true);
    expect(result.listed).toHaveLength(6);
    // One list request, one lot page.
    expect(d.fetchHtml).toHaveBeenCalledTimes(2);
    expect(d.fetchHtml).toHaveBeenLastCalledWith(
      'https://www.cliveemson.co.uk/properties/269/78/'
    );
    expect(result.lots).toHaveLength(1);
    expect(result.lots[0]).toMatchObject({
      sourceHouse: 'clive_emson',
      sourceLotRef: '269/78',
      postcode: 'PO33 2LN',
      availablePricePence: 14_500_000,
      guidePriceMinPence: null,
      propertyType: 'other',
      branch: 'Ryde - Isle of Wight',
    });
    expect(result.waiting).toBe(0);
  });

  it('keeps to the ten-second gap the site asks for, and to the cap', async () => {
    const d = deps();
    const result = await fetchCliveEmsonUnsold({ maxDetails: 2, deps: d });
    expect(d.sleep).toHaveBeenCalledTimes(2);
    expect(d.sleep).toHaveBeenCalledWith(10_000);
    expect(d.fetchHtml).toHaveBeenCalledTimes(3);
    expect(result.lots).toHaveLength(2);
    // Four new lots left for a later run: listed, but not stored yet.
    expect(result.waiting).toBe(4);
    expect(result.listed).toHaveLength(6);
  });

  it('is not ok when the list reads empty', async () => {
    const result = await fetchCliveEmsonUnsold({
      deps: { fetchHtml: async () => '<html><body></body></html>' },
    });
    expect(result.ok).toBe(false);
  });
});

describe('getUnsoldLots', () => {
  it('turns a house that throws into a not-ok result, and still reads the other', async () => {
    const results = await getUnsoldLots({
      deps: {
        fetchHtml: async (url: string) => {
          if (url === AUCTION_HOUSE_UNSOLD_URL) {
            throw new Error('boom');
          }
          return url === CLIVE_EMSON_UNSOLD_URL ? CE_LIST : CE_LOT;
        },
        sleep: async () => undefined,
      },
    });
    const ah = results.find((r) => r.sourceHouse === 'auction_house_uk');
    const ce = results.find((r) => r.sourceHouse === 'clive_emson');
    expect(ah?.ok).toBe(false);
    expect(ce?.ok).toBe(true);
    expect(ce?.lots).toHaveLength(6);
  });
});

describe('planUnsoldSync', () => {
  const lot = (ref: string, over: Partial<UnsoldLot> = {}): UnsoldLot => ({
    sourceHouse: 'auction_house_uk',
    sourceLotRef: ref,
    lotNumber: '1',
    branch: 'North West',
    address: `${ref} Test Road, Manchester M22 8UG`,
    postcode: 'M22 8UG',
    propertyType: 'terraced_house',
    summary: '2 Bed Terraced House',
    guidePriceMinPence: 9_000_000,
    guidePriceMaxPence: 9_000_000,
    availablePricePence: null,
    auctionDate: null,
    lotUrl: `https://www.auctionhouse.co.uk/northwest/auction/lot/${ref}`,
    ...over,
  });
  const stored = (
    ref: string,
    over: Partial<StoredUnsoldLot> = {}
  ): StoredUnsoldLot => ({
    id: `id-${ref}`,
    sourceLotRef: ref,
    goneAt: null,
    availablePricePence: null,
    guidePriceMinPence: 9_000_000,
    guidePriceMaxPence: 9_000_000,
    ...over,
  });
  const read = (
    lots: UnsoldLot[],
    over: Partial<UnsoldSourceResult> = {}
  ): UnsoldSourceResult => ({
    sourceHouse: 'auction_house_uk',
    ok: true,
    listed: lots.map((l) => ({
      sourceLotRef: l.sourceLotRef,
      availablePricePence: l.availablePricePence,
    })),
    lots,
    waiting: 0,
    dropped: 0,
    note: '',
    ...over,
  });

  it('stores new lots, stamps the ones still listed, and marks the rest gone', () => {
    const plan = planUnsoldSync(
      [stored('1'), stored('2')],
      read([lot('2'), lot('3')])
    );
    expect(plan.create.map((l) => l.sourceLotRef)).toEqual(['3']);
    expect(plan.seenIds).toEqual(['id-2']);
    expect(plan.goneIds).toEqual(['id-1']);
    expect(plan.priceChanges).toEqual([]);
    expect(plan.suspicious).toBe(false);
  });

  it('changes nothing when the read failed', () => {
    const plan = planUnsoldSync(
      [stored('1'), stored('2')],
      read([], { ok: false })
    );
    expect(plan).toEqual({
      create: [],
      seenIds: [],
      priceChanges: [],
      goneIds: [],
      suspicious: false,
    });
  });

  it('will not wipe the board when the list suddenly reads almost empty', () => {
    const have = Array.from({ length: 20 }, (_, i) => stored(String(i)));
    const plan = planUnsoldSync(have, read([lot('0'), lot('1')]));
    expect(plan.suspicious).toBe(true);
    expect(plan.goneIds).toEqual([]);
    // The two it did see are still stamped.
    expect(plan.seenIds).toEqual(['id-0', 'id-1']);
  });

  it('does mark lots gone on an ordinary clear-out', () => {
    const have = Array.from({ length: 20 }, (_, i) => stored(String(i)));
    const plan = planUnsoldSync(
      have,
      read(Array.from({ length: 12 }, (_, i) => lot(String(i))))
    );
    expect(plan.suspicious).toBe(false);
    expect(plan.goneIds).toHaveLength(8);
  });

  it('records a price that moved', () => {
    const plan = planUnsoldSync(
      [stored('1')],
      read([
        lot('1', {
          guidePriceMinPence: 8_000_000,
          guidePriceMaxPence: 8_500_000,
        }),
      ])
    );
    expect(plan.priceChanges).toEqual([
      {
        id: 'id-1',
        availablePricePence: null,
        guidePriceMinPence: 8_000_000,
        guidePriceMaxPence: 8_500_000,
      },
    ]);
  });

  it('takes a new "available at" price from a list row, keeping the stored guide', () => {
    // Clive Emson: a stored lot is on the list but its page is not re-read.
    const plan = planUnsoldSync(
      [stored('269/78', { availablePricePence: 14_500_000 })],
      read([], {
        sourceHouse: 'clive_emson',
        listed: [{ sourceLotRef: '269/78', availablePricePence: 13_000_000 }],
      })
    );
    expect(plan.priceChanges).toEqual([
      {
        id: 'id-269/78',
        availablePricePence: 13_000_000,
        guidePriceMinPence: 9_000_000,
        guidePriceMaxPence: 9_000_000,
      },
    ]);
    expect(plan.create).toEqual([]);
  });

  it('does not store a listed lot it has not read in full', () => {
    const plan = planUnsoldSync(
      [],
      read([], {
        sourceHouse: 'clive_emson',
        listed: [{ sourceLotRef: '269/9', availablePricePence: 2_000_000 }],
        waiting: 1,
      })
    );
    expect(plan.create).toEqual([]);
  });

  it('brings back a lot that returns to the list', () => {
    const plan = planUnsoldSync(
      [stored('1', { goneAt: new Date('2026-12-01T00:00:00Z') })],
      read([lot('1')])
    );
    expect(plan.seenIds).toEqual(['id-1']);
    expect(plan.goneIds).toEqual([]);
  });
});
