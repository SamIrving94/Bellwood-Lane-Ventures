import {
  LEAD_CHANNEL_LABELS,
  type LeadChannel,
  isLeadChannel,
} from '@repo/analytics/lead-source';
import type { DealStatus, QuoteStatus } from '@repo/database/generated/client';
import { stageForQuote } from '@repo/database/pipeline';
import { cardSourceLabel } from './pipeline-stages';

/**
 * The Marketing report: every enquiry, the advert that produced it, and
 * where it stands in the pipeline now. Built for the person running the
 * Google and Meta ads (founder, 13 Dec 2026), who can open this page and
 * nothing else (./dashboard-role.ts).
 *
 * Pure: shaping, counting and the CSV, so it is tested without a database.
 * The read is in ./marketing-report-queries.ts.
 *
 * WHAT IT CARRIES, AND WHAT IT NEVER DOES
 * The founder cleared contact details: name, phone, email, address. Nothing
 * else about the seller or the deal was cleared, so the query selects
 * neither and this file has no field for: the offer or valuation, the
 * asking price, the seller's notes or chat, the deal's emails. Adding one
 * of those is a founder decision, not a column.
 */

/** Windows the page offers, in days. */
export const REPORT_WINDOWS = [7, 30, 90, 365] as const;
export type ReportWindow = (typeof REPORT_WINDOWS)[number];
export const DEFAULT_REPORT_WINDOW: ReportWindow = 30;

export const parseReportWindow = (raw: unknown): ReportWindow => {
  const n = Number(raw);
  return (REPORT_WINDOWS as readonly number[]).includes(n)
    ? (n as ReportWindow)
    : DEFAULT_REPORT_WINDOW;
};

/** A channel filter from the URL, or null. Unknown words filter nothing. */
export const parseReportChannel = (raw: unknown): LeadChannel | null =>
  isLeadChannel(raw) ? raw : null;

/**
 * Where an enquiry stands now. One bucket each, so a row of the summary
 * adds up to its enquiry count.
 */
export const REPORT_STAGES = [
  { key: 'new', label: 'New', hint: 'Not spoken yet' },
  { key: 'talking', label: 'Talking', hint: 'In touch' },
  { key: 'viewing', label: 'Viewing', hint: 'Booked or done' },
  { key: 'offer', label: 'Offer sent', hint: 'Waiting on them' },
  { key: 'agreed', label: 'Agreed', hint: 'Sale agreed or done' },
  { key: 'lost', label: 'Lost', hint: 'A real seller, no deal' },
  { key: 'junk', label: 'Spam / duplicate', hint: 'Not a real enquiry' },
] as const;

export type ReportStage = (typeof REPORT_STAGES)[number]['key'];

const STAGE_LABEL = Object.fromEntries(
  REPORT_STAGES.map((s) => [s.key, s.label])
) as Record<ReportStage, string>;

export const reportStageLabel = (stage: ReportStage): string =>
  STAGE_LABEL[stage];

/** Lost reasons that mean it was never a real enquiry (LOST_REASONS). */
const JUNK_REASONS = new Set(['Spam or test', 'Duplicate']);

const STAGE_OF_STATUS: Record<DealStatus, ReportStage> = {
  new_lead: 'new',
  contacted: 'talking',
  valuation: 'viewing',
  offer_made: 'offer',
  under_offer: 'agreed',
  exchanged: 'agreed',
  completed: 'agreed',
  rejected: 'lost',
  withdrawn: 'lost',
};

/**
 * The enquiry's pipeline card decides. An enquiry with no card yet (older
 * than the one-pipeline change and not swept up) falls back to where its
 * card WOULD start, the same rule the card itself uses (`stageForQuote`).
 */
export const reportStage = (input: {
  dealStatus: DealStatus | null;
  lostReason: string | null;
  quoteStatus: QuoteStatus;
}): ReportStage => {
  const status = input.dealStatus ?? stageForQuote(input.quoteStatus);
  const stage = STAGE_OF_STATUS[status];
  if (
    stage === 'lost' &&
    input.lostReason &&
    JUNK_REASONS.has(input.lostReason)
  ) {
    return 'junk';
  }
  return stage;
};

