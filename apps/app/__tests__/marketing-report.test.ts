import { describe, expect, it } from 'vitest';
import {
  CSV_HEADER,
  type ReportEnquiry,
  csvCell,
  filterByChannel,
  parseReportChannel,
  parseReportWindow,
  reportStage,
  summariseReport,
  toCsv,
  toReportRow,
} from '../lib/marketing-report';

const SOURCE: NonNullable<ReportEnquiry['visitSource']> = {
  channel: 'google_ads',
  utmSource: 'google',
  utmMedium: 'cpc',
  utmCampaign: 'probate-london',
  utmContent: 'ad-a',
  utmTerm: 'sell inherited house',
  adCampaignId: '123',
  landingPath: '/probate',
  referrerHost: null,
};

const enquiry = (over: Partial<ReportEnquiry> = {}): ReportEnquiry => ({
  id: 'q1',
  createdAt: new Date('2026-12-01T09:41:00.000Z'),
  source: 'public_web',
  role: 'seller',
  firmName: null,
  contactName: 'Jo Seller',
  contactEmail: 'jo@example.com',
  contactPhone: '+44 7700 900123',
  address: '1 High Street',
  postcode: 'SW16 1AA',
  sellerSituation: 'chain_break',
  status: 'draft',
  visitSource: SOURCE,
  dealLink: { deal: { status: 'contacted', plan: null } },
  ...over,
});

describe('marketing report: stage', () => {
  it('follows the pipeline card', () => {
    const at = (dealStatus: Parameters<typeof reportStage>[0]['dealStatus']) =>
      reportStage({ dealStatus, lostReason: null, quoteStatus: 'draft' });
    expect(at('new_lead')).toBe('new');
    expect(at('contacted')).toBe('talking');
    expect(at('valuation')).toBe('viewing');
    expect(at('offer_made')).toBe('offer');
    expect(at('under_offer')).toBe('agreed');
    expect(at('exchanged')).toBe('agreed');
    expect(at('completed')).toBe('agreed');
    expect(at('rejected')).toBe('lost');
    expect(at('withdrawn')).toBe('lost');
  });

  it('keeps spam and duplicates apart from real lost sellers', () => {
    const lost = (lostReason: string | null) =>
      reportStage({ dealStatus: 'rejected', lostReason, quoteStatus: 'draft' });
    expect(lost('Spam or test')).toBe('junk');
    expect(lost('Duplicate')).toBe('junk');
    expect(lost('Wants more money')).toBe('lost');
    expect(lost(null)).toBe('lost');
    // A reason left on a card that was reopened does not make it junk.
    expect(
      reportStage({
        dealStatus: 'contacted',
        lostReason: 'Spam or test',
        quoteStatus: 'draft',
      })
    ).toBe('talking');
  });

  it('with no card, starts where the card would', () => {
    const noCard = (quoteStatus: ReportEnquiry['status']) =>
      reportStage({ dealStatus: null, lostReason: null, quoteStatus });
    expect(noCard('draft')).toBe('new');
    expect(noCard('quoted')).toBe('new');
    expect(noCard('accepted')).toBe('talking');
    expect(noCard('declined')).toBe('lost');
  });
});

describe('marketing report: rows', () => {
  it('shapes an enquiry', () => {
    const row = toReportRow(enquiry());
    expect(row).toMatchObject({
      name: 'Jo Seller',
      who: null,
      email: 'jo@example.com',
      phone: '+44 7700 900123',
      address: '1 High Street',
      postcode: 'SW16 1AA',
      situation: 'chain break',
      form: 'Website',
      channel: 'google_ads',
      channelLabel: 'Google Ads',
      campaign: 'probate-london',
      advert: 'ad-a',
      keyword: 'sell inherited house',
      landingPath: '/probate',
      stage: 'talking',
      lostReason: null,
    });
  });

  it('carries only the fields the founder cleared', () => {
    // Offers, valuations, notes and chats have no field here. If one
    // appears, this fails and the change needs a founder decision.
    expect(Object.keys(toReportRow(enquiry())).sort()).toEqual(
      [
        'address',
        'advert',
        'campaign',
        'channel',
        'channelLabel',
        'createdAt',
        'email',
        'form',
        'id',
        'keyword',
        'landingPath',
        'lostReason',
        'name',
        'phone',
        'postcode',
        'referrerHost',
        'situation',
        'stage',
        'who',
      ].sort()
    );
  });

  it('says so when no source was saved, and never invents one', () => {
    const row = toReportRow(enquiry({ visitSource: null }));
    expect(row.channel).toBeNull();
    expect(row.channelLabel).toBe('Not recorded');
    expect(row.campaign).toBeNull();

    const unknown = toReportRow(
      enquiry({
        visitSource: { ...SOURCE, channel: 'carrier_pigeon' },
      })
    );
    expect(unknown.channel).toBeNull();
    expect(unknown.channelLabel).toBe('Not recorded');
  });

  it('falls back to the campaign number when Google sends no name', () => {
    const row = toReportRow(
      enquiry({
        visitSource: {
          ...SOURCE,
          utmCampaign: null,
          utmContent: null,
        },
      })
    );
    expect(row.campaign).toBe('Campaign 123');
    expect(row.advert).toBeNull();
  });

  it('names an agent and their firm, and the Facebook form', () => {
    const row = toReportRow(
      enquiry({
        role: 'agent',
        firmName: 'Smith & Co',
        source: 'meta_instant_form',
      })
    );
    expect(row.who).toBe('agent · Smith & Co');
    expect(row.form).toBe('Facebook form');
  });

  it('shows a lost reason only on a lost card', () => {
    const lost = toReportRow(
      enquiry({
        dealLink: {
          deal: { status: 'rejected', plan: { lostReason: 'No reply' } },
        },
      })
    );
    expect(lost.stage).toBe('lost');
    expect(lost.lostReason).toBe('No reply');

    const open = toReportRow(
      enquiry({
        dealLink: {
          deal: { status: 'contacted', plan: { lostReason: 'No reply' } },
        },
      })
    );
    expect(open.lostReason).toBeNull();
  });
});

