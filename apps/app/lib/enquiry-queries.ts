import 'server-only';

import { leadChannelLabel } from '@repo/analytics/lead-source';
import { type Prisma, database } from '@repo/database';
import { ADDRESS_NOT_GIVEN } from '@repo/database/pipeline';
import { NOT_NOW, stageLabel } from './pipeline-stages';
import { formName } from './seller-facts';
import { readablePhone } from './seller-people';
import { ukAt, ukDay, ukPast } from './uk-time';
import { calmAddress } from './words';

/** The Enquiry log's reads: every form, as it was sent. */

export type EnquiryRow = {
  id: string;
  name: string;
  /** "14 Elm Road, CR0 2AB". */
  place: string;
  /** "Google Ads", or the form when nobody knows what brought them. */
  from: string;
  /** Where their card is now: "Talking". Null without a card. */
  stage: string | null;
  when: string;
  /** Everything the search looks through. */
  words: string;
};

/** More than anybody reads. Find (Ctrl K) looks through every seller. */
export const MOST_ENQUIRIES = 500;

const SELECT = {
  id: true,
  createdAt: true,
  source: true,
  contactName: true,
  contactEmail: true,
  contactPhone: true,
  firmName: true,
  address: true,
  postcode: true,
  visitSource: { select: { channel: true } },
  dealLink: {
    select: {
      deal: {
        select: { status: true, plan: { select: { lostReason: true } } },
      },
    },
  },
} satisfies Prisma.QuoteRequestSelect;

type Row = Prisma.QuoteRequestGetPayload<{ select: typeof SELECT }>;

const stageOf = (row: Row): string | null => {
  const deal = row.dealLink?.deal;
  if (!deal) {
    return null;
  }
  return deal.plan?.lostReason === NOT_NOW ? NOT_NOW : stageLabel(deal.status);
};

/** "14 Elm Road, CR0 2AB". What is not known yet is left out. */
export const enquiryPlace = (home: {
  address: string;
  postcode: string;
}): string =>
  [
    home.address === ADDRESS_NOT_GIVEN ? null : calmAddress(home.address),
    home.postcode,
  ]
    .filter(Boolean)
    .join(', ') || ADDRESS_NOT_GIVEN;

function toRow(row: Row, now: Date): EnquiryRow {
  const name = [row.contactName, row.firmName].filter(Boolean).join(', ');
  const place = enquiryPlace(row);
  const from =
    leadChannelLabel(row.visitSource?.channel) ?? formName(row.source);
  const stage = stageOf(row);
  return {
    id: row.id,
    name,
    place,
    from,
    stage,
    when: ukPast(row.createdAt, now),
    words: [
      name,
      place,
      from,
      stage,
      row.contactEmail,
      row.contactPhone,
      row.contactPhone && readablePhone(row.contactPhone),
    ]
      .filter(Boolean)
      .join(' '),
  };
}

export async function loadEnquiries(now: Date) {
  const today = ukAt(now, 0, 0);
  const monthStart = ukAt(now, 1 - Number(ukDay(now).slice(-2)), 0);
  const since = (from: Date) =>
    database.quoteRequest.count({ where: { createdAt: { gte: from } } });
  const [rows, all, thisMonth, sinceMidnight] = await Promise.all([
    database.quoteRequest.findMany({
      select: SELECT,
      orderBy: { createdAt: 'desc' },
      take: MOST_ENQUIRIES,
    }),
    database.quoteRequest.count(),
    since(monthStart),
    since(today),
  ]);
  return {
    rows: rows.map((row) => toRow(row, now)),
    all,
    thisMonth,
    today: sinceMidnight,
  };
}
