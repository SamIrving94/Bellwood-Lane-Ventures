/**
 * ASK KEPT'S PICTURE ANSWERS
 * --------------------------
 * Founder, 20 Dec 2026: "on the app in the chat we can't use graphs or
 * anything like that?" and then "why do you have to limit it to three?"
 *
 * So the answer can be a picture, built from a few blocks:
 * bar chart, line chart, table, funnel, and a list of seller cards.
 *
 * How a question becomes a chart:
 * 1. The model (or the quick matcher below) fills a small QUESTION SPEC:
 *    what to count (`measure`), how to split it (`groupBy`), over how many
 *    days, and which block to draw. It is a menu, not code: there is no
 *    query language, so a question can't read anything off the menu and
 *    can't change anything at all.
 * 2. Code counts (`runChart`, `buildDropoff`, `buildCallList`) from rows
 *    read once from the pipeline (`lib/ask/stats.ts`, read-only).
 * 3. The model never writes a number. The summary line under each chart is
 *    written by code from the same counts, so a chart can't show a figure
 *    that was made up.
 *
 * Pure, so every count is tested (__tests__/ask-views.test.ts). No contact
 * details and no prices: the most a chart shows is a first name and an
 * outward code, the same as an alert.
 */

import {
  HOW_WAS_IT,
  type NeedKind,
  type WroteBy,
  isLate,
  needsYouLine,
} from '../needs-you';
import { howLate, isAnyTime } from '../pipeline-stages';
import { longAgo, ukClock, ukOn } from '../uk-time';

export const MEASURES = [
  'new_leads',
  'calls',
  'conversations',
  'viewings',
  'offers',
  'completed',
  'lost',
  'open_cards',
] as const;
export type Measure = (typeof MEASURES)[number];

export const GROUP_BYS = [
  'day',
  'week',
  'month',
  'source',
  'stage',
  'lost_reason',
  'area',
] as const;
export type GroupBy = (typeof GROUP_BYS)[number];

export const CHARTS = ['bar', 'line', 'table'] as const;
export type ChartType = (typeof CHARTS)[number];

export const VIEW_TYPES = ['chart', 'funnel', 'call_list'] as const;
export type ViewType = (typeof VIEW_TYPES)[number];

/** What a question asks for. Every field is from a fixed list. */
export type ViewSpec =
  | {
      type: 'chart';
      measure: Measure;
      groupBy: GroupBy;
      /** Split each bar by where the lead came from (time groupings only). */
      splitBySource: boolean;
      chart: ChartType;
      days: number;
    }
  | { type: 'funnel'; days: number }
  | { type: 'call_list' };

const MEASURE_LABEL: Record<Measure, string> = {
  new_leads: 'New sellers',
  calls: 'Calls made',
  conversations: 'Calls answered',
  viewings: 'Viewings booked',
  offers: 'Offers sent',
  completed: 'Completed',
  lost: 'Lost',
  open_cards: 'Open sellers',
};

const GROUP_LABEL: Record<GroupBy, string> = {
  day: 'by day',
  week: 'by week',
  month: 'by month',
  source: 'by where they came from',
  stage: 'by stage',
  lost_reason: 'by reason',
  area: 'by area',
};

export type ChartView = {
  kind: 'chart';
  chart: ChartType;
  /** Rows are days, weeks or months, oldest first. */
  timeline: boolean;
  title: string;
  /** Names for each part of a bar, biggest first. One entry when unsplit. */
  series: string[];
  rows: { label: string; total: number; parts: number[] }[];
  total: number;
  summary: string;
};

export type DropoffView = {
  kind: 'dropoff';
  days: number;
  steps: {
    label: string;
    /** Got at least this far. */
    count: number;
    /** Got this far and no further, and we lost them. */
    lost: number;
    /** Got this far and no further yet. */
    going: number;
  }[];
  /** The stage where the most were lost. Null when no one stage stands out. */
  worst: string | null;
  lostReasons: { reason: string; count: number }[];
  summary: string;
};

export type CallListView = {
  kind: 'call_list';
  items: {
    dealId: string;
    name: string;
    stageName: string;
    why: string;
    tone: 'red' | 'amber' | 'green';
  }[];
  more: number;
  summary: string;
};

export type AskView = ChartView | DropoffView | CallListView;

