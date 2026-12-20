import { describe, expect, it } from 'vitest';
import {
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
      '4 new leads in the last 56 days. 2 this week, up from 1 last week. Most came from Meta form.'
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

describe('where leads drop out', () => {
  it('counts how far each lead got, from its stage and its history', () => {
    const a = deal({ status: 'new_lead' });
    const b = deal({ status: 'contacted' });
    const c = deal({ status: 'rejected', lostReason: 'Went with an agent' });
    const e = deal({ status: 'completed' });
    const spam = deal({ status: 'rejected', lostReason: 'Spam or test' });
    const v = buildDropoff({
      deals: [a, b, c, e, spam],
      moves: [
        // c reached Viewing before it was lost.
        { dealId: c.id, detail: 'Moved from contacted to valuation' },
        { dealId: c.id, detail: 'Moved from valuation to rejected' },
      ],
      notNowReason: 'Not now',
    });
    expect(v.steps.map((s) => [s.label, s.count])).toEqual([
      ['New', 4],
      ['Talking', 3],
      ['Viewing', 2],
      ['Offer sent', 1],
      ['Agreed', 1],
      ['Completed', 1],
    ]);
    expect(v.biggestDrop).toEqual({ from: 'New', to: 'Talking', lost: 1 });
    expect(v.lostReasons).toEqual([{ reason: 'Went with an agent', count: 1 }]);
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
        cards: [],
      },
      now
    );
    expect(v.kind === 'dropoff' && v.steps[0].count).toBe(1);
  });
});

describe("today's call list", () => {
  const card = (over: Record<string, unknown>) => ({
    id: `c${n++}`,
    name: 'Someone, SE9',
    stage: 'contacted',
    stageName: 'Talking',
    createdAt: daysAgo(5),
    nextStepAt: null as Date | null,
    nextStepNote: null as string | null,
    ...over,
  });
  it('puts overdue first, then due today, then new leads, then no next step', () => {
    const later = card({
      name: 'Later',
      nextStepAt: new Date('2026-12-22T10:00:00Z'),
    });
    const none = card({ name: 'None' });
    const fresh = card({
      name: 'Fresh',
      stage: 'new_lead',
      stageName: 'New',
      createdAt: new Date('2026-12-20T12:00:00Z'),
    });
    const due = card({
      name: 'Due',
      nextStepAt: new Date('2026-12-20T17:00:00Z'),
      nextStepNote: 'call back',
    });
    const overdue = card({
      name: 'Overdue',
      nextStepAt: new Date('2026-12-19T10:00:00Z'),
    });
    const v = buildCallList([later, none, fresh, due, overdue], now);
    expect(v.items.map((i) => i.name)).toEqual([
      'Overdue',
      'Due',
      'Fresh',
      'None',
    ]);
    expect(v.items[1].why).toBe('Due at 17:00: call back');
    expect(v.items[2].why).toBe('New lead, came in 3 hours ago');
    expect(v.summary).toBe(
      '4 to call, 1 overdue, 1 new lead. Start at the top.'
    );
  });
  it('never carries a phone number or email', () => {
    const v = buildCallList([card({ name: 'Ann, SE9' })], now);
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
