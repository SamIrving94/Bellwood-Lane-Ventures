import { describe, expect, it } from 'vitest';
import {
  type CallNeed,
  type CallNeeds,
  type StatActivity,
  type StatDeal,
  buildCallList,
  buildDropoff,
  clampDays,
  runChart,
  runView,
  specForQuestion,
  specFromModel,
  stagesInMove,
  weekKey,
} from '../lib/ask/views';

// Sunday 20 Dec 2026, 3pm UK. Weeks start on Monday.
const now = new Date('2026-12-20T15:00:00Z');
const daysAgo = (n: number, h = 12) =>
  new Date(Date.UTC(2026, 11, 20 - n, h, 0, 0));

let n = 0;
const deal = (over: Partial<StatDeal> = {}): StatDeal => ({
  id: `d${n++}`,
  createdAt: daysAgo(1),
  status: 'new_lead',
  stageName: 'New',
  sourceLabel: 'Meta form',
  area: 'SE9',
  lostReason: null,
  lostAt: null,
  ...over,
});

describe('the three first questions are answered with no model', () => {
  it('picks the right picture', () => {
    expect(specForQuestion('Leads by week')).toMatchObject({
      type: 'chart',
      measure: 'new_leads',
      groupBy: 'week',
      splitBySource: true,
    });
    expect(specForQuestion('How many leads have we had?')).toMatchObject({
      measure: 'new_leads',
    });
    expect(specForQuestion('New sellers by week')).toMatchObject({
      measure: 'new_leads',
    });
    // About who is waiting, not how many came: that is for the model.
    expect(specForQuestion('How many sellers need me?')).toBeNull();
    expect(specForQuestion('Where do we lose sellers?')).toMatchObject({
      type: 'funnel',
    });
    expect(specForQuestion('Where do leads drop out?')).toEqual({
      type: 'funnel',
      days: 90,
    });
    expect(specForQuestion('where are we losing people')).toMatchObject({
      type: 'funnel',
    });
    expect(specForQuestion('Who should I call today?')).toEqual({
      type: 'call_list',
    });
    expect(specForQuestion('Why are we losing deals?')).toMatchObject({
      measure: 'lost',
      groupBy: 'lost_reason',
    });
    expect(specForQuestion('calls this month')).toMatchObject({
      measure: 'calls',
      days: 30,
    });
  });
  it('leaves other questions to the model', () => {
    expect(specForQuestion('Tell me about Margaret')).toBeNull();
    expect(specForQuestion('Open the pipeline')).toBeNull();
  });
});

