import {
  agentsOf,
  areaFacts,
  cameFrom,
  homeFacts,
  homeLine,
  listingSays,
  noticeOf,
  planningFacts,
  scoreWhy,
  sharedHouseFacts,
  strugglingNearby,
  underOffer,
} from '@/lib/scout-facts';
import { describe, expect, it } from 'vitest';

const now = new Date('2026-12-26T12:00:00Z');

describe('a fact we do not have', () => {
  it('is left out, never a dash', () => {
    expect(homeFacts({})).toEqual([]);
    expect(areaFacts({}, null)).toEqual([]);
    expect(planningFacts({}, now)).toEqual([]);
    expect(sharedHouseFacts({})).toEqual([]);
    expect(agentsOf({})).toEqual([]);
    expect(strugglingNearby({})).toBeNull();
    expect(noticeOf({})).toBeNull();
    expect(homeFacts('nonsense')).toEqual([]);
  });
});

describe('the home', () => {
  const labels = (raw: unknown) =>
    Object.fromEntries(homeFacts(raw).map((f) => [f.label, f]));

  it('says where its size came from, and flags a loose match', () => {
    const own = labels({
      avmFull: { floorAreaSqm: 82, floorAreaSource: 'epc_uprn' },
    });
    expect(own.Size).toMatchObject({ value: '883 sq ft (82 m²)', warn: false });
    const loose = labels({ propertyEpc: { floorAreaSqm: 82 } });
    expect(loose.Size.warn).toBe(true);
  });

  it('flags a short lease and a high flood risk', () => {
    const facts = labels({
      snapshot: {
        tenure: { tenure: 'leasehold', remainingLeaseYears: 71 },
        flood: { floodRisk: 'high' },
        councilTax: { band: 'C', averageAnnualBill: 1984.4 },
      },
    });
    expect(facts['Freehold or leasehold']).toMatchObject({
      value: 'Leasehold',
      note: '71 years left',
      warn: true,
    });
    expect(facts['Flood risk'].warn).toBe(true);
    expect(facts['Council tax']).toMatchObject({
      value: 'Band C',
      note: 'About £1,984 a year here',
    });
  });

  it('does not call it leasehold when nobody knows', () => {
    expect(
      labels({ snapshot: { tenure: { tenure: 'unknown' } } })
    ).not.toHaveProperty('Freehold or leasehold');
  });
});

describe('the area', () => {
  it('says which way prices are going', () => {
    const facts = areaFacts(
      {
        snapshot: {
          growth: { forecastGrowthPct: -1.25, fiveYearGrowthPct: 17.2 },
        },
      },
      'falling'
    );
    expect(facts.map((f) => f.value)).toEqual([
      'Falling',
      'Down 1.3%',
      'Up 17.2%',
    ]);
  });

  it('counts the others that are not selling', () => {
    const near = strugglingNearby({
      avmFull: {
        marketSignals: {
          nearbyDistressCount: 1,
          radiusMiles: 0.5,
          nearby: [
            {
              address: '4 The Glebe',
              pricePence: 19_000_000,
              discountPercent: 12.4,
              daysOnMarket: 90,
              bedrooms: 2,
            },
          ],
        },
      },
    });
    expect(near?.words).toBe(
      '1 other is struggling to sell within 0.5 miles. The biggest price cuts first.'
    );
    expect(near?.homes[0].about).toBe(
      '2 bed, £190,000, cut by 12%, listed for 90 days'
    );
  });
});

describe('why it got its score', () => {
  it('splits what helps from what does not, the biggest first', () => {
    const why = scoreWhy({
      scoreFactors: [
        { label: 'Small', points: 2 },
        { label: 'Big', points: 18 },
        { label: 'Flood', points: -5 },
        { label: 'No size', points: 0, tone: 'neutral' },
        { label: 'Nothing', points: 0 },
      ],
      scoreBreakdown: {
        acquisition: 30,
        roi: 18,
        marketTrend: 6,
        risk: -5,
        appraised: false,
      },
      leadingIndicator: { label: 'Big', points: 18 },
    });
    expect(why.up.map((f) => f.label)).toEqual(['Big', 'Small']);
    expect(why.down).toEqual([{ label: 'Flood', points: -5 }]);
    expect(why.missing).toEqual(['No size']);
    expect(why.guess).toBe(true);
    expect(why.parts[0]).toEqual({
      title: 'Chance they will sell',
      got: 30,
      most: 45,
    });
  });
  it('has no parts for an old home', () => {
    expect(scoreWhy({}).parts).toEqual([]);
  });
});

