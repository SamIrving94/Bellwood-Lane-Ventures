/**
 * The Land Registry bulk sold-price reader, against 21 real rows of the
 * 2026 file (public record, Open Government Licence). No network: the file
 * is handed over in small pieces, split mid-line, the way a download is.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const {
  localSalesEvidence,
  parsePpdBulkLine,
  ppdBulkUrl,
  readBulkSalesForSectors,
} = await import('../ppd-bulk');

const SAMPLE = readFileSync(
  new URL('./fixtures/pp-sample-2026.csv', import.meta.url),
  'utf8'
);

/** A response whose body arrives 97 bytes at a time. */
function inPieces(text: string): Response {
  const bytes = new TextEncoder().encode(text);
  let at = 0;
  return new Response(
    new ReadableStream<Uint8Array>({
      pull(controller) {
        if (at >= bytes.length) {
          controller.close();
          return;
        }
        controller.enqueue(bytes.slice(at, at + 97));
        at += 97;
      },
    })
  );
}

const fetchSample = (async (url: string | URL) =>
  String(url).endsWith('pp-2026.csv')
    ? inPieces(SAMPLE)
    : new Response('', { status: 404 })) as unknown as typeof fetch;

describe('parsePpdBulkLine', () => {
  it('reads a standard sale', () => {
    const sale = parsePpdBulkLine(
      '"{4C1B673E-FEFB-D8EA-E063-4704A8C0BF7D}","170000","2026-01-16 00:00","PL4 8BA","T","N","F","3","","REGENT STREET","","PLYMOUTH","CITY OF PLYMOUTH","CITY OF PLYMOUTH","A","A"'
    );
    expect(sale).toMatchObject({
      pricePence: 17_000_000,
      date: '2026-01-16',
      postcode: 'PL4 8BA',
      type: 'T',
      newBuild: false,
    });
    expect(sale?.address).toContain('3');
  });

  it('drops a non-standard sale (category B: repossessions, buy-to-lets, transfers)', () => {
    expect(
      parsePpdBulkLine(
        '"{X}","170000","2026-01-16 00:00","PL4 8BA","T","N","F","3","","REGENT STREET","","PLYMOUTH","CITY OF PLYMOUTH","CITY OF PLYMOUTH","B","A"'
      )
    ).toBeNull();
  });

  it('drops a row with no postcode, a short row and a blank line', () => {
    expect(
      parsePpdBulkLine(
        '"{X}","170000","2026-01-16 00:00","","T","N","F","3","","REGENT STREET","","PLYMOUTH","CITY OF PLYMOUTH","CITY OF PLYMOUTH","A","A"'
      )
    ).toBeNull();
    expect(parsePpdBulkLine('"{X}","170000","2026-01-16 00:00"')).toBeNull();
    expect(parsePpdBulkLine('')).toBeNull();
  });
});

describe('readBulkSalesForSectors', () => {
  it('keeps only the sectors asked for, whole lines across pieces', async () => {
    const bulk = await readBulkSalesForSectors({
      sectors: new Set(['DE75 7']),
      years: [2026],
      fetchImpl: fetchSample,
    });
    expect(bulk.filesRead).toBe(1);
    expect(bulk.failedYears).toEqual([]);
    expect(bulk.linesRead).toBe(21);
    expect([...bulk.bySector.keys()]).toEqual(['DE75 7']);
    // 15 rows are in DE75 7; three are category B and are left out.
    expect(bulk.bySector.get('DE75 7')).toHaveLength(12);
    expect(bulk.newestDate).toBe('2026-07-03');
  });

  it('names the year whose file did not load, and never throws', async () => {
    const bulk = await readBulkSalesForSectors({
      sectors: new Set(['DE75 7']),
      years: [2025, 2026],
      fetchImpl: fetchSample,
    });
    expect(bulk.failedYears).toEqual([2025]);
    expect(bulk.filesRead).toBe(1);

    const down = await readBulkSalesForSectors({
      sectors: new Set(['DE75 7']),
      years: [2026],
      fetchImpl: (async () => {
        throw new Error('ECONNRESET');
      }) as unknown as typeof fetch,
    });
    expect(down.failedYears).toEqual([2026]);
    expect(down.bySector.size).toBe(0);
  });

  it('asks the Land Registry over plain http, the only address that answers', () => {
    expect(ppdBulkUrl(2026)).toMatch(
      /^http:\/\/.*landregistry.*\/pp-2026\.csv$/
    );
  });
});

describe('localSalesEvidence', () => {
  it('gives the middle price of the same kind of home in the sector', async () => {
    const bulk = await readBulkSalesForSectors({
      sectors: new Set(['DE75 7']),
      years: [2026],
      fetchImpl: fetchSample,
    });
    const semis = localSalesEvidence(
      { postcode: 'DE75 7JB', kind: 'semi' },
      bulk
    );
    // Eight standard semis: 115, 134, 150, 155, 190, 195, 225, 280 (£k).
    expect(semis).toMatchObject({
      kind: 'semi',
      sector: 'DE75 7',
      count: 8,
      medianPence: 17_250_000,
      lowerQuartilePence: 15_000_000,
      dataThrough: '2026-07-03',
    });
    expect(semis?.samePostcode).toEqual([
      expect.objectContaining({ pricePence: 28_000_000, date: '2026-07-03' }),
    ]);

    const flats = localSalesEvidence(
      { postcode: 'de75 7jb', kind: 'flat' },
      bulk
    );
    // The only flat sale in the sample is category B, so there is none.
    expect(flats).toMatchObject({ count: 0, medianPence: null });
    // "House" with no more said compares with every kind of house.
    expect(
      localSalesEvidence({ postcode: 'DE75 7JB', kind: 'house' }, bulk)?.count
    ).toBe(12);
  });

  it('says there were no sales, never a made-up price', async () => {
    const bulk = await readBulkSalesForSectors({
      sectors: new Set(['ZZ99 9']),
      years: [2026],
      fetchImpl: fetchSample,
    });
    expect(
      localSalesEvidence({ postcode: 'ZZ99 9ZZ', kind: 'semi' }, bulk)
    ).toMatchObject({ count: 0, medianPence: null, samePostcode: [] });
  });

  it('returns null for a postcode that is not a full postcode', () => {
    expect(
      localSalesEvidence(
        { postcode: 'DE75', kind: 'semi' },
        { bySector: new Map(), newestDate: null }
      )
    ).toBeNull();
  });

  it('leaves new builds out of the middle price', () => {
    const sale = (pricePence: number, newBuild: boolean) => ({
      pricePence,
      date: '2026-03-01',
      postcode: 'AB1 2CD',
      type: 'S' as const,
      newBuild,
      address: '1',
    });
    const evidence = localSalesEvidence(
      { postcode: 'AB1 2CD', kind: 'semi' },
      {
        bySector: new Map([
          ['AB1 2', [sale(10_000_000, false), sale(90_000_000, true)]],
        ]),
        newestDate: '2026-03-01',
      }
    );
    expect(evidence).toMatchObject({ count: 1, medianPence: 10_000_000 });
  });
});
