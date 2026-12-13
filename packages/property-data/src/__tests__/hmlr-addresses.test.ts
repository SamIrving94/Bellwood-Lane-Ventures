/**
 * The address-level Land Registry read has two doors.
 *
 * getPricePaidWithAddresses returns [] when the feed cannot be read, which is
 * right for a display ("no match"). fetchPricePaidWithAddresses THROWS, for
 * the monthly backtest, which writes an appraisal off as unsold on "no sales"
 * and must never do that because a call was refused. On 28 Nov 2026 all 75 of
 * its calls came back 403 and looked like 75 postcodes with no sales.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchPricePaidWithAddresses,
  getPricePaidWithAddresses,
} from '../hmlr';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('address-level Price Paid read', () => {
  it('fetch… throws when the feed refuses the call', async () => {
    fetchMock.mockResolvedValue(new Response('Forbidden', { status: 403 }));
    await expect(fetchPricePaidWithAddresses('SE22 8AB')).rejects.toThrow(
      'HMLR PPD API 403'
    );
  });

  it('get… turns the same refusal into an empty list', async () => {
    fetchMock.mockResolvedValue(new Response('Forbidden', { status: 403 }));
    await expect(getPricePaidWithAddresses('SE22 8AB')).resolves.toEqual([]);
  });

  it('a postcode with no sales is an empty list from both, not an error', async () => {
    fetchMock.mockImplementation(async () => json({ result: { items: [] } }));
    await expect(fetchPricePaidWithAddresses('SE22 8AB')).resolves.toEqual([]);
    await expect(getPricePaidWithAddresses('SE22 8AB')).resolves.toEqual([]);
  });

  it('both read a real sale the same way', async () => {
    fetchMock.mockImplementation(async () =>
      json({
        result: {
          items: [
            {
              pricePaid: 800000,
              transactionDate: '2026-07-14',
              propertyAddress: {
                paon: '12',
                street: 'ACACIA ROAD',
                town: 'LONDON',
                postcode: 'SE22 8AB',
              },
            },
          ],
        },
      })
    );
    const thrown = await fetchPricePaidWithAddresses('SE22 8AB');
    const quiet = await getPricePaidWithAddresses('SE22 8AB');
    expect(thrown).toEqual(quiet);
    expect(thrown[0]?.price).toBe(800000);
    expect(thrown[0]?.address).toBe('12, ACACIA ROAD, LONDON');
    expect(thrown[0]?.postcode).toBe('SE22 8AB');
  });
});
