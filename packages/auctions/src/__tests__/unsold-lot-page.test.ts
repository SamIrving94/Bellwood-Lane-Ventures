/**
 * The lot-page reader and the signals it pulls out, against real pages saved
 * on 13 Dec 2026 (trimmed: see the comment at the top of each fixture).
 * Every "must not match" case below is a real page that was misread while
 * the patterns were being checked against all 418 lots that day.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseAuctionHouseLotPage } from '../sources/auction-house-lot-page';
import { readRentPerYearPence, readUnsoldSignals } from '../unsold-signals';

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('parseAuctionHouseLotPage', () => {
  it('reads an executor sale: date, tenure, phone, headline and signals', () => {
    const page = parseAuctionHouseLotPage(
      fixture('auction-house-lot-154971-2026-12-13.html')
    );
    expect(page.gone).toBe(false);
    expect(page.auctionDate?.toISOString()).toBe('2026-12-09T12:00:00.000Z');
    expect(page.tenure).toBe('Freehold');
    expect(page.phone).toBe('020 7625 9007');
    expect(page.headline).toMatch(/^A Vacant Two Bedroom Semi Detached House/);
    expect(page.signals).toEqual(
      expect.arrayContaining(['executors', 'vacant', 'needs_work'])
    );
    expect(page.signals).not.toContain('receivers');
    expect(page.rentPerYearPence).toBeNull();
  });

  it('reads a let receiver sale and the rent the page states', () => {
    const page = parseAuctionHouseLotPage(
      fixture('auction-house-lot-154118-2026-12-13.html')
    );
    expect(page.gone).toBe(false);
    expect(page.auctionDate?.toISOString()).toBe('2026-11-11T12:00:00.000Z');
    expect(page.signals).toEqual(expect.arrayContaining(['receivers', 'let']));
    expect(page.signals).not.toContain('vacant');
    expect(page.rentPerYearPence).toBe(3_000_000);
  });

  it('calls a taken-down lot gone, with nothing invented', () => {
    // The address answers 200 with the branch home page.
    const page = parseAuctionHouseLotPage(
      fixture('auction-house-lot-gone-152054-2026-12-13.html')
    );
    expect(page.gone).toBe(true);
    expect(page.auctionDate).toBeNull();
    expect(page.headline).toBeNull();
    expect(page.signals).toEqual([]);
  });

  it('calls an empty or unrelated page gone, never a lot', () => {
    expect(parseAuctionHouseLotPage('').gone).toBe(true);
    expect(
      parseAuctionHouseLotPage('<html><body>Hello</body></html>').gone
    ).toBe(true);
  });
});

describe('readUnsoldSignals', () => {
  it('does not read "Administration Charge" as a receiver sale', () => {
    // Every lot page prints the auctioneer's administration charge.
    expect(
      readUnsoldSignals('Buyers pay an Administration Charge of £1,800')
    ).not.toContain('receivers');
    expect(
      readUnsoldSignals('By Order of the LPA Receivers. A two bedroom flat.')
    ).toContain('receivers');
  });

  it('does not call a home let because it used to be', () => {
    const signals = readUnsoldSignals(
      'The property has been tenanted for many years and is now vacant. Ideal for investment.'
    );
    expect(signals).toContain('vacant');
    expect(signals).not.toContain('let');
  });

  it('reads the cautions that change who can buy', () => {
    expect(
      readUnsoldSignals('Cash buyers only. Japanese knotweed is present.')
    ).toEqual(expect.arrayContaining(['cash_only', 'knotweed']));
  });

  it('returns nothing for empty text', () => {
    expect(readUnsoldSignals(null)).toEqual([]);
    expect(readUnsoldSignals('')).toEqual([]);
  });
});

describe('readRentPerYearPence', () => {
  it('takes a yearly figure as printed and multiplies a monthly one', () => {
    expect(readRentPerYearPence('Let producing £30,000 per annum')).toBe(
      3_000_000
    );
    expect(readRentPerYearPence('Let at £2,500 per calendar month')).toBe(
      3_000_000
    );
  });

  it('never reads a ground rent or a service charge as the rent', () => {
    // A Worthing flat's "Ground rent - £1.00 pa fixed" was read as its rent.
    expect(readRentPerYearPence('Ground rent - £1.00 pa fixed')).toBeNull();
    expect(
      readRentPerYearPence('Service charge approximately £1,950 per annum')
    ).toBeNull();
    expect(
      readRentPerYearPence(
        'Ground rent £250 per annum. Let on an AST at £950 per calendar month.'
      )
    ).toBe(1_140_000);
  });

  it('returns null when no rent is stated', () => {
    expect(readRentPerYearPence('A vacant house. Yield of 8%.')).toBeNull();
    expect(readRentPerYearPence(null)).toBeNull();
  });
});
