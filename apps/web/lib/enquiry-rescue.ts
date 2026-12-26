import 'server-only';

import { SITUATIONS } from '@/lib/situations';
import {
  leadChannelLabel,
  leadSourceColumns,
  sanitizeLeadSource,
} from '@repo/analytics/lead-source';
import { firstName } from '@repo/database/person-name';
import { emailFounders } from '@repo/email/founders';

/**
 * The backup for an enquiry the database would not take.
 *
 * On 24 Dec 2026 the database refused every query. A seller filled in the
 * form, pressed send four times, saw "That didn't go through" and left. Their
 * name and number reached our server each time, and we kept none of it.
 *
 * So when a save fails, the whole enquiry goes to the founders by email.
 * Other alerts are a first name and a link. This one carries the seller's
 * contact details, because there is no card to link to: the email may be the
 * only copy.
 */

export type EnquiryToRescue = {
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  situation: string;
  address?: string;
  postcode?: string;
  propertyType?: string;
  bedrooms?: number;
  condition?: number;
  urgencyDays?: number;
  askingPricePence?: number;
  role?: string;
  firmName?: string;
  referralCode?: string;
  triggerLabel?: string;
  notes?: string;
  answers?: { q: string; a: string }[];
  leadSource?: unknown;
};

/** A save that takes longer than this counts as not saved. */
export const SAVE_LIMIT_MS = 8000;

/**
 * `started`: name, phone and email, from the form's first screen. They may
 * still finish. `finished`: the whole form.
 */
export type RescueStage = 'started' | 'finished';

const LINE_BREAKS = /\s+/g;
/** One line, and not a page of it: this is what a stranger typed. */
const line = (value: string, max = 200) =>
  value.replace(LINE_BREAKS, ' ').trim().slice(0, max);

/** 'semi_detached' → 'Semi detached'. */
const words = (value: string) => {
  const spaced = line(value).replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

const unspaced = (value: string) =>
  value.replace(LINE_BREAKS, '').toUpperCase();

/** 'AB12 3CD' → 'AB12': enough to place it, in a subject line. */
const outward = (postcode: string) => unspaced(postcode).slice(0, -3);

/** The homepage form asks for both in one box, so the postcode comes twice. */
const fullAddress = (address: string, postcode = '') =>
  line(
    unspaced(address).includes(unspaced(postcode))
      ? address
      : `${address}, ${postcode}`
  );

/** What they picked, in the words on the form. Null when not asked yet. */
function reason(enquiry: EnquiryToRescue, stage: RescueStage): string | null {
  if (enquiry.triggerLabel) {
    return line(enquiry.triggerLabel);
  }
  if (stage === 'started' && enquiry.situation === 'other') {
    return null;
  }
  return (
    SITUATIONS.find((s) => s.value === enquiry.situation)?.label ??
    words(enquiry.situation)
  );
}

function cameFrom(raw: unknown): string | null {
  const source = sanitizeLeadSource(raw);
  if (!source) {
    return null;
  }
  const { channel, utmCampaign, landingPath } = leadSourceColumns(source);
  return [
    leadChannelLabel(channel),
    utmCampaign ? `campaign ${utmCampaign}` : null,
    landingPath ? `first page ${landingPath}` : null,
  ]
    .filter(Boolean)
    .join(', ');
}

export function rescueEmail(
  enquiry: EnquiryToRescue,
  stage: RescueStage
): { subject: string; text: string } {
  const name = line(enquiry.contactName, 80);
  const first = firstName(name) ?? 'A seller';
  const where = enquiry.postcode ? ` in ${outward(enquiry.postcode)}` : '';
  const isAgent = enquiry.role === 'agent';
  const home = [
    enquiry.propertyType ? words(enquiry.propertyType) : null,
    enquiry.bedrooms ? `${enquiry.bedrooms} bed` : null,
    enquiry.condition ? `condition ${enquiry.condition} out of 10` : null,
  ]
    .filter(Boolean)
    .join(', ');

  const facts: [string, string | null | undefined][] = [
    ['Name', name],
    [
      'Phone',
      enquiry.contactPhone ? line(enquiry.contactPhone, 40) : 'none given',
    ],
    ['Email', line(enquiry.contactEmail)],
    ['Firm', enquiry.firmName ? line(enquiry.firmName) : null],
    [
      'Address',
      enquiry.address ? fullAddress(enquiry.address, enquiry.postcode) : null,
    ],
    ['Home', home],
    ['Situation', reason(enquiry, stage)],
    [
      'Wants to move within',
      enquiry.urgencyDays ? `${enquiry.urgencyDays} days` : null,
    ],
    [
      'Asking price',
      enquiry.askingPricePence
        ? `£${Math.round(enquiry.askingPricePence / 100).toLocaleString('en-GB')}`
        : null,
    ],
    ...(enquiry.answers ?? []).map(({ q, a }): [string, string] => [
      line(q),
      line(a),
    ]),
    ['Their note', enquiry.notes ? line(enquiry.notes, 2000) : null],
    [
      'Referral code',
      enquiry.referralCode ? line(enquiry.referralCode, 40) : null,
    ],
    ['Came from', cameFrom(enquiry.leadSource)],
  ];

  const who = isAgent ? `${first}, an estate agent,` : first;
  const intro =
    stage === 'started'
      ? `${who} has just started the website form. The app could not save it, so this email may be the only copy.`
      : `${who} has just sent the website form. The app could not save it, so this email may be the only copy.`;
  const next =
    stage === 'started'
      ? [
          'They may still be filling in the rest. If they finish, a second email follows with all of it.',
        ]
      : [
          'They saw our thank-you page, so they expect to hear from you. They did not get our usual email or text.',
          'Please contact them yourself. Once the app is back, you can fill in the website form for them: that puts them in the pipeline, and sends them the usual email and text.',
        ];

  return {
    subject:
      stage === 'started'
        ? `Website form started, not saved: ${line(first, 40)}`
        : `Website enquiry, not saved: ${line(first, 40)}${where}`,
    text: [
      intro,
      '',
      ...facts
        .filter(([, value]) => value)
        .map(([label, value]) => `${label}: ${value}`),
      '',
      ...next,
    ].join('\n'),
  };
}

/**
 * With no database the rate limiter has nothing to count in, and lets
 * everyone through. This stops a bot burying two inboxes and using up the
 * day's emails (Resend's free plan: 100). A count per server, so a brake and
 * not a wall.
 */
const MAX_AN_HOUR = 20;
const HOUR_MS = 60 * 60 * 1000;
let sentAt: number[] = [];

function underTheLimit(now: number): boolean {
  sentAt = sentAt.filter((at) => now - at < HOUR_MS);
  if (sentAt.length >= MAX_AN_HOUR) {
    return false;
  }
  sentAt.push(now);
  return true;
}

/**
 * Email the enquiry to the founders. True only when the email was accepted,
 * so the caller may tell the seller we have it. Never throws.
 *
 * Await it before replying: the reply may be the last thing this server does.
 */
export async function rescueEnquiry(
  enquiry: EnquiryToRescue,
  stage: RescueStage
): Promise<boolean> {
  try {
    if (!underTheLimit(Date.now())) {
      console.error('[enquiry-rescue] too many this hour, not emailed');
      return false;
    }
    const rescued = await emailFounders(rescueEmail(enquiry, stage));
    if (!rescued) {
      console.error('[enquiry-rescue] LOST: not saved, and not emailed');
    }
    return rescued;
  } catch (err) {
    console.error('[enquiry-rescue] LOST: not saved, and not emailed', err);
    return false;
  }
}