describe('what the listing says', () => {
  it('keeps the agent’s words apart from what was read into them', () => {
    const says = listingSays({
      propertyData: { summary: 'Long garden.' },
      motivationRead: {
        level: 'strong',
        signals: ['quick_sale', 'no_chain'],
        evidence: 'must sell by March',
      },
    });
    expect(says.words).toBe('Long garden.');
    expect(says.push).toEqual({
      strong: true,
      signs: 'Quick sale, no chain',
      quote: 'must sell by March',
    });
  });
  it('says nothing when nothing was read', () => {
    expect(listingSays({ motivationRead: { level: 'none' } }).push).toBeNull();
  });
  it('says so when a prime home has no margin', () => {
    const { prime } = listingSays({
      primeOpportunity: {
        isOpportunity: false,
        discountToArea: 0.02,
        reasons: ['Over £1.5m'],
      },
    });
    expect(prime?.reasons).toHaveLength(2);
    expect(prime?.holds).toBe(false);
  });
});

describe('a probate notice', () => {
  const raw = {
    gazette: {
      deceasedName: 'A Made Up Name',
      dateOfDeath: '2026-10-05',
      claimDeadline: '2027-02-20',
      noticeUrl: 'https://example.com/notice',
      addressSource: 'former_address',
    },
    solicitorFirm: 'Made Up and Partners',
  };
  it('sends you to the firm, and names whose estate it is', () => {
    const notice = noticeOf(raw);
    expect(notice?.firm).toBe('Made Up and Partners');
    expect(notice?.formerHome).toBe(true);
    expect(notice?.facts[0]).toEqual({
      label: 'The estate of',
      value: 'A Made Up Name',
    });
    expect(notice?.facts[1].value).toBe('5 October 2026');
  });
  it('only links to a web address', () => {
    expect(
      noticeOf({ gazette: { noticeUrl: 'javascript:alert(1)' } })?.link
    ).toBeNull();
  });
});

describe('registers', () => {
  it('says what the council decided, and when', () => {
    const facts = planningFacts(
      {
        planning: {
          decisionRating: 'negative',
          decidedAt: '2026-11-16T00:00:00Z',
          authority: 'Medway Council',
        },
      },
      now
    );
    expect(facts[0]).toEqual({
      label: 'The council said',
      value: 'Refused',
      note: '16 Nov',
    });
  });
  it('flags a licence that is about to run out', () => {
    expect(
      sharedHouseFacts({
        hmo: { licenceExpiry: '14 March 2027', licenceExpiringSoon: true },
      })[0]
    ).toMatchObject({ value: '14 March 2027', warn: true });
  });
});

it('knows when somebody else has it already', () => {
  expect(underOffer({ avmFull: { marketSignals: { sstc: true } } })).toBe(true);
  expect(underOffer({})).toBe(false);
});

it('says where it came from in words', () => {
  const facts = cameFrom(
    {
      source: 'propertydata_reduced-properties',
      leadType: 'short_lease',
      track: 'volume',
      rawPayload: {},
      runDate: now,
      createdAt: new Date('2026-12-20T09:00:00Z'),
      sourceTrail: null,
    },
    now
  );
  expect(facts.map((f) => f.value)).toEqual([
    'A PropertyData list',
    '20 Dec',
    'Short lease',
  ]);
});

describe('the home in one line', () => {
  it('says what it is', () => {
    expect(
      homeLine([
        { label: 'Size', value: '883 sq ft (82 m²)' },
        { label: 'Freehold or leasehold', value: 'Freehold' },
        { label: 'Energy rating', value: 'E' },
        { label: 'Flood risk', value: 'Low' },
      ])
    ).toBe('Freehold, 883 sq ft, energy rating E');
  });

  it('says what is wrong with it first', () => {
    expect(
      homeLine([
        { label: 'Size', value: '883 sq ft (82 m²)' },
        {
          label: 'Freehold or leasehold',
          value: 'Leasehold',
          note: '71 years left',
          warn: true,
        },
        { label: 'Flood risk', value: 'High', warn: true },
      ])
    ).toBe('71 years left on the lease, high flood risk');
  });

  it('says nothing when it knows nothing', () => {
    expect(homeLine([])).toBeNull();
  });
});
