import { getBookingLink } from '@repo/calendly';
import {
  type CallStatus,
  bookingPageOf,
  getBookingHours,
  liveCall,
  readCall,
} from '@repo/calendly/calls';
import { getBookingSettings } from '@repo/calendly/settings';
import { webUrl } from '@repo/calendly/web-url';
import { database } from '@repo/database';
import type { Prisma } from '@repo/database/generated/client';
import { ADDRESS_NOT_GIVEN } from '@repo/database/pipeline';
import { splitNotes } from './card-notes';
import { formAnswers, homeWords } from './form-answers';
import { pounds } from './money';
import type { Need, NeedCard } from './needs-you';
import { NEED_CARD, toNeedCard } from './needs-you-queries';
import { isOfferSent } from './offer-label';
import { waitingLetter } from './offer-letter';
import { loadCardSummaries } from './pipeline-queries';
import { chaseTries } from './pipeline-stages';
import { type Agent, loadPeople } from './seller-cards';
import { REASONS, formName } from './seller-facts';
import { type SellerForm, sellerForm } from './seller-form';
import type { SellerPerson } from './seller-people';
import { ukPast, ukWhen } from './uk-time';

/**
 * Who a seller is and what comes next: the top of their Details page. Light
 * on purpose, so it shows at once; the money, the legal work and the rest
 * are read by the rows under it.
 */

export type About = {
  /** The model's one line. For us only, never for a seller. */
  summary: string | null;
  agent: Agent | null;
  address: string | null;
  postcode: string | null;
  /** "3 bed terraced". */
  home: string | null;
  condition: string | null;
  why: string | null;
  /** Why, in their own words, from their texts. */
  whyInTheirWords: string | null;
  howSoon: string | null;
  hoping: string | null;
  callTime: string | null;
  /** "Tue 5 Jan, 10am". */
  bookedCall: string | null;
  /** Theirs alone: a booking on it lands on this card. */
  bookingLink: string | null;
  /** What we wrote ourselves. */
  notes: string | null;
  enquiries: { id: string; title: string; when: string }[];
  scoutLeadId: string | null;
  /** "One to keep": a prime home or a whole block. */
  special: string | null;
  texts: { on: boolean; line: string; canSwitch: boolean } | null;
  /** The boxes of the edit form, as they are now. */
  form: SellerForm;
};

export type SellerDetailsPage = {
  card: NeedCard;
  person: SellerPerson;
  lostReason: string | null;
  /** Tries so far, while the seller is New. */
  tries: number;
  /** The enquiry with an offer letter that is written and not sent. */
  letterFor: string | null;
  /** A call they picked a time for in the app, still to come. */
  picked: PickedCall | null;
  about: About;
};

export type PickedCall = { at: string; when: string; status: CallStatus };

/** Our own booking page when hours are set, else the outside one. */
async function bookingLinkOf(dealId: string): Promise<string | null> {
  if ((await getBookingHours(database)).on) {
    return await bookingPageOf(database, { dealId }, webUrl());
  }
  return getBookingLink(dealId, (await getBookingSettings())?.url);
}

const DETAILS = {
  ...NEED_CARD,
  propertyType: true,
  bedrooms: true,
  sellerType: true,
  askingPricePence: true,
  notes: true,
  track: true,
  convertedFromLeadId: true,
  calendlyEventAt: true,
  enquiryLinks: {
    orderBy: { createdAt: 'desc' },
    select: {
      quoteRequest: {
        select: {
          id: true,
          createdAt: true,
          source: true,
          sellerSituation: true,
          propertyType: true,
          bedrooms: true,
          condition: true,
          urgencyDays: true,
          askingPricePence: true,
          notes: true,
        },
      },
    },
  },
} satisfies Prisma.DealSelect;

const SPECIAL: Record<string, string> = {
  prime: 'Prime home. One we might keep.',
  block: 'A whole block. One we might keep.',
};

const TEXTS: Record<string, string> = {
  assistant: 'Kept answers by itself',
  person: 'You answer them',
  done: 'Kept asked what it needed. You answer now',
  opted_out: 'They said STOP. No more texts',
};

