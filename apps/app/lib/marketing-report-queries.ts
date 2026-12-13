import 'server-only';

import { database } from '@repo/database';
import {
  type ReportEnquiry,
  type ReportRow,
  type ReportWindow,
  toReportRow,
} from './marketing-report';

/**
 * The Marketing report's one read. Kept apart from ./marketing-report so
 * that file stays pure.
 *
 * The `select` below IS the privacy rule for this page. It names every
 * field a marketer can see. Never swap it for `include` or add `notes`,
 * `chatTranscript`, `offer` or `askingPricePence` without a founder
 * decision: the founder cleared contact details, not deal details.
 */

/** More than a freelancer reads on a page; the CSV carries the same rows. */
export const REPORT_MAX_ROWS = 2000;

const BASE_SELECT = {
  id: true,
  createdAt: true,
  source: true,
  role: true,
  firmName: true,
  contactName: true,
  contactEmail: true,
  contactPhone: true,
  address: true,
  postcode: true,
  sellerSituation: true,
  status: true,
} as const;

const FULL_SELECT = {
  ...BASE_SELECT,
  visitSource: {
    select: {
      channel: true,
      utmSource: true,
      utmMedium: true,
      utmCampaign: true,
      utmContent: true,
      utmTerm: true,
      adCampaignId: true,
      landingPath: true,
      referrerHost: true,
    },
  },
  dealLink: {
    select: {
      deal: {
        select: {
          status: true,
          plan: { select: { lostReason: true } },
        },
      },
    },
  },
} as const;

export type ReportData = {
  rows: ReportRow[];
  /** True when the window holds more enquiries than REPORT_MAX_ROWS. */
  truncated: boolean;
  /**
   * False when the source or pipeline tables could not be read (they arrive
   * with a manual `pnpm migrate`). The rows are still shown, without a
   * source or a stage, and the page says so rather than showing blanks as
   * if they were facts.
   */
  complete: boolean;
};

export const loadReport = async (days: ReportWindow): Promise<ReportData> => {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const query = {
    where: { createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' },
    take: REPORT_MAX_ROWS + 1,
  } as const;

  let enquiries: ReportEnquiry[];
  let complete = true;
  try {
    enquiries = await database.quoteRequest.findMany({
      ...query,
      select: FULL_SELECT,
    });
  } catch (err) {
    console.warn(
      '[marketing-report] source or pipeline tables unavailable',
      err
    );
    complete = false;
    const plain = await database.quoteRequest.findMany({
      ...query,
      select: BASE_SELECT,
    });
    enquiries = plain.map((q) => ({ ...q, visitSource: null, dealLink: null }));
  }

  const truncated = enquiries.length > REPORT_MAX_ROWS;
  return {
    rows: enquiries.slice(0, REPORT_MAX_ROWS).map(toReportRow),
    truncated,
    complete,
  };
};
