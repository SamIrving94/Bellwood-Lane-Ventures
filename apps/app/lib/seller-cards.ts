import { database } from '@repo/database';
import { firstName } from '@repo/database/person-name';
import { outwardCode } from '@repo/push/message';
import { ukMobileE164 } from '@repo/sms';
import { loadBackOn } from './away';
import type { BackOn } from './days-off';
import { homeWords } from './form-answers';
import { previewLine } from './inbox-thread';
import {
  type UpdateEvent,
  latestUpdate,
  loadUpdates,
  theirLastWords,
  triedLine,
} from './latest-update';
import { getWhatsappTemplate } from './message-settings';
import {
  HOW_WAS_IT,
  type Need,
  type NeedCard,
  type UnknownNumber,
  type WroteBy,
  isClosed,
  isLate,
  nextWords,
  waitedTooLong,
} from './needs-you';
import { isOfferSent } from './offer-label';
import { loadCardSummaries } from './pipeline-queries';
import {
  CHASE_DONE_NOTE,
  OWN_STEPS,
  asSentence,
  howLate,
  isAnyTime,
  whatsappLink,
} from './pipeline-stages';
import { REASONS, formName } from './seller-facts';
import {
  type SellerCardData,
  type SellerJob,
  type SellerPerson,
  type UnknownCardData,
  cardName,
  readablePhone,
  wholePlace,
} from './seller-people';
import { longAgo, ukClock, ukDay, ukFutureDay, ukOn, ukPast } from './uk-time';
import { offerDueBy, viewedAt } from './viewing-step';

/**
 * What one seller's card says on Home, Catch up and in their thread: who,
 * where, when, and one line. Words only here; the buttons are in
 * components/seller.
 */

