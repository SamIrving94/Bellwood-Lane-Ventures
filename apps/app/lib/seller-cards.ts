import { database } from '@repo/database';
import { canonicalPropertyType } from '@repo/property-data/src/property-type';
import { firstName, outwardCode } from '@repo/push/message';
import { previewLine } from './inbox-thread';
import {
  type UpdateEvent,
  latestUpdate,
  loadUpdates,
  theirLastWords,
  triedLine,
} from './latest-update';
import { getWhatsappTemplate } from './message-settings';
import type { Need, NeedCard, UnknownNumber, WroteBy } from './needs-you';
import { loadCardSummaries } from './pipeline-queries';
import { CHASE_DONE_NOTE, whatsappLink } from './pipeline-stages';
import {
  type SellerCardData,
  type SellerPerson,
  type UnknownCardData,
  cardName,
  readablePhone,
  wholePlace,
} from './seller-people';
import { howLong, ukClock, ukDay, ukFuture, ukPast } from './uk-time';

/**
 * What one seller's card says on Home, Catch up and in their thread: who,
 * where, when, and one line. Words only here; the buttons are in
 * components/seller.
 */

const REASONS: Record<string, string> = {
  probate: 'Inherited home',
  chain_break: 'Their sale fell through',
  short_lease: 'Short lease',
  repossession: 'Behind on the mortgage',
  relocation: 'Moving away',
};

const FORMS: Record<string, string> = {
  meta_instant_form: 'Facebook form',
  public_web: 'Website form',
  agent_portal: 'From an agent',
  agent_quick_form: 'From an agent',
};

/** "Facebook form. Inherited home. 3 bed terraced." from what they gave. */
export function factsLine(deal: {
  sellerType: string;
  bedrooms: number | null;
  propertyType: string;
  form: string | null;
}): string {
  const type = canonicalPropertyType(deal.propertyType);
  const beds = deal.bedrooms ? `${deal.bedrooms} bed` : null;
  const words = [beds, type].filter(Boolean).join(' ');
  const home = words.charAt(0).toUpperCase() + words.slice(1);
  const parts = [
    (deal.form && FORMS[deal.form]) || 'New enquiry',
    REASONS[deal.sellerType],
    home,
  ].filter(Boolean);
  return `${parts.join('. ')}.`;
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
    now: Date;
  }
): SellerPerson {
  const { agent, now } = opts;
  // An agent's own details are never written into the seller fields
  // (@repo/database/pipeline), so without this their card had nobody to ring.
  const use = !(card.sellerPhone || card.sellerEmail) && agent ? agent : null;
  const fullName = card.sellerName?.trim() || use?.name.trim() || null;
  const laterDay =
    card.nextStepAt &&
    ukDay(card.nextStepAt) > ukDay(now) &&
    card.nextStepNote !== CHASE_DONE_NOTE
      ? card.nextStepAt
      : null;
  return {
    dealId: card.id,
    name: cardName({ ...card, sellerName: fullName }),
    first: firstName(fullName),
    place: outwardCode(card.postcode),
    where: wholePlace({ ...card, sellerName: fullName }),
    phone: use ? use.phone : card.sellerPhone,
    email: use ? use.email : card.sellerEmail,
    whatsapp: use
      ? null
      : whatsappLink({
          phone: card.sellerPhone,
          sellerName: card.sellerName,
          postcode: card.postcode,
          template: opts.whatsappTemplate,
        }),
    keep: laterDay
      ? { at: laterDay.toISOString(), label: ukFuture(laterDay, now) }
      : null,
    waiting: opts.waiting ?? false,
  };
}

const WROTE_FALLBACK: Record<WroteBy, string> = {
  text: 'They sent a text.',
  email: 'They sent an email.',
  form: 'They sent another enquiry.',
  call: 'They rang the Kept number.',
};

const sentence = (text: string) => (/[.!?…”]$/.test(text) ? text : `${text}.`);

/** The words on the card. Pure: tested with made-up rows. */
export function cardWords(
  need: Need,
  facts: {
    events: UpdateEvent[] | null;
    /** The model's one-line read, or what they put on the form. */
    about: string | null;
    agent: Agent | null;
  },
  now: Date
): Pick<SellerCardData, 'when' | 'late' | 'line' | 'small'> {
  const { card, at } = need;
  const events = facts.events;
  const last = events ? latestUpdate(events) : null;
  const agent = facts.agent
    ? sentence(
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
        when: at ? ukPast(at, now) : '',
        late: false,
        line: theirs?.text ?? WROTE_FALLBACK[need.by ?? 'text'],
        small: theirs?.autoReplied
          ? 'Kept sent an automatic reply. They still need you.'
          : null,
      };
    }
    case 'new':
      return {
        when: at ? `${howLong(at, now)} ago` : '',
        late: false,
        line: agent ?? facts.about ?? 'New enquiry.',
        small: null,
      };
    case 'today':
      return {
        when: at ? ukClock(at) : 'Today',
        late: false,
        line: sentence(card.nextStepNote ?? 'Call'),
        small: agent,
      };
    case 'late':
      return {
        when: at ? `${howLong(at, now)} late` : '',
        late: at !== null,
        line: last?.text ?? 'Open to see the latest.',
        small: at
          ? sentence(`You planned: ${card.nextStepNote ?? 'call'}`)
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
    rows.map((r) => [
      r.id,
      factsLine({
        ...r,
        form: r.enquiryLinks[0]?.quoteRequest.source ?? null,
      }),
    ])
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

/** Who to ring and how, for any list of cards. */
export async function loadPeople(
  cards: NeedCard[],
  isWaiting: (dealId: string) => boolean,
  now: Date = new Date()
): Promise<{
  people: Map<string, SellerPerson>;
  agents: Map<string, Agent>;
}> {
  const [agents, whatsappTemplate] = await Promise.all([
    loadAgents(cards),
    getWhatsappTemplate(),
  ]);
  const people = new Map(
    cards.map((card) => [
      card.id,
      toPerson(card, {
        agent: agents.get(card.id),
        whatsappTemplate,
        waiting: isWaiting(card.id),
        now,
      }),
    ])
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
  const waiting = new Set(
    needs.filter((n) => n.kind === 'wrote').map((n) => n.card.id)
  );
  const [updates, about, { people, agents }] = await Promise.all([
    loadUpdates(cards),
    loadAbout(cards.map((c) => c.id)),
    loadPeople(cards, (id) => waiting.has(id), now),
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
      now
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
  const texts = await database.smsMessage
    .findMany({
      where: {
        threadId: { in: numbers.map((n) => n.threadId) },
        direction: 'inbound',
      },
      orderBy: { createdAt: 'desc' },
      distinct: ['threadId'],
      select: { threadId: true, body: true },
    })
    .catch(() => []);
  const words = new Map(texts.map((t) => [t.threadId, previewLine(t.body)]));
  return numbers.map((n) => {
    const said = words.get(n.threadId);
    return {
      threadId: n.threadId,
      phone: readablePhone(n.phone),
      when: ukPast(n.at, now),
      line: said ? `“${said}”` : 'They sent a text.',
    };
  });
}