const DAY = 24 * 60 * 60 * 1000;
export const MAX_DAYS = 365;

/** Reasons that are not real sellers: kept out of every count. */
export const NOT_A_SELLER = new Set(['Spam or test', 'Duplicate']);

// ------------------------------------------------------------ the rows

/** One pipeline card, as the counts see it. No contact details, no prices. */
export type StatDeal = {
  id: string;
  createdAt: Date;
  status: string;
  stageName: string;
  sourceLabel: string;
  area: string | null;
  lostReason: string | null;
  /** When the lost reason was set (DealPlan.updatedAt). */
  lostAt: Date | null;
};

/** One line of a card's activity log. */
export type StatActivity = {
  dealId: string;
  action: string;
  detail: string | null;
  createdAt: Date;
};

const OPEN = new Set([
  'new_lead',
  'contacted',
  'valuation',
  'offer_made',
  'under_offer',
  'exchanged',
]);

/** A thing that happened to a card, at a time. What every chart counts. */
type Event = { at: Date; deal: StatDeal };

const movedTo = (a: StatActivity, stage: string) =>
  a.action === 'status_change' &&
  (a.detail?.replace(/_/g, ' ').endsWith(`to ${stage.replace(/_/g, ' ')}`) ??
    false);

export function eventsFor(
  measure: Measure,
  deals: StatDeal[],
  activities: StatActivity[],
  now: Date = new Date()
): Event[] {
  const real = deals.filter(
    (d) => !(d.lostReason && NOT_A_SELLER.has(d.lostReason))
  );
  const byId = new Map(real.map((d) => [d.id, d]));
  const fromLog = (match: (a: StatActivity) => boolean): Event[] =>
    activities.flatMap((a) => {
      const deal = byId.get(a.dealId);
      return deal && match(a) ? [{ at: a.createdAt, deal }] : [];
    });

  switch (measure) {
    case 'new_leads':
      return real.map((d) => ({ at: d.createdAt, deal: d }));
    case 'calls':
      return fromLog(
        (a) => a.action === 'contact' && Boolean(a.detail?.startsWith('Called'))
      );
    case 'conversations':
      return fromLog(
        (a) => a.action === 'contact' && a.detail === 'Called, spoke to them'
      );
    case 'viewings':
      return fromLog((a) => movedTo(a, 'valuation'));
    case 'offers':
      return fromLog((a) => movedTo(a, 'offer_made'));
    case 'completed':
      return fromLog((a) => movedTo(a, 'completed'));
    case 'lost':
      return real
        .filter(
          (d) =>
            (d.status === 'rejected' || d.status === 'withdrawn') &&
            d.lostReason &&
            d.lostReason !== 'Not now'
        )
        .map((d) => ({ at: d.lostAt ?? d.createdAt, deal: d }));
    case 'open_cards':
      // A snapshot: every open card, dated now so any period holds it.
      return real
        .filter((d) => OPEN.has(d.status))
        .map((d) => ({ at: now, deal: d }));
    default:
      return [];
  }
}

// ------------------------------------------------------------ grouping

const ukDate = (d: Date) =>
  d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

/** Monday (UK date) of the week holding `d`, as yyyy-mm-dd. */
export function weekKey(d: Date): string {
  const [y, m, day] = ukDate(d).split('-').map(Number);
  const asUtc = new Date(Date.UTC(y, m - 1, day));
  asUtc.setUTCDate(asUtc.getUTCDate() - ((asUtc.getUTCDay() + 6) % 7));
  return asUtc.toISOString().slice(0, 10);
}

const TIME = new Set<GroupBy>(['day', 'week', 'month']);

function timeKey(d: Date, g: GroupBy): string {
  if (g === 'day') {
    return ukDate(d);
  }
  if (g === 'week') {
    return weekKey(d);
  }
  return ukDate(d).slice(0, 7);
}

