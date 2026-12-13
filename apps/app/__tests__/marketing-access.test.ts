import { describe, expect, it } from 'vitest';
import {
  MAX_MARKETING_VIEWERS,
  type MarketingViewer,
  addMarketingViewer,
  isMarketingViewer,
  normaliseViewerEmail,
  parseMarketingViewers,
  removeMarketingViewer,
} from '../lib/marketing-access';

const viewer = (email: string): MarketingViewer => ({
  email,
  addedAt: '2026-12-13T10:00:00.000Z',
  addedBy: 'user_founder',
});

describe('marketing access: the list', () => {
  it('normalises an email and refuses what is not one', () => {
    expect(normaliseViewerEmail('  Ben@Agency.CO.uk ')).toBe(
      'ben@agency.co.uk'
    );
    expect(normaliseViewerEmail('ben')).toBeNull();
    expect(normaliseViewerEmail('ben@agency')).toBeNull();
    expect(normaliseViewerEmail('ben @agency.co.uk')).toBeNull();
    expect(normaliseViewerEmail(null)).toBeNull();
    expect(normaliseViewerEmail(42)).toBeNull();
  });

  it('a damaged setting lets nobody in', () => {
    expect(parseMarketingViewers(null)).toEqual([]);
    expect(parseMarketingViewers('ben@agency.co.uk')).toEqual([]);
    expect(parseMarketingViewers({ viewers: 'everyone' })).toEqual([]);
    expect(
      parseMarketingViewers({ viewers: [null, 7, {}, { email: '*' }] })
    ).toEqual([]);
  });

  it('reads a stored list, dropping bad and repeated entries', () => {
    const parsed = parseMarketingViewers({
      viewers: [
        viewer('ben@agency.co.uk'),
        { email: 'BEN@agency.co.uk' },
        { email: 'not-an-email' },
        { email: 'second@agency.co.uk' },
      ],
    });
    expect(parsed.map((v) => v.email)).toEqual([
      'ben@agency.co.uk',
      'second@agency.co.uk',
    ]);
    expect(parsed[1]).toEqual({
      email: 'second@agency.co.uk',
      addedAt: '',
      addedBy: null,
    });
  });

  it('adds a person once, with who added them and when', () => {
    const now = new Date('2026-12-13T10:00:00.000Z');
    const first = addMarketingViewer([], {
      email: ' Ben@Agency.co.uk',
      addedBy: 'user_founder',
      now,
    });
    expect(first).toEqual({ ok: true, viewers: [viewer('ben@agency.co.uk')] });

    const again = addMarketingViewer([viewer('ben@agency.co.uk')], {
      email: 'BEN@agency.co.uk',
      addedBy: 'user_founder',
      now,
    });
    expect(again.ok).toBe(false);

    const bad = addMarketingViewer([], { email: 'ben', addedBy: null, now });
    expect(bad.ok).toBe(false);
  });

  it('stops at the limit', () => {
    const full = Array.from({ length: MAX_MARKETING_VIEWERS }, (_, i) =>
      viewer(`p${i}@agency.co.uk`)
    );
    const result = addMarketingViewer(full, {
      email: 'one-more@agency.co.uk',
      addedBy: null,
      now: new Date(),
    });
    expect(result.ok).toBe(false);
  });

  it('removes a person whatever the capitals', () => {
    const list = [viewer('ben@agency.co.uk'), viewer('second@agency.co.uk')];
    expect(
      removeMarketingViewer(list, ' BEN@agency.co.uk').map((v) => v.email)
    ).toEqual(['second@agency.co.uk']);
    expect(removeMarketingViewer(list, 'nobody@agency.co.uk')).toHaveLength(2);
  });
});

describe('marketing access: who gets in', () => {
  const list = [viewer('ben@agency.co.uk')];

  it('lets in an account with a listed, verified email', () => {
    expect(isMarketingViewer(['Ben@Agency.co.uk'], list)).toBe(true);
    expect(isMarketingViewer(['other@x.com', 'ben@agency.co.uk'], list)).toBe(
      true
    );
  });

  it('refuses everyone else', () => {
    expect(isMarketingViewer(['stranger@x.com'], list)).toBe(false);
    expect(isMarketingViewer([], list)).toBe(false);
    // A near miss is a miss: no partial or domain matching.
    expect(isMarketingViewer(['ben@agency.co.uk.evil.com'], list)).toBe(false);
    expect(isMarketingViewer(['xben@agency.co.uk'], list)).toBe(false);
  });

  it('an empty list lets nobody in', () => {
    expect(isMarketingViewer(['ben@agency.co.uk'], [])).toBe(false);
  });
});