describe('leads by week', () => {
  it('counts each week, keeps empty weeks, and splits by source', () => {
    const deals = [
      deal({ createdAt: daysAgo(0) }), // this week (Mon 14 Dec on)
      deal({ createdAt: daysAgo(2), sourceLabel: 'Website form' }),
      deal({ createdAt: daysAgo(9) }), // last week
      deal({ createdAt: daysAgo(30) }),
      deal({ createdAt: daysAgo(400) }), // too old
    ];
    const v = runChart(
      {
        type: 'chart',
        measure: 'new_leads',
        groupBy: 'week',
        splitBySource: true,
        chart: 'bar',
        days: 56,
      },
      deals,
      [],
      now
    );
    expect(v.timeline).toBe(true);
    expect(v.rows).toHaveLength(8);
    expect(v.total).toBe(4);
    expect(v.rows.at(-1)).toMatchObject({ label: '14 Dec', total: 2 });
    expect(v.rows.at(-2)).toMatchObject({ label: '7 Dec', total: 1 });
    expect(v.series).toEqual(['Meta form', 'Website form']);
    expect(v.rows.at(-1)?.parts).toEqual([1, 1]);
    // Every bar adds up: the parts are the total.
    for (const r of v.rows) {
      expect(r.parts.reduce((a, b) => a + b, 0)).toBe(r.total);
    }
    expect(v.summary).toBe(
      '4 new sellers in the last 56 days. 2 this week, up from 1 last week. Most came from Meta form.'
    );
  });
  it('leaves spam and duplicates out of every count', () => {
    const v = runChart(
      {
        type: 'chart',
        measure: 'new_leads',
        groupBy: 'source',
        splitBySource: false,
        chart: 'bar',
        days: 30,
      },
      [
        deal(),
        deal({ status: 'rejected', lostReason: 'Spam or test' }),
        deal({ status: 'rejected', lostReason: 'Duplicate' }),
      ],
      [],
      now
    );
    expect(v.total).toBe(1);
    expect(v.timeline).toBe(false);
  });
  it('folds sources past the top three into Other', () => {
    const deals = ['A', 'A', 'B', 'B', 'C', 'D', 'E'].map((s) =>
      deal({ sourceLabel: s })
    );
    const v = runChart(
      {
        type: 'chart',
        measure: 'new_leads',
        groupBy: 'week',
        splitBySource: true,
        chart: 'bar',
        days: 14,
      },
      deals,
      [],
      now
    );
    expect(v.series).toEqual(['A', 'B', 'C', 'Other']);
    expect(v.rows.at(-1)?.parts).toEqual([2, 2, 1, 2]);
  });
  it('puts weeks on UK Mondays', () => {
    expect(weekKey(new Date('2026-12-20T23:30:00Z'))).toBe('2026-12-14');
    expect(weekKey(new Date('2026-12-21T00:30:00Z'))).toBe('2026-12-21');
  });
});

describe('other counts from the activity log', () => {
  const d = deal();
  const acts: StatActivity[] = [
    {
      dealId: d.id,
      action: 'contact',
      detail: 'Called, no answer',
      createdAt: daysAgo(1),
    },
    {
      dealId: d.id,
      action: 'contact',
      detail: 'Called, spoke to them',
      createdAt: daysAgo(0),
    },
    {
      dealId: d.id,
      action: 'contact',
      detail: 'Opened WhatsApp',
      createdAt: daysAgo(0),
    },
    {
      dealId: d.id,
      action: 'status_change',
      detail: 'Moved from contacted to valuation',
      createdAt: daysAgo(0),
    },
    {
      dealId: 'gone',
      action: 'contact',
      detail: 'Called, no answer',
      createdAt: daysAgo(0),
    },
  ];
  const count = (measure: 'calls' | 'conversations' | 'viewings' | 'offers') =>
    runChart(
      {
        type: 'chart',
        measure,
        groupBy: 'day',
        splitBySource: false,
        chart: 'bar',
        days: 7,
      },
      [d],
      acts,
      now
    ).total;
  it('counts calls, answered calls, viewings and offers', () => {
    expect(count('calls')).toBe(2);
    expect(count('conversations')).toBe(1);
    expect(count('viewings')).toBe(1);
    expect(count('offers')).toBe(0);
  });
});