function timeLabel(key: string, g: GroupBy): string {
  const d = new Date(`${key.length === 7 ? `${key}-01` : key}T12:00:00Z`);
  if (g === 'month') {
    return d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  }
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/** Every day/week/month key from `from` to `now`, so empty weeks show. */
function timeKeys(from: Date, now: Date, g: GroupBy): string[] {
  const keys: string[] = [];
  for (let t = from.getTime(); t <= now.getTime() + DAY; t += DAY) {
    const k = timeKey(new Date(Math.min(t, now.getTime())), g);
    if (keys.at(-1) !== k && !keys.includes(k)) {
      keys.push(k);
    }
  }
  return keys;
}

function groupOf(e: Event, g: GroupBy): string {
  switch (g) {
    case 'source':
      return e.deal.sourceLabel;
    case 'stage':
      return e.deal.stageName;
    case 'lost_reason':
      return e.deal.lostReason ?? 'No reason given';
    case 'area':
      return e.deal.area ?? 'Area not known';
    default:
      return timeKey(e.at, g);
  }
}

/** Sensible spans: a day chart past 31 days is unreadable on a phone. */
export function clampDays(days: number, g: GroupBy): number {
  const max = g === 'day' ? 31 : g === 'week' ? 182 : MAX_DAYS;
  const n = Number.isFinite(days) ? Math.round(days) : 56;
  return Math.min(max, Math.max(7, n));
}

const MAX_SERIES = 3;
const MAX_ROWS = 12;

const plural = (n: number, word: string) =>
  `${n} ${n === 1 ? word.replace(/s$/, '') : word}`;

export function runChart(
  spec: Extract<ViewSpec, { type: 'chart' }>,
  deals: StatDeal[],
  activities: StatActivity[],
  now: Date = new Date()
): ChartView {
  const g = spec.groupBy;
  const isTime = TIME.has(g);
  const days = clampDays(spec.days, g);
  const from = new Date(now.getTime() - (days - 1) * DAY);
  const events = eventsFor(spec.measure, deals, activities, now).filter(
    (e) => e.at >= from && e.at <= new Date(now.getTime() + 60_000)
  );

  // Split by source only along time, where it reads as stacked bars.
  const split = spec.splitBySource && isTime;
  const sourceTotals = new Map<string, number>();
  for (const e of events) {
    sourceTotals.set(
      e.deal.sourceLabel,
      (sourceTotals.get(e.deal.sourceLabel) ?? 0) + 1
    );
  }
  const ranked = [...sourceTotals.entries()].sort((a, b) => b[1] - a[1]);
  const named = split
    ? ranked.length > MAX_SERIES + 1
      ? ranked.slice(0, MAX_SERIES).map(([s]) => s)
      : ranked.map(([s]) => s)
    : [];
  const series = split
    ? ranked.length > named.length
      ? [...named, 'Other']
      : named.length
        ? named
        : [MEASURE_LABEL[spec.measure]]
    : [MEASURE_LABEL[spec.measure]];

  const counts = new Map<string, number[]>();
  const keys = isTime ? timeKeys(from, now, g) : [];
  for (const k of keys) {
    counts.set(
      k,
      series.map(() => 0)
    );
  }
  for (const e of events) {
    const k = groupOf(e, g);
    const parts = counts.get(k) ?? series.map(() => 0);
    let i = 0;
    if (split) {
      const at = named.indexOf(e.deal.sourceLabel);
      i = at === -1 ? series.length - 1 : at;
    }
    parts[i] += 1;
    counts.set(k, parts);
  }

  let rows = [...counts.entries()].map(([k, parts]) => ({
    label: isTime ? timeLabel(k, g) : k,
    total: parts.reduce((a, b) => a + b, 0),
    parts,
    key: k,
  }));
  if (isTime) {
    rows.sort((a, b) => a.key.localeCompare(b.key));
    rows = rows.slice(-Math.max(MAX_ROWS, g === 'day' ? 31 : MAX_ROWS));
  } else {
    rows.sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
    if (rows.length > MAX_ROWS) {
      const rest = rows.slice(MAX_ROWS - 1);
      rows = [
        ...rows.slice(0, MAX_ROWS - 1),
        {
          label: 'Everything else',
          total: rest.reduce((a, r) => a + r.total, 0),
          parts: [rest.reduce((a, r) => a + r.total, 0)],
          key: '~',
        },
      ];
    }
  }

  const total = events.length;
  const what = MEASURE_LABEL[spec.measure].toLowerCase();
  const span =
    spec.measure === 'open_cards' ? 'right now' : `in the last ${days} days`;
  let summary: string;
  if (total === 0) {
    summary = `No ${what} ${span}.`;
  } else if (isTime && rows.length >= 2) {
    const cur = rows.at(-1)?.total ?? 0;
    const prev = rows.at(-2)?.total ?? 0;
    const unit = g === 'day' ? 'today' : `this ${g}`;
    const last = g === 'day' ? 'yesterday' : `last ${g}`;
    summary = `${plural(total, what)} ${span}. ${cur} ${unit}${cur === prev ? `, the same as ${last}` : `, ${cur > prev ? 'up' : 'down'} from ${prev} ${last}`}.`;
  } else {
    const top = rows[0];
    summary = `${plural(total, what)} ${span}.${top && !isTime ? ` Most: ${top.label} (${top.total}).` : ''}`;
  }
  if (split && ranked[0]) {
    summary += ` Most came from ${ranked[0][0]}.`;
  }

  return {
    kind: 'chart',
    chart: !isTime && spec.chart === 'line' ? 'bar' : spec.chart,
    timeline: isTime,
    title: `${MEASURE_LABEL[spec.measure]} ${GROUP_LABEL[g]}`,
    series,
    rows: rows.map(({ key: _k, ...r }) => r),
    total,
    summary,
  };
}

// ---------------------------------------------------------------- funnel

/** The pipeline in order. "Completed" counts as past every stage. */
const LADDER = [
  { key: 'new_lead', label: 'New' },
  { key: 'contacted', label: 'Talking' },
  { key: 'valuation', label: 'Viewing' },
  { key: 'offer_made', label: 'Offer sent' },
  { key: 'under_offer', label: 'Agreed' },
  { key: 'exchanged', label: 'Exchanged' },
  { key: 'completed', label: 'Completed' },
] as const;

const rankOf = (status: string): number =>
  LADDER.findIndex((s) => s.key === status);

/**
 * The stages named in a status_change line. update-status writes
 * "Moved from offer made to rejected" (first underscore only replaced),
 * so spaces are put back to underscores before matching.
 */
export function stagesInMove(detail: string | null): number[] {
  const m = detail?.match(/^Moved from (.+?) to (.+)$/);
  if (!m) {
    return [];
  }
  return [m[1], m[2]]
    .map((s) => rankOf(s.trim().replace(/\s+/g, '_')))
    .filter((r) => r >= 0);
}

/** Exchanged is short and rare, so it is shown as part of Agreed. */
const STEPS = LADDER.filter((s) => s.key !== 'exchanged');
const stepAt = (rank: number): number =>
  STEPS.filter((s) => rankOf(s.key) <= rank).length - 1;

const LOST = new Set(['rejected', 'withdrawn']);
const TOP_REASONS = 4;

/** "3 lost: 2 at Talking, 1 at New", but "26 lost, all at New". */
const lostAt = (
  where: { label: string; lost: number }[],
  lost: number
): string =>
  where.length === 1
    ? `${lost} lost, ${lost > 1 ? 'all ' : ''}at ${where[0].label}`
    : `${lost} lost: ${where.map((s) => `${s.lost} at ${s.label}`).join(', ')}`;

/**
 * Where we lose sellers. Only the ones we have really lost: a seller still
 * at Talking has not stopped there, and one who said "not now" may be back.
 */
export function buildDropoff(
  input: {
    deals: { id: string; status: string; lostReason: string | null }[];
    moves: { dealId: string; detail: string | null }[];
    notNowReason: string;
  },
  days = 90
): DropoffView {
  const real = input.deals.filter(
    (d) => !(d.lostReason && NOT_A_SELLER.has(d.lostReason))
  );
  const furthest = new Map(
    real.map((d) => [d.id, Math.max(0, rankOf(d.status))])
  );
  for (const m of input.moves) {
    const now = furthest.get(m.dealId);
    if (now !== undefined) {
      furthest.set(m.dealId, Math.max(now, ...stagesInMove(m.detail)));
    }
  }

  const isLost = (d: (typeof real)[number]) =>
    LOST.has(d.status) && d.lostReason !== input.notNowReason;
  const reached = real.map((d) => ({
    step: stepAt(furthest.get(d.id) ?? 0),
    lost: isLost(d),
  }));
  const last = STEPS.length - 1;
  const steps = STEPS.map(({ label }, i) => {
    const here = reached.filter((r) => r.step === i);
    const lost = here.filter((r) => r.lost).length;
    return {
      label,
      count: reached.filter((r) => r.step >= i).length,
      lost,
      going: i === last ? 0 : here.length - lost,
    };
  });

  const reasons = new Map<string, number>();
  for (const d of real.filter(isLost)) {
    if (d.lostReason) {
      reasons.set(d.lostReason, (reasons.get(d.lostReason) ?? 0) + 1);
    }
  }
  const lostReasons = [...reasons.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_REASONS);

  const where = steps.filter((s) => s.lost > 0).sort((a, b) => b.lost - a.lost);
  const lost = where.reduce((sum, s) => sum + s.lost, 0);
  const all = plural(real.length, 'new sellers');
  const summary = [
    real.length === 0 && `No new sellers in the last ${days} days yet.`,
    real.length > 0 &&
      lost === 0 &&
      `${all} in the last ${days} days, and none lost.`,
    lost > 0 && `${all} in the last ${days} days, and ${lostAt(where, lost)}.`,
    lostReasons[0] && `The main reason: ${lostReasons[0].reason}.`,
  ]
    .filter(Boolean)
    .join(' ');

  return {
    kind: 'dropoff',
    days,
    steps,
    worst: where[0]?.lost > (where[1]?.lost ?? 0) ? where[0].label : null,
    lostReasons,
    summary,
  };
}

// ---------------------------------------------------------------- calls

/** One seller from the "who needs you" list (lib/needs-you.ts), named. */
export type CallNeed = {
  dealId: string;
  name: string;
  stageName: string;
  kind: NeedKind;
  at: Date | null;
  by: WroteBy | null;
  tries: number;
  note: string | null;
  /** The time somebody agreed, once it is here. */
  due: Date | null;
  /** When we saw their home, and nobody has said how it went. */
  viewed: Date | null;
  /** New, and longer ago than we say anybody waits. */
  waited: boolean;
};

export type CallNeeds = {
  items: CallNeed[];
  /** Texts from numbers on no card: in the count, but with no card to show. */
  unknown: number;
  /** False when part of the list could not be read. */
  complete: boolean;
};

const MAX_CALLS = 8;

type Tone = CallListView['items'][number]['tone'];

/** The same colours as the dot on their Pipeline card (board-card.ts). */
function toneOf(n: CallNeed, now: Date): Tone {
  if (n.due) {
    return isLate(n.due, now) ? 'red' : 'amber';
  }
  // A date that went by was a promise. No date at all is only a gap.
  return n.waited || n.kind === 'wrote' || (n.kind === 'late' && n.at)
    ? 'red'
    : 'amber';
}

function whyNow(n: CallNeed, now: Date): string {
  const note = n.note ? `: ${n.note.slice(0, 50)}` : '';
  const at = n.at ?? now;
  if (n.viewed) {
    return `Seen ${ukOn(n.viewed, now)}. ${HOW_WAS_IT}`;
  }
  if (n.due) {
    const late = isLate(n.due, now) && `${howLate(n.due, n.note, now)} late`;
    return isAnyTime(n.note)
      ? [n.note, late].filter(Boolean).join(', ')
      : `Booked for ${ukClock(n.due)}${late ? `, ${late}` : ''}${note}`;
  }
  switch (n.kind) {
    case 'wrote':
      return `${n.by === 'call' ? 'Rang' : 'Wrote to'} us ${longAgo(at, now)}`;
    case 'new':
      return `New, came in ${longAgo(at, now)}`;
    case 'today':
      return isAnyTime(n.note)
        ? `For today${note}`
        : `Booked for ${ukClock(at)}${note}`;
    case 'late':
      return n.at
        ? `${howLate(at, n.note, now)} late${note}`
        : 'Nothing is booked';
    default:
      return `${n.tries} tries, no reply`;
  }
}

/**
 * Who to ring today: the same sellers as Home, in the same order, so the
 * chat, the list and the red badge can never disagree.
 */
export function buildCallList(
  { items, unknown, complete }: CallNeeds,
  now: Date = new Date()
): CallListView {
  const count = items.length + unknown;
  const bits: string[] = [];
  if (count > 0) {
    bits.push(`${needsYouLine(count)}. Start at the top.`);
  } else if (complete) {
    bits.push('Nobody needs you right now.');
  }
  if (unknown > 0) {
    bits.push(
      `${unknown} of them ${unknown === 1 ? 'is' : 'are'} from a number we do not know: see Home.`
    );
  }
  if (!complete) {
    bits.push('Some of the list did not load, so someone may be missing.');
  }
  return {
    kind: 'call_list',
    items: items.slice(0, MAX_CALLS).map((n) => ({
      dealId: n.dealId,
      name: n.name,
      stageName: n.stageName,
      why: whyNow(n, now),
      tone: toneOf(n, now),
    })),
    more: Math.max(0, items.length - MAX_CALLS),
    summary: bits.join(' '),
  };
}

// ---------------------------------------------------------------- words

/**
 * The common ways to ask, answered with no model at all (instant, free,
 * and still works when the AI is down). Anything else goes to the model,
 * which fills the same spec from the same menu.
 */
export function specForQuestion(question: string): ViewSpec | null {
  const q = question.toLowerCase();
  if (
    /\b(who|what)\b.*\b(call|ring|phone|chase)\b|\bcall list\b|\bcalls? (for )?today\b/.test(
      q
    )
  ) {
    return { type: 'call_list' };
  }
  if (
    /\b(drop(ping)?[ -]?off|drop(ping)? out|funnel|conversion|where\b.*\b(lose|losing|lost|stop))/.test(
      q
    )
  ) {
    return { type: 'funnel', days: 90 };
  }
  if (/\bwhy\b.*\b(lose|losing|lost)\b|\blost reasons?\b/.test(q)) {
    return {
      type: 'chart',
      measure: 'lost',
      groupBy: 'lost_reason',
      splitBySource: false,
      chart: 'table',
      days: 90,
    };
  }
  if (/\bcalls?\b.*\b(this|per|by|each|last)\b.*\b(week|month)\b/.test(q)) {
    const month = /\bmonth\b/.test(q);
    return {
      type: 'chart',
      measure: 'calls',
      groupBy: 'day',
      splitBySource: false,
      chart: 'bar',
      days: month ? 30 : 7,
    };
  }
  if (
    /\b(leads?|enquir(y|ies)|new sellers?)\b.*\b(by week|per week|weekly|each week|a week|this week|trend|doing|coming in)\b|\bhow (many|are)\b.*\b(leads?|enquir(y|ies)|new sellers)\b/.test(
      q
    )
  ) {
    return {
      type: 'chart',
      measure: 'new_leads',
      groupBy: /\bmonth/.test(q) ? 'month' : 'week',
      splitBySource: true,
      chart: 'bar',
      days: /\bmonth/.test(q) ? 182 : 56,
    };
  }
  return null;
}

/** The model's flat choice, made into a safe spec (or null for no picture). */
export function specFromModel(raw: {
  type: ViewType | null;
  measure: Measure | null;
  groupBy: GroupBy | null;
  splitBySource: boolean | null;
  chart: ChartType | null;
  days: number | null;
}): ViewSpec | null {
  if (raw.type === 'call_list') {
    return { type: 'call_list' };
  }
  if (raw.type === 'funnel') {
    return { type: 'funnel', days: clampDays(raw.days ?? 90, 'month') };
  }
  if (raw.type !== 'chart' || !raw.measure) {
    return null;
  }
  const groupBy: GroupBy =
    raw.groupBy ?? (raw.measure === 'open_cards' ? 'stage' : 'week');
  return {
    type: 'chart',
    measure: raw.measure,
    groupBy,
    splitBySource: Boolean(raw.splitBySource),
    chart: raw.chart ?? 'bar',
    days: clampDays(raw.days ?? 56, groupBy),
  };
}

/** The one entry point: a spec plus the rows read for it, to a picture. */
export function runView(
  spec: ViewSpec,
  data: { deals: StatDeal[]; activities: StatActivity[]; needs: CallNeeds },
  now: Date = new Date()
): AskView {
  if (spec.type === 'call_list') {
    return buildCallList(data.needs, now);
  }
  if (spec.type === 'funnel') {
    const from = now.getTime() - spec.days * DAY;
    return buildDropoff(
      {
        deals: data.deals.filter((d) => d.createdAt.getTime() >= from),
        moves: data.activities.filter((a) => a.action === 'status_change'),
        notNowReason: 'Not now',
      },
      spec.days
    );
  }
  return runChart(spec, data.deals, data.activities, now);
}