describe('marketing report: summary', () => {
  const rows = [
    toReportRow(enquiry({ id: 'a' })),
    toReportRow(
      enquiry({
        id: 'b',
        dealLink: { deal: { status: 'offer_made', plan: null } },
      })
    ),
    toReportRow(
      enquiry({
        id: 'c',
        visitSource: {
          ...SOURCE,
          channel: 'meta_ads',
          utmCampaign: 'retarget',
          utmContent: null,
        },
        dealLink: {
          deal: { status: 'rejected', plan: { lostReason: 'Spam or test' } },
        },
      })
    ),
    toReportRow(enquiry({ id: 'd', visitSource: null, dealLink: null })),
  ];
  const summary = summariseReport(rows);

  it('every line adds up to its enquiry count', () => {
    for (const l of [summary.total, ...summary.channels, ...summary.adverts]) {
      const sum = Object.values(l.stages).reduce((a, b) => a + b, 0);
      expect(sum).toBe(l.enquiries);
    }
    expect(summary.total.enquiries).toBe(4);
  });

  it('counts by source, biggest first', () => {
    expect(
      summary.channels.map((c) => [c.label, c.enquiries, c.channel])
    ).toEqual([
      ['Google Ads', 2, 'google_ads'],
      ['Meta ads', 1, 'meta_ads'],
      ['Not recorded', 1, null],
    ]);
    expect(summary.channels[0]?.stages).toMatchObject({ talking: 1, offer: 1 });
    expect(summary.channels[1]?.stages.junk).toBe(1);
  });

  it('counts by campaign and advert, only where one is named', () => {
    expect(summary.adverts.map((a) => [a.label, a.sub, a.enquiries])).toEqual([
      ['probate-london · ad-a', 'Google Ads', 2],
      ['retarget', 'Meta ads', 1],
    ]);
  });

  it('filters the list to one source', () => {
    expect(filterByChannel(rows, 'google_ads').map((r) => r.id)).toEqual([
      'a',
      'b',
    ]);
    expect(filterByChannel(rows, null)).toHaveLength(4);
  });
});

describe('marketing report: what the address bar can ask for', () => {
  it('only offers the known windows', () => {
    expect(parseReportWindow('7')).toBe(7);
    expect(parseReportWindow('90')).toBe(90);
    expect(parseReportWindow(undefined)).toBe(30);
    expect(parseReportWindow('99999')).toBe(30);
    expect(parseReportWindow(['7', '90'])).toBe(30);
  });

  it('only filters by a channel it knows', () => {
    expect(parseReportChannel('google_ads')).toBe('google_ads');
    expect(parseReportChannel('anything')).toBeNull();
    expect(parseReportChannel(undefined)).toBeNull();
  });
});

describe('marketing report: spreadsheet', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('1 High Street, London')).toBe('"1 High Street, London"');
    expect(csvCell('The "Old" House')).toBe('"The ""Old"" House"');
    expect(csvCell('line one\nline two')).toBe('"line one\nline two"');
    expect(csvCell(null)).toBe('');
  });

  it('stops a typed-in formula running in Excel or Sheets', () => {
    expect(csvCell('=HYPERLINK("http://evil","x")')).toBe(
      '"\'=HYPERLINK(""http://evil"",""x"")"'
    );
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(csvCell('-2+3+cmd')).toBe("'-2+3+cmd");
  });

  it('leaves a phone number as it is', () => {
    expect(csvCell('+44 7700 900123')).toBe('+44 7700 900123');
    expect(csvCell('07700 900123')).toBe('07700 900123');
  });

  it('writes one line per enquiry under the header, in UK time', () => {
    const csv = toCsv([toReportRow(enquiry())]);
    const lines = csv.replace('﻿', '').trimEnd().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(CSV_HEADER.join(','));
    expect(lines[1]).toBe(
      '"1 Dec 2026, 09:41",Jo Seller,seller,jo@example.com,+44 7700 900123,1 High Street,SW16 1AA,chain break,Website,Google Ads,probate-london,ad-a,sell inherited house,/probate,,Talking,'
    );
  });
});