/** What the query returns for one enquiry. Mirrors its `select` exactly. */
export type ReportEnquiry = {
  id: string;
  createdAt: Date;
  source: string;
  role: string;
  firmName: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  address: string;
  postcode: string;
  sellerSituation: string | null;
  status: QuoteStatus;
  visitSource: {
    channel: string;
    utmSource: string | null;
    utmMedium: string | null;
    utmCampaign: string | null;
    utmContent: string | null;
    utmTerm: string | null;
    adCampaignId: string | null;
    landingPath: string | null;
    referrerHost: string | null;
  } | null;
  dealLink: {
    deal: {
      status: DealStatus;
      plan: { lostReason: string | null } | null;
    };
  } | null;
};

export type ReportRow = {
  id: string;
  createdAt: Date;
  name: string;
  /** "Agent · Firm name" when the enquiry is not from the owner. */
  who: string | null;
  email: string;
  phone: string | null;
  address: string;
  postcode: string;
  /** The form's own key: "chain_break". */
  situation: string | null;
  /** Which form it came through: Website, Facebook form, Agent ... */
  form: string;
  /** What brought them. Null when no source was saved for this enquiry. */
  channel: LeadChannel | null;
  channelLabel: string;
  campaign: string | null;
  advert: string | null;
  keyword: string | null;
  landingPath: string | null;
  referrerHost: string | null;
  stage: ReportStage;
  lostReason: string | null;
};

export const NO_SOURCE_LABEL = 'Not recorded';

const words = (value: string) => value.replace(/_/g, ' ').trim();

export const toReportRow = (q: ReportEnquiry): ReportRow => {
  const source = q.visitSource;
  // A channel this code no longer knows is not shown under a made-up name.
  const channel =
    source && isLeadChannel(source.channel) ? source.channel : null;
  const lostReason = q.dealLink?.deal.plan?.lostReason ?? null;
  const stage = reportStage({
    dealStatus: q.dealLink?.deal.status ?? null,
    lostReason,
    quoteStatus: q.status,
  });
  const isLost = stage === 'lost' || stage === 'junk';

  return {
    id: q.id,
    createdAt: q.createdAt,
    name: q.contactName,
    who:
      q.role === 'seller'
        ? null
        : [words(q.role), q.firmName].filter(Boolean).join(' · '),
    email: q.contactEmail,
    phone: q.contactPhone,
    address: q.address,
    postcode: q.postcode,
    situation: q.sellerSituation,
    form: cardSourceLabel({ dealSource: 'intake_form', formSource: q.source }),
    channel,
    channelLabel: channel ? LEAD_CHANNEL_LABELS[channel] : NO_SOURCE_LABEL,
    // Google's campaign number arrives on its own; a NAME needs UTM tags.
    campaign:
      source?.utmCampaign ??
      (source?.adCampaignId ? `Campaign ${source.adCampaignId}` : null),
    advert: source?.utmContent ?? null,
    keyword: source?.utmTerm ?? null,
    landingPath: source?.landingPath ?? null,
    referrerHost: source?.referrerHost ?? null,
    stage,
    lostReason: isLost ? lostReason : null,
  };
};

type StageCounts = Record<ReportStage, number>;

export type SummaryLine = {
  key: string;
  channel: LeadChannel | null;
  label: string;
  /** Second line for an advert row: which platform it ran on. */
  sub: string | null;
  enquiries: number;
  stages: StageCounts;
};

export type ReportSummary = {
  total: SummaryLine;
  channels: SummaryLine[];
  /** Campaign and advert, only for enquiries that name one. */
  adverts: SummaryLine[];
};

/** "7 new, 3 talking, 1 agreed": the same columns, where they do not fit. */
export const stagesInWords = (stages: StageCounts): string =>
  REPORT_STAGES.filter((s) => stages[s.key] > 0)
    .map((s) => `${stages[s.key]} ${s.label.toLowerCase()}`)
    .join(', ');

const emptyStages = (): StageCounts => ({
  new: 0,
  talking: 0,
  viewing: 0,
  offer: 0,
  agreed: 0,
  lost: 0,
  junk: 0,
});

