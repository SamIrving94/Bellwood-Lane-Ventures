import { describe, expect, it } from 'vitest';
import type { EnrichedLead } from '../enrichment';
import { type LeadSignals, scoreLead } from '../scorer';
import { DEFAULT_SCORER_CONFIG, mergeScorerConfig } from '../scorer-config';

function listingLead(overrides: Partial<EnrichedLead> = {}): EnrichedLead {
  return {
    probateRef: 'pd-1',
    address: '4 Reduced Road',
    postcode: 'M14 5LL',
    leadType: 'unknown',
    grantDate: '2026-09-01',
    grantType: 'unknown',
    daysSinceGrant: 30,
    goldenWindowLabel: 'cold',
    solicitorFirm: null,
    estateValuePence: null,
    contactName: null,
    contactPhone: null,
    contactEmail: null,
    enrichmentTier: 3,
    sourceTrail: 'propertydata_reduced-properties',
    ...overrides,
  };
}

describe('scorer — listing-text motivation factor', () => {
  it('adds a labelled acquisition factor for a strong read', () => {
    const signals: LeadSignals = {
      listingType: 'reduced-properties',
      motivation: {
        level: 'strong',
        signals: ['executor_sale', 'cash_buyers_only'],
      },
    };
    const without = scoreLead(listingLead(), null, null, {
      listingType: 'reduced-properties',
    });
    const withRead = scoreLead(listingLead(), null, null, signals);

    const factor = withRead.factors.find((f) =>
      f.label.startsWith('Listing text:')
    );
    expect(factor).toBeDefined();
    expect(factor?.dimension).toBe('acquisition');
    expect(factor?.points).toBe(
      DEFAULT_SCORER_CONFIG.motivationSignalPoints.strong
    );
    expect(factor?.label).toContain('executor sale');
    expect(factor?.label).toContain('cash buyers only');
    expect(withRead.acquisition - without.acquisition).toBe(
      DEFAULT_SCORER_CONFIG.motivationSignalPoints.strong
    );
  });

  it('pays the smaller amount for a soft read', () => {
    const b = scoreLead(listingLead(), null, null, {
      motivation: { level: 'some', signals: ['no_onward_chain'] },
    });
    const factor = b.factors.find((f) => f.label.startsWith('Listing text:'));
    expect(factor?.points).toBe(
      DEFAULT_SCORER_CONFIG.motivationSignalPoints.some
    );
  });

  // Dec 2026: 30 of 33 "strong" blurbs in the labelled set only repeated
  // the list they came from. The list has already paid for that fact.
  it('pays nothing when the blurb only repeats its own list', () => {
    const lists: [string, LeadSignals['motivation']][] = [
      [
        'repossessed-properties',
        { level: 'strong', signals: ['repossession'] },
      ],
      [
        'cash-buyers-only-properties',
        { level: 'strong', signals: ['cash_buyers_only'] },
      ],
      [
        'quick-sale-properties',
        { level: 'strong', signals: ['quick_sale_wanted'] },
      ],
      [
        'properties-with-no-chain',
        { level: 'some', signals: ['no_onward_chain'] },
      ],
      [
        'unmodernised-properties',
        { level: 'some', signals: ['needs_modernisation'] },
      ],
    ];
    for (const [listingType, motivation] of lists) {
      const silent = scoreLead(listingLead(), null, null, { listingType });
      const repeats = scoreLead(listingLead(), null, null, {
        listingType,
        motivation,
      });
      expect(
        repeats.factors.some((f) => f.label.startsWith('Listing text:')),
        listingType
      ).toBe(false);
      // Two equal leads score the same whether or not the agent wrote
      // the list's word into the blurb.
      expect(repeats.acquisition, listingType).toBe(silent.acquisition);
    }
  });

  it('still pays in full for a strong fact the list did not state', () => {
    const b = scoreLead(listingLead(), null, null, {
      listingType: 'repossessed-properties',
      motivation: {
        level: 'strong',
        signals: ['repossession', 'quick_sale_wanted'],
      },
    });
    const factor = b.factors.find((f) => f.label.startsWith('Listing text:'));
    expect(factor?.points).toBe(
      DEFAULT_SCORER_CONFIG.motivationSignalPoints.strong
    );
    expect(factor?.label).toContain('quick sale wanted');
    expect(factor?.label).not.toContain('repossession');
  });

  it('drops to the soft amount when the only strong fact was the list’s', () => {
    const b = scoreLead(listingLead(), null, null, {
      listingType: 'cash-buyers-only-properties',
      motivation: {
        level: 'strong',
        signals: ['cash_buyers_only', 'needs_modernisation'],
      },
    });
    const factor = b.factors.find((f) => f.label.startsWith('Listing text:'));
    expect(factor?.points).toBe(
      DEFAULT_SCORER_CONFIG.motivationSignalPoints.some
    );
    expect(factor?.label).toBe('Listing text: needs modernisation');
  });

  it('never raises a soft read to strong', () => {
    const b = scoreLead(listingLead(), null, null, {
      listingType: 'properties-with-no-chain',
      motivation: {
        level: 'some',
        signals: ['no_onward_chain', 'executor_sale'],
      },
    });
    const factor = b.factors.find((f) => f.label.startsWith('Listing text:'));
    expect(factor?.points).toBe(
      DEFAULT_SCORER_CONFIG.motivationSignalPoints.some
    );
  });

  it('counts vacant as strong only with a no-chain the list did not give', () => {
    const fromText = scoreLead(listingLead(), null, null, {
      listingType: 'reduced-properties',
      motivation: { level: 'strong', signals: ['vacant', 'no_onward_chain'] },
    });
    const fromList = scoreLead(listingLead(), null, null, {
      listingType: 'properties-with-no-chain',
      motivation: { level: 'strong', signals: ['vacant', 'no_onward_chain'] },
    });
    const pts = (b: typeof fromText) =>
      b.factors.find((f) => f.label.startsWith('Listing text:'))?.points;
    expect(pts(fromText)).toBe(
      DEFAULT_SCORER_CONFIG.motivationSignalPoints.strong
    );
    expect(pts(fromList)).toBe(
      DEFAULT_SCORER_CONFIG.motivationSignalPoints.some
    );
  });

  it('adds nothing for a null read', () => {
    const b = scoreLead(listingLead(), null, null, { motivation: null });
    expect(b.factors.some((f) => f.label.startsWith('Listing text:'))).toBe(
      false
    );
  });

  it('is founder-tunable and can be switched off from config', () => {
    const off = mergeScorerConfig({
      motivationSignalPoints: { strong: 0, some: 0 },
    });
    const b = scoreLead(
      listingLead(),
      null,
      null,
      { motivation: { level: 'strong', signals: ['executor_sale'] } },
      off
    );
    expect(b.factors.some((f) => f.label.startsWith('Listing text:'))).toBe(
      false
    );

    const partial = mergeScorerConfig({
      motivationSignalPoints: { strong: 12 },
    });
    expect(partial.motivationSignalPoints).toEqual({ strong: 12, some: 3 });
    expect(
      mergeScorerConfig({ motivationSignalPoints: 'junk' })
        .motivationSignalPoints
    ).toEqual(DEFAULT_SCORER_CONFIG.motivationSignalPoints);
  });
});