describe('where we lose sellers', () => {
  const steps = (v: ReturnType<typeof buildDropoff>) =>
    v.steps.map((s) => [s.label, s.count, s.lost, s.going]);

  it('counts how far each one got, and only the lost ones as lost', () => {
    const c = deal({ status: 'rejected', lostReason: 'Went with an agent' });
    const v = buildDropoff({
      deals: [
        deal({ status: 'new_lead' }),
        deal({ status: 'contacted' }),
        deal({ status: 'contacted' }),
        c,
        deal({ status: 'completed' }),
        deal({ status: 'rejected', lostReason: 'Spam or test' }),
      ],
      moves: [
        // c reached Viewing before it was lost.
        { dealId: c.id, detail: 'Moved from contacted to valuation' },
        { dealId: c.id, detail: 'Moved from valuation to rejected' },
      ],
      notNowReason: 'Not now',
    });
    expect(steps(v)).toEqual([
      ['New', 5, 0, 1],
      ['Talking', 4, 0, 2],
      ['Viewing', 2, 1, 0],
      ['Offer sent', 1, 0, 0],
      ['Agreed', 1, 0, 0],
      ['Completed', 1, 0, 0],
    ]);
    expect(v.worst).toBe('Viewing');
    expect(v.lostReasons).toEqual([{ reason: 'Went with an agent', count: 1 }]);
    expect(v.summary).toBe(
      '5 new sellers in the last 90 days, and 1 lost: 1 at Viewing. The main reason: Went with an agent.'
    );
  });

  it('points at one stage only when it lost the most', () => {
    const lost = (status = 'rejected') => deal({ status });
    const [a, b, c] = [lost(), lost(), lost()];
    const at = (d: { id: string }, stage: string) => ({
      dealId: d.id,
      detail: `Moved from ${stage} to rejected`,
    });
    const run = (moves: ReturnType<typeof at>[], deals = [a, b, c]) =>
      buildDropoff({ deals, moves, notNowReason: 'Not now' });
    const one = run([at(a, 'contacted'), at(b, 'contacted')]);
    expect(one.worst).toBe('Talking');
    expect(one.summary).toContain('3 lost: 2 at Talking, 1 at New.');
    expect(run([at(a, 'contacted')], [a, b]).worst).toBeNull();
  });

  it('does not count somebody who said not now as lost', () => {
    const v = buildDropoff({
      deals: [
        deal({ status: 'withdrawn', lostReason: 'Not now' }),
        deal({ status: 'exchanged' }),
      ],
      moves: [],
      notNowReason: 'Not now',
    });
    expect(v.worst).toBeNull();
    expect(v.summary).toBe('2 new sellers in the last 90 days, and none lost.');
    // Exchanged is shown as part of Agreed.
    expect(steps(v)[4]).toEqual(['Agreed', 1, 0, 1]);
  });

  it('reads the move lines update-status writes', () => {
    expect(stagesInMove('Moved from offer made to rejected')).toEqual([3]);
    expect(stagesInMove('Moved from new lead to contacted')).toEqual([0, 1]);
    expect(stagesInMove('something else')).toEqual([]);
  });
  it('only counts leads from the period asked about', () => {
    const v = runView(
      { type: 'funnel', days: 90 },
      {
        deals: [deal(), deal({ createdAt: daysAgo(120) })],
        activities: [],
        needs: { items: [], unknown: 0, complete: true },
      },
      now
    );
    expect(v.kind === 'dropoff' && v.steps[0].count).toBe(1);
  });
});