const CAN_SWITCH = new Set(['assistant', 'person']);

async function loadTexts(dealId: string) {
  const thread = await database.smsThread
    .findFirst({
      where: { dealId },
      orderBy: { updatedAt: 'desc' },
      select: { mode: true, facts: true },
    })
    .catch(() => null);
  return {
    mode: thread?.mode ?? null,
    facts: (thread?.facts ?? {}) as Record<string, string | null | undefined>,
  };
}

const loadTries = async (card: NeedCard): Promise<number> => {
  if (card.status !== 'new_lead') {
    return 0;
  }
  const rows = await database.dealActivity
    .findMany({
      where: {
        dealId: card.id,
        action: 'contact',
        createdAt: { gte: card.stageEnteredAt },
      },
      select: { action: true, detail: true, createdAt: true },
    })
    .catch(() => []);
  return chaseTries(rows, card.stageEnteredAt);
};

/** What a form said, by its label. The newest form that says it wins. */
const answered = (
  forms: ReturnType<typeof formAnswers>[],
  label: string
): string | null =>
  forms.flatMap((f) => f.answers).find((a) => a.label === label)?.value ?? null;

export async function loadSellerDetails(
  dealId: string,
  /** Why they need a person now, if they do. */
  need: Need | null,
  now: Date
): Promise<SellerDetailsPage | null> {
  const deal = await database.deal.findUnique({
    where: { id: dealId },
    select: DETAILS,
  });
  if (!deal) {
    return null;
  }
  const card = toNeedCard(deal);
  const requests = deal.enquiryLinks.map((l) => l.quoteRequest);
  // The app writes letters for agents only.
  const fromAgents = requests.filter((q) => q.source === 'agent_quick_form');
  const [
    { people, agents },
    summaries,
    texts,
    bookingLink,
    tries,
    letter,
    stored,
  ] = await Promise.all([
    loadPeople([card], () => need, now),
    loadCardSummaries([dealId]),
    loadTexts(dealId),
    bookingLinkOf(dealId).catch(() => null),
    loadTries(card),
    isOfferSent(card.status)
      ? null
      : waitingLetter(fromAgents.map((q) => q.id)).catch(() => null),
    readCall(database, dealId).catch(() => null),
  ]);
  const forms = requests.map(formAnswers);
  const notes = splitNotes(
    deal.notes,
    requests.map((q) => q.notes)
  );
  const call = deal.calendlyEventAt;
  const picked = call && call > now ? liveCall(stored, call) : null;
  return {
    card,
    person: people.get(dealId) as SellerPerson,
    lostReason: deal.plan?.lostReason ?? null,
    tries,
    letterFor: letter?.quoteId ?? null,
    picked: picked && {
      at: picked.record.at,
      when: ukWhen(new Date(picked.record.at), now),
      status: picked.record.status,
    },
    about: {
      summary: summaries.get(dealId) ?? null,
      agent: agents.get(dealId) ?? null,
      address: deal.address === ADDRESS_NOT_GIVEN ? null : deal.address,
      postcode: deal.postcode || null,
      home: homeWords(deal),
      condition: answered(forms, 'Condition'),
      why: REASONS[deal.sellerType] ?? null,
      whyInTheirWords: texts.facts.reason ?? null,
      howSoon: answered(forms, 'How soon'),
      hoping: deal.askingPricePence ? pounds(deal.askingPricePence) : null,
      callTime: texts.facts.callTime ?? null,
      bookedCall: call && call > now ? ukWhen(call, now) : null,
      bookingLink,
      notes: notes.ours || null,
      enquiries: requests.map((q) => ({
        id: q.id,
        title: formName(q.source),
        when: ukPast(q.createdAt, now),
      })),
      scoutLeadId: deal.convertedFromLeadId,
      special: SPECIAL[deal.track] ?? null,
      texts: texts.mode
        ? {
            on: texts.mode === 'assistant',
            line: TEXTS[texts.mode] ?? TEXTS.person,
            canSwitch: CAN_SWITCH.has(texts.mode),
          }
        : null,
      form: sellerForm(deal, notes.ours),
    },
  };
}