/** "Facebook form. Inherited home. 3 bed terraced." Null when we know none. */
export function factsLine(deal: {
  sellerType: string;
  bedrooms: number | null;
  propertyType: string;
  form: string | null;
}): string | null {
  const parts = [
    // Somebody we added by hand never sent one.
    deal.form && formName(deal.form),
    REASONS[deal.sellerType],
    homeWords(deal),
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join('. ')}.` : null;
}

/** An agent (or another sender) who enquired for someone else's home. */
export type Agent = {
  name: string;
  firm: string | null;
  phone: string | null;
  email: string | null;
};

export function toPerson(
  card: NeedCard,
  opts: {
    agent?: Agent | null;
    whatsappTemplate?: string | null;
    waiting?: boolean;
    /** When they said STOP to our texts. */
    stoppedAt?: Date | null;
    tries?: number | null;
    now: Date;
  }
): SellerPerson {
  const { agent, now, stoppedAt = null, tries = null } = opts;
  // An agent's own details are never written into the seller fields
  // (@repo/database/pipeline), so without this their card had nobody to ring.
  const use = !(card.sellerPhone || card.sellerEmail) && agent ? agent : null;
  const fullName = card.sellerName?.trim() || use?.name.trim() || null;
  const step =
    card.nextStepNote === CHASE_DONE_NOTE ? null : (card.nextStepAt ?? null);
  const laterDay = step && ukDay(step) > ukDay(now) ? step : null;
  return {
    dealId: card.id,
    name: cardName({ ...card, sellerName: fullName }),
    first: firstName(fullName),
    place: outwardCode(card.postcode),
    where: wholePlace({ ...card, sellerName: fullName }),
    phone: use ? use.phone : card.sellerPhone,
    email: use ? use.email : card.sellerEmail,
    // Saying STOP to texts and then getting a WhatsApp is not being heard.
    whatsapp:
      use || stoppedAt
        ? null
        : whatsappLink({
            phone: card.sellerPhone,
            sellerName: card.sellerName,
            postcode: card.postcode,
            template: opts.whatsappTemplate,
          }),
    keep: laterDay
      ? {
          at: laterDay.toISOString(),
          label: nextWords(card, null, now).line,
        }
      : null,
    waiting: opts.waiting ?? false,
    stopped: stoppedAt
      ? `They said STOP to texts ${ukOn(stoppedAt, now)}.`
      : null,
    tries: card.status === 'new_lead' ? tries : null,
    laterToday:
      step !== null &&
      step.getTime() - now.getTime() > HOUR &&
      !(laterDay || isAnyTime(card.nextStepNote)),
    job: jobOf(card, now),
  };
}

function jobOf(card: NeedCard, now: Date): SellerJob | null {
  if (isClosed(card) || card.parked) {
    return null;
  }
  const offer = !isOfferSent(card.status);
  const viewed = viewedAt(card, now);
  if (viewed) {
    return { kind: 'viewed', at: viewed.toISOString(), offer };
  }
  return offer && card.nextStepNote === OWN_STEPS.sendOffer
    ? { kind: 'offer' }
    : null;
}

const HOUR = 60 * 60 * 1000;

const WROTE_FALLBACK: Record<WroteBy, string> = {
  text: 'They sent a text.',
  email: 'They sent an email.',
  form: 'They sent another enquiry.',
  call: 'They rang the Kept number.',
};

/** When they wrote: "9:12am", and "2 days ago" once that is too long. */
const wroteWhen = (at: Date, now: Date, backOn: BackOn) =>
  waitedTooLong(at, now, backOn)
    ? { when: longAgo(at, now), late: true }
    : { when: ukPast(at, now), late: false };

type CardWords = Pick<SellerCardData, 'when' | 'late' | 'line' | 'small'>;

type CardFacts = {
  events: UpdateEvent[] | null;
  /** The model's one-line read, or what they put on the form. */
  about: string | null;
  agent: Agent | null;
};

/** The words on the card. Pure: tested with made-up rows. */
export function cardWords(
  need: Need,
  facts: CardFacts,
  now: Date,
  backOn: BackOn = null
): CardWords {
  const words = wordsByKind(need, facts, now, backOn);
  const { due, viewed, card, kind } = need;
  // They may have written as well: that is what the card says first.
  const wroteToo = kind !== 'today';
  if (viewed) {
    return wroteToo
      ? { ...words, small: `We saw it ${ukOn(viewed, now)}. ${HOW_WAS_IT}` }
      : words;
  }
  if (!due) {
    return words;
  }
  const late = isLate(due, now);
  const step = card.nextStepNote ?? 'Call';
  return {
    ...words,
    when: late ? `${howLate(due, step, now)} late` : ukClock(due),
    late,
    small: wroteToo
      ? asSentence(
          isAnyTime(step)
            ? `Late as well: ${step}`
            : `Booked for ${ukClock(due)}: ${step}`
        )
      : words.small,
  };
}

/** What we have told them about an offer, for a home we have just seen. */
function offerWords(viewed: Date, now: Date, backOn: BackOn) {
  const by = offerDueBy(viewed, backOn);
  const day = ukFutureDay(by, now);
  if (ukDay(by) < ukDay(now)) {
    return { late: true, small: `Our offer was due ${ukOn(by, now)}.` };
  }
  return {
    late: false,
    small: `If we want it, our offer is due ${day === 'today' ? '' : 'by '}${day}.`,
  };
}

function wordsByKind(
  need: Need,
  facts: CardFacts,
  now: Date,
  backOn: BackOn
): CardWords {
  const { card, at } = need;
  const events = facts.events;
  const last = events ? latestUpdate(events) : null;
  const agent = facts.agent
    ? asSentence(
        ['Agent', facts.agent.firm]
          .filter(Boolean)
          .join(', ')
          .concat(`, for ${card.address}`)
      )
    : null;

  switch (need.kind) {
    case 'wrote': {
      const theirs = events ? theirLastWords(events) : null;
      return {
        ...wroteWhen(at ?? now, now, backOn),
        line: theirs?.text ?? WROTE_FALLBACK[need.by ?? 'text'],
        small: theirs?.autoReplied
          ? 'Kept sent an automatic reply. They still need you.'
          : null,
      };
    }
    case 'new':
      return {
        when: at ? longAgo(at, now) : '',
        late: at !== null && waitedTooLong(at, now, backOn),
        line: agent ?? facts.about ?? 'New enquiry.',
        small: null,
      };
    case 'today':
      if (need.viewed) {
        return {
          when: ukPast(need.viewed, now),
          line: HOW_WAS_IT,
          ...(isOfferSent(card.status)
            ? { late: false, small: agent }
            : offerWords(need.viewed, now, backOn)),
        };
      }
      return {
        when: at && !isAnyTime(card.nextStepNote) ? ukClock(at) : 'Today',
        late: false,
        line: asSentence(card.nextStepNote ?? 'Call'),
        small:
          at && card.nextStepNote === OWN_STEPS.sendOffer
            ? `We promised it ${ukDay(at) === ukDay(now) ? 'by the end of today' : ukOn(at, now)}.`
            : agent,
      };
    case 'late':
      return {
        when: at ? `${howLate(at, card.nextStepNote, now)} late` : '',
        late: at !== null,
        line: last?.text ?? 'Open to see the latest.',
        small: at
          ? asSentence(`You planned: ${card.nextStepNote ?? 'call'}`)
          : 'Nothing is booked.',
      };
    default:
      return {
        when: `${need.tries} tries`,
        late: false,
        line:
          (events && triedLine(events, card.stageEnteredAt)) ??
          last?.text ??
          'No reply.',
        small: null,
      };
  }
}

/** The agent behind each card that has no seller details of its own. */
async function loadAgents(cards: NeedCard[]): Promise<Map<string, Agent>> {
  const ids = cards
    .filter((c) => !(c.sellerPhone || c.sellerEmail))
    .map((c) => c.id);
  if (ids.length === 0) {
    return new Map();
  }
  const links = await database.quoteDealLink
    .findMany({
      where: { dealId: { in: ids }, quoteRequest: { role: { not: 'seller' } } },
      orderBy: { createdAt: 'desc' },
      select: {
        dealId: true,
        quoteRequest: {
          select: {
            contactName: true,
            firmName: true,
            contactPhone: true,
            contactEmail: true,
          },
        },
      },
    })
    .catch(() => []);
  return new Map(
    links.map(({ dealId, quoteRequest: q }) => [
      dealId,
      {
        name: q.contactName,
        firm: q.firmName,
        phone: q.contactPhone,
        email: q.contactEmail,
      },
    ])
  );
}

/** What each new seller put on their form, in a few words. */
async function loadFacts(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) {
    return new Map();
  }
  const rows = await database.deal
    .findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        sellerType: true,
        bedrooms: true,
        propertyType: true,
        enquiryLinks: {
          orderBy: { createdAt: 'asc' },
          take: 1,
          select: { quoteRequest: { select: { source: true } } },
        },
      },
    })
    .catch(() => []);
  return new Map(
    rows.flatMap((r) => {
      const line = factsLine({
        ...r,
        form: r.enquiryLinks[0]?.quoteRequest.source ?? null,
      });
      return line ? [[r.id, line] as const] : [];
    })
  );
}

/** Who each seller is, in a line: the model's read, or what they put. */
async function loadAbout(ids: string[]): Promise<Map<string, string>> {
  const [summaries, facts] = await Promise.all([
    loadCardSummaries(ids),
    loadFacts(ids),
  ]);
  return new Map([...facts, ...summaries]);
}

/** Who has said STOP to our texts, and when. By card, and by their number. */
async function loadStopped(cards: NeedCard[]): Promise<Map<string, Date>> {
  const phones = new Map<string, string[]>();
  for (const c of cards) {
    const phone = ukMobileE164(c.sellerPhone);
    if (phone) {
      phones.set(phone, [...(phones.get(phone) ?? []), c.id]);
    }
  }
  const threads = await database.smsThread
    .findMany({
      where: {
        mode: 'opted_out',
        OR: [
          { dealId: { in: cards.map((c) => c.id) } },
          { phone: { in: [...phones.keys()] } },
        ],
      },
      select: { dealId: true, phone: true, optedOutAt: true, updatedAt: true },
    })
    .catch(() => []);
  return new Map(
    threads.flatMap((t) =>
      [t.dealId, ...(phones.get(t.phone) ?? [])]
        .filter((id): id is string => id !== null)
        .map((id) => [id, t.optedOutAt ?? t.updatedAt] as const)
    )
  );
}

/** Who to ring and how, for any list of cards. */
export async function loadPeople(
  cards: NeedCard[],
  /** Why each one needs a person, for those who do. */
  needOf: (dealId: string) => Need | null | undefined,
  now: Date = new Date()
): Promise<{
  people: Map<string, SellerPerson>;
  agents: Map<string, Agent>;
}> {
  const [agents, whatsappTemplate, stopped] = await Promise.all([
    loadAgents(cards),
    getWhatsappTemplate(),
    loadStopped(cards),
  ]);
  const people = new Map(
    cards.map((card) => {
      const need = needOf(card.id);
      return [
        card.id,
        toPerson(card, {
          agent: agents.get(card.id),
          whatsappTemplate,
          waiting: need?.kind === 'wrote',
          tries: need?.tries,
          stoppedAt: stopped.get(card.id),
          now,
        }),
      ];
    })
  );
  return { people, agents };
}

/** Everything these cards say, in the order they were given. */
export async function loadSellerCards(
  needs: Need[],
  now: Date = new Date()
): Promise<SellerCardData[]> {
  if (needs.length === 0) {
    return [];
  }
  const cards = needs.map((n) => n.card);
  const needOf = new Map(needs.map((n) => [n.card.id, n]));
  const [updates, about, { people, agents }, backOn] = await Promise.all([
    loadUpdates(cards),
    loadAbout(cards.map((c) => c.id)),
    loadPeople(cards, (id) => needOf.get(id), now),
    loadBackOn(),
  ]);
  return needs.flatMap((need) => {
    const { id } = need.card;
    const person = people.get(id);
    if (!person) {
      return [];
    }
    const words = cardWords(
      need,
      {
        events: updates.complete ? (updates.events.get(id) ?? []) : null,
        about: about.get(id) ?? null,
        agent: agents.get(id) ?? null,
      },
      now,
      backOn
    );
    return [
      {
        ...person,
        ...words,
        // A new seller has said nothing yet, so this is their line already.
        about: need.kind === 'new' ? null : (about.get(id) ?? null),
        kind: need.kind,
        by: need.by,
      },
    ];
  });
}

/** The last text from each number that is on no card. */
export async function loadUnknownCards(
  numbers: UnknownNumber[],
  now: Date = new Date()
): Promise<UnknownCardData[]> {
  if (numbers.length === 0) {
    return [];
  }
  const [texts, backOn] = await Promise.all([
    database.smsMessage
      .findMany({
        where: {
          threadId: { in: numbers.map((n) => n.threadId) },
          direction: 'inbound',
        },
        orderBy: { createdAt: 'desc' },
        distinct: ['threadId'],
        select: { threadId: true, body: true },
      })
      .catch(() => []),
    loadBackOn(),
  ]);
  const words = new Map(texts.map((t) => [t.threadId, previewLine(t.body)]));
  return numbers.map((n) => {
    const said = words.get(n.threadId);
    return {
      threadId: n.threadId,
      phone: readablePhone(n.phone),
      ...wroteWhen(n.at, now, backOn),
      line: said ? `“${said}”` : 'They sent a text.',
    };
  });
}