describe("today's call list", () => {
  // The order and who is on it are Home's (needs-you.test.ts). This only
  // puts it into words, so it can never disagree with the red badge.
  const need = (over: Partial<CallNeed> = {}): CallNeed => ({
    dealId: `c${n++}`,
    name: 'Someone, SE9',
    stageName: 'Talking',
    kind: 'late',
    at: null,
    by: null,
    tries: 0,
    note: null,
    due: null,
    viewed: null,
    waited: false,
    ...over,
  });
  const list = (items: CallNeed[], over: Partial<CallNeeds> = {}) =>
    buildCallList({ items, unknown: 0, complete: true, ...over }, now);

  it('keeps the order it is given and says why each one is on it', () => {
    const v = list([
      need({ kind: 'wrote', by: 'text', at: new Date('2026-12-20T13:00:00Z') }),
      need({ kind: 'wrote', by: 'call', at: new Date('2026-12-20T14:00:00Z') }),
      need({ kind: 'new', at: new Date('2026-12-20T12:00:00Z') }),
      need({
        kind: 'today',
        at: new Date('2026-12-20T17:00:00Z'),
        note: 'call back',
      }),
      need({ kind: 'late', at: new Date('2026-12-18T10:00:00Z') }),
      need({ kind: 'late' }),
      need({ kind: 'letgo', tries: 3 }),
    ]);
    expect(v.items.map((i) => i.why)).toEqual([
      'Wrote to us 2 hours ago',
      'Rang us 1 hour ago',
      'New, came in 3 hours ago',
      'Booked for 5pm: call back',
      '2 days late',
      'Nothing is booked',
      '3 tries, no reply',
    ]);
    expect(v.summary).toBe('7 sellers need you. Start at the top.');
  });

  it('is red for what we are late with, and amber for the rest', () => {
    const at = (iso: string) => new Date(iso);
    const v = list([
      need({ kind: 'wrote', by: 'text', at: at('2026-12-20T13:00:00Z') }),
      need({ kind: 'today', due: at('2026-12-20T14:55:00Z') }),
      need({ kind: 'today', due: at('2026-12-20T14:30:00Z') }),
      need({ kind: 'late', at: at('2026-12-18T10:00:00Z') }),
      need({ kind: 'late' }),
      need({ kind: 'new', at: at('2026-12-20T12:00:00Z') }),
      need({ kind: 'new', at: at('2026-12-18T12:00:00Z'), waited: true }),
    ]);
    expect(v.items.map((i) => i.tone)).toEqual([
      'red',
      'amber',
      'red',
      'red',
      'amber',
      'amber',
      'red',
    ]);
  });

  it('knows a home we have seen, and an offer we promised', () => {
    const v = list([
      need({
        kind: 'today',
        at: new Date('2026-12-19T11:00:00Z'),
        viewed: new Date('2026-12-19T11:00:00Z'),
        note: 'Viewing',
      }),
      need({
        kind: 'today',
        due: new Date('2026-12-18T10:00:00Z'),
        note: 'Send the offer',
      }),
      need({
        kind: 'today',
        at: new Date('2026-12-20T10:00:00Z'),
        note: 'Send the offer',
      }),
    ]);
    expect(v.items.map((i) => i.why)).toEqual([
      'Seen yesterday. How did the viewing go?',
      'Send the offer, 2 days late',
      'For today: Send the offer',
    ]);
  });

  it('counts texts from numbers we do not know, as Home does', () => {
    const v = list([need()], { unknown: 1 });
    expect(v.summary).toContain('2 sellers need you.');
    expect(v.summary).toContain('1 of them is from a number we do not know');
  });

  it('never says all clear when part of the list did not load', () => {
    expect(list([]).summary).toBe('Nobody needs you right now.');
    const v = list([], { complete: false });
    expect(v.summary).not.toContain('Nobody');
    expect(v.summary).toContain('did not load');
  });

  it('shows eight and says how many more', () => {
    const v = list(Array.from({ length: 11 }, () => need()));
    expect(v.items).toHaveLength(8);
    expect(v.more).toBe(3);
  });

  it('never carries a phone number or email', () => {
    const v = list([need({ name: 'Ann, SE9' })]);
    expect(Object.keys(v.items[0]).sort()).toEqual(
      ['dealId', 'name', 'stageName', 'tone', 'why'].sort()
    );
  });
});

describe('the model only picks from the menu', () => {
  it('turns its flat choice into a safe spec', () => {
    expect(
      specFromModel({
        type: 'chart',
        measure: 'calls',
        groupBy: 'day',
        splitBySource: null,
        chart: 'line',
        days: 900,
      })
    ).toEqual({
      type: 'chart',
      measure: 'calls',
      groupBy: 'day',
      splitBySource: false,
      chart: 'line',
      days: 31,
    });
    expect(
      specFromModel({
        type: null,
        measure: null,
        groupBy: null,
        splitBySource: null,
        chart: null,
        days: null,
      })
    ).toBeNull();
    expect(
      specFromModel({
        type: 'chart',
        measure: null,
        groupBy: 'week',
        splitBySource: true,
        chart: 'bar',
        days: 56,
      })
    ).toBeNull();
  });
  it('keeps periods readable', () => {
    expect(clampDays(1, 'week')).toBe(7);
    expect(clampDays(Number.NaN, 'week')).toBe(56);
    expect(clampDays(500, 'month')).toBe(365);
  });
});