const line = (
  key: string,
  channel: LeadChannel | null,
  label: string,
  sub: string | null
): SummaryLine => ({
  key,
  channel,
  label,
  sub,
  enquiries: 0,
  stages: emptyStages(),
});

const count = (l: SummaryLine, stage: ReportStage) => {
  l.enquiries += 1;
  l.stages[stage] += 1;
};

const byEnquiries = (a: SummaryLine, b: SummaryLine) =>
  b.enquiries - a.enquiries || a.label.localeCompare(b.label);

export const summariseReport = (rows: ReportRow[]): ReportSummary => {
  const total = line('total', null, 'All enquiries', null);
  const channels = new Map<string, SummaryLine>();
  const adverts = new Map<string, SummaryLine>();

  for (const row of rows) {
    count(total, row.stage);

    const channelKey = row.channel ?? 'none';
    let c = channels.get(channelKey);
    if (!c) {
      c = line(channelKey, row.channel, row.channelLabel, null);
      channels.set(channelKey, c);
    }
    count(c, row.stage);

    if (!row.campaign) {
      continue;
    }
    const advertKey = JSON.stringify([channelKey, row.campaign, row.advert]);
    let a = adverts.get(advertKey);
    if (!a) {
      a = line(
        advertKey,
        row.channel,
        row.advert ? `${row.campaign} · ${row.advert}` : row.campaign,
        row.channelLabel
      );
      adverts.set(advertKey, a);
    }
    count(a, row.stage);
  }

  return {
    total,
    channels: [...channels.values()].sort(byEnquiries),
    adverts: [...adverts.values()].sort(byEnquiries),
  };
};

/** Rows for one channel. `null` keeps every row. */
export const filterByChannel = (
  rows: ReportRow[],
  channel: LeadChannel | null
): ReportRow[] => (channel ? rows.filter((r) => r.channel === channel) : rows);

// ── CSV ─────────────────────────────────────────────────────────────────────

const LONDON = 'Europe/London';

/** "13 Dec 2026, 09:41" in UK time, whatever the server's clock zone. */
export const formatReportDate = (d: Date): string =>
  d.toLocaleString('en-GB', {
    timeZone: LONDON,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const FORMULA_START = /^[=+\-@\t\r]/;
/** A phone number or a plain number: nothing a spreadsheet can run. */
const PLAIN_NUMBER = /^[+-]?[\d\s().-]+$/;
const NEEDS_QUOTES = /[",\n\r]/;

/**
 * One CSV field. Names, addresses and campaign tags are typed by strangers
 * and this file is opened in Excel or Sheets, which run a cell that starts
 * with = + - or @ as a formula. Those get a leading apostrophe so they stay
 * text. A phone number that starts with + is left alone.
 */
export const csvCell = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  let s = String(value);
  if (FORMULA_START.test(s) && !PLAIN_NUMBER.test(s)) {
    s = `'${s}`;
  }
  return NEEDS_QUOTES.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const CSV_HEADER = [
  'Date (UK)',
  'Name',
  'Role',
  'Email',
  'Phone',
  'Address',
  'Postcode',
  'Situation',
  'Form',
  'Source',
  'Campaign',
  'Advert',
  'Keyword',
  'Landing page',
  'Referrer',
  'Stage now',
  'Lost reason',
] as const;

export const toCsv = (rows: ReportRow[]): string => {
  const lines = [CSV_HEADER.join(',')];
  for (const r of rows) {
    lines.push(
      [
        formatReportDate(r.createdAt),
        r.name,
        r.who ?? 'seller',
        r.email,
        r.phone,
        r.address,
        r.postcode,
        r.situation && words(r.situation),
        r.form,
        r.channelLabel,
        r.campaign,
        r.advert,
        r.keyword,
        r.landingPath,
        r.referrerHost,
        reportStageLabel(r.stage),
        r.lostReason,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  // CRLF line ends and a BOM: what Excel expects, so £ and accents survive.
  return `﻿${lines.join('\r\n')}\r\n`;
};
