/**
 * One pipeline (founder, 5 Dec 2026).
 *
 * Every enquiry (website form, Meta instant form, agent portal, plugin) gets
 * a pipeline card, a Deal, the moment it arrives, because we always get back
 * to them. Before this a quote only became a Deal once the seller said yes,
 * so Quotes and Pipeline were two lists of the same people.
 *
 * `ensureDealForQuote` is the one way in. It is called straight after a
 * quote is saved (web quote route, Meta lead ingest) and again by the
 * pipeline-sync cron as a safety net, so it is idempotent: one enquiry, one
 * card, ever (QuoteDealLink.quoteRequestId is unique).
 *
 * Duplicates. A seller who enquires twice, or through two forms, should land
 * on the card they already have. We attach to an existing OPEN card only
 * when exactly one card matches on the same person (phone or email) AND the
 * same property (postcode, or the enquiry has none yet). Two candidates, or
 * a person match on a different property, makes a new card and says so in
 * its notes. Never guess: a seller on the wrong card is a privacy problem
 * (the same rule as the email log's `resolveDeal`).
 *
 * Nothing here contacts anyone. A new card is a to-do for a person.
 *
 * The client is passed in, not imported, so this file has no `server-only`
 * import and the pure helpers can be unit-tested.
 */
import type {
  DealSource,
  DealStatus,
  PrismaClient,
  QuoteStatus,
  SellerType,
} from './generated/client';
import { withFirstZero } from './phone';

type Db = Pick<
  PrismaClient,
  'quoteRequest' | 'deal' | 'quoteDealLink' | 'dealActivity'
>;

/** Card stages that are still open (not archived). */
export const CLOSED_DEAL_STATUSES: DealStatus[] = [
  'completed',
  'rejected',
  'withdrawn',
];

/** Quote statuses that are still a live conversation. */
export const OPEN_QUOTE_STATUSES: QuoteStatus[] = [
  'draft',
  'processing',
  'quoted',
  'accepted',
];

/** The form's "situation" answer → the Deal's seller type. */
export const SELLER_SITUATION_TO_TYPE: Record<string, SellerType> = {
  probate: 'probate',
  chain_break: 'chain_break',
  short_lease: 'short_lease',
  repossession: 'repossession',
  relocation: 'relocation',
};

/**
 * Where a quote's card starts. Only `accepted` starts at contacted (Talking),
 * exactly as the old "convert to deal" did: the seller has talked to us.
 *
 * `processing` and `quoted` start at New. They only mean the website form
 * finished and the system worked out its hidden offer (never shown to the
 * seller), not that anyone spoke to them. Until 20 Dec 2026 they started at
 * Talking, so finished website enquiries skipped New and lost their
 * "call now" timer (founders, 20 Dec 2026: "they don't always land in the
 * right place").
 */
export function stageForQuote(status: QuoteStatus): DealStatus {
  switch (status) {
    case 'accepted':
      return 'contacted';
    case 'declined':
    case 'expired':
      return 'rejected';
    default:
      return 'new_lead';
  }
}

export function sourceForQuote(quote: {
  source: string;
  role: string;
  referralCode: string | null;
}): DealSource {
  if (quote.referralCode) {
    return 'referral';
  }
  if (quote.role === 'agent') {
    return 'referral';
  }
  if (quote.source === 'agent_portal' || quote.source === 'agent_quick_form') {
    return 'referral';
  }
  return 'intake_form';
}

/** UK phone to one comparable form: digits, national (07...). */
export function normalisePhone(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  let digits = withFirstZero(raw).replace(/\D/g, '');
  if (digits.startsWith('0044')) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith('44') && digits.length >= 12) {
    digits = `0${digits.slice(2)}`;
  }
  return digits.length >= 10 ? digits : null;
}

export function normaliseEmail(raw: string | null | undefined): string | null {
  const e = raw?.trim().toLowerCase();
  return e?.includes('@') ? e : null;
}

export function normalisePostcode(
  raw: string | null | undefined
): string | null {
  const p = raw?.replace(/\s+/g, '').toUpperCase();
  return p && p.length >= 5 ? p : null;
}

type Person = {
  phone: string | null;
  email: string | null;
  postcode: string | null;
};

type Candidate = {
  id: string;
  sellerPhone: string | null;
  sellerEmail: string | null;
  postcode: string;
};

/**
 * Which open cards are the same seller about the same property. Pure, so the
 * rule is tested on its own. Same person = phone or email. Same property =
 * same postcode, or either side has no postcode yet (a Meta lead often has
 * none until the first call).
 */
export function matchingCards(
  person: Person,
  candidates: Candidate[]
): Candidate[] {
  return candidates.filter((c) => {
    const phone = normalisePhone(c.sellerPhone);
    const email = normaliseEmail(c.sellerEmail);
    const samePerson =
      (person.phone !== null && phone === person.phone) ||
      (person.email !== null && email === person.email);
    if (!samePerson) {
      return false;
    }
    const pc = normalisePostcode(c.postcode);
    return person.postcode === null || pc === null || pc === person.postcode;
  });
}

const isUniqueViolation = (err: unknown) =>
  (err as { code?: string })?.code === 'P2002';

export type EnsureDealResult =
  | { dealId: string; outcome: 'existing' | 'created' | 'matched' }
  | { dealId: null; outcome: 'not_found' };

/**
 * Give this enquiry its pipeline card. Safe to call any number of times.
 *
 * `how` is recorded on the link: 'created'/'matched' are decided here;
 * pass 'backfill' from the one-off script.
 */
export async function ensureDealForQuote(
  db: Db,
  quoteRequestId: string,
  opts: { backfill?: boolean } = {}
): Promise<EnsureDealResult> {
  const existing = await db.quoteDealLink.findUnique({
    where: { quoteRequestId },
    select: { dealId: true },
  });
  if (existing) {
    return { dealId: existing.dealId, outcome: 'existing' };
  }

  const quote = await db.quoteRequest.findUnique({
    where: { id: quoteRequestId },
  });
  if (!quote) {
    return { dealId: null, outcome: 'not_found' };
  }

  const person: Person = {
    phone: normalisePhone(quote.contactPhone),
    email: normaliseEmail(quote.contactEmail),
    postcode: normalisePostcode(quote.postcode),
  };

  // Agents enquire for many sellers, so their phone and email say nothing
  // about which property this is. Only a seller's own details are matched.
  let matches: Candidate[] = [];
  let personOnOtherProperty = false;
  if (quote.role === 'seller' && (person.phone || person.email)) {
    const last9 = person.phone?.slice(-9);
    const candidates = await db.deal.findMany({
      where: {
        status: { notIn: CLOSED_DEAL_STATUSES },
        OR: [
          ...(person.email
            ? [
                {
                  sellerEmail: {
                    equals: person.email,
                    mode: 'insensitive' as const,
                  },
                },
              ]
            : []),
          ...(last9 ? [{ sellerPhone: { contains: last9 } }] : []),
        ],
      },
      select: {
        id: true,
        sellerPhone: true,
        sellerEmail: true,
        postcode: true,
      },
      take: 20,
    });
    matches = matchingCards(person, candidates);
    personOnOtherProperty = candidates.length > 0 && matches.length === 0;
  }

  if (matches.length === 1) {
    const dealId = matches[0].id;
    try {
      await db.quoteDealLink.create({
        data: {
          quoteRequestId,
          dealId,
          how: opts.backfill ? 'backfill' : 'matched',
        },
      });
    } catch (err) {
      if (!isUniqueViolation(err)) {
        throw err;
      }
      const raced = await db.quoteDealLink.findUnique({
        where: { quoteRequestId },
        select: { dealId: true },
      });
      return { dealId: raced?.dealId ?? dealId, outcome: 'existing' };
    }
    await db.dealActivity.create({
      data: {
        dealId,
        action: 'enquiry_linked',
        detail: `Enquired again (${quote.source}). Same seller, same property.`,
      },
    });
    return { dealId, outcome: 'matched' };
  }

  const isSeller = quote.role === 'seller';
  const flags: string[] = [];
  if (matches.length > 1) {
    flags.push(
      `Possible duplicate: ${matches.length} open cards have this seller. Check and merge by hand.`
    );
  } else if (personOnOtherProperty) {
    flags.push('Same seller has another open card, for a different property.');
  }

  const notes = [
    `Enquiry via ${quote.source}.`,
    isSeller
      ? null
      : `Sent by ${quote.role === 'agent' ? 'an agent' : `a ${quote.role}`}: ${[quote.contactName, quote.firmName, quote.contactPhone, quote.contactEmail].filter(Boolean).join(', ')}. The seller's own details are not known yet.`,
    ...flags,
    quote.notes?.trim() || null,
  ]
    .filter(Boolean)
    .join('\n\n');

  const deal = await db.deal.create({
    data: {
      address: quote.address,
      postcode: quote.postcode,
      propertyType: quote.propertyType ?? 'unknown',
      bedrooms: quote.bedrooms,
      sellerType:
        SELLER_SITUATION_TO_TYPE[quote.sellerSituation ?? ''] ?? 'standard',
      source: sourceForQuote(quote),
      status: stageForQuote(quote.status),
      askingPricePence: quote.askingPricePence,
      // Only a seller's own details go in the seller fields. An agent's
      // email there would make the Gmail email log file every email that
      // agent sends, about any property, on this one card (it matches
      // deals by seller email), and the WhatsApp draft would greet them as
      // the owner. Their details are in the notes instead.
      sellerName: isSeller ? quote.contactName : null,
      sellerEmail: isSeller ? quote.contactEmail : null,
      sellerPhone: isSeller ? quote.contactPhone : null,
      notes,
      // The clock starts when they enquired, so speed-to-lead is honest
      // for a card the sweep made late. A backfilled card starts now, or
      // every old enquiry would breach its SLA at once.
      stageEnteredAt: opts.backfill ? new Date() : quote.createdAt,
    },
    select: { id: true },
  });

  try {
    await db.quoteDealLink.create({
      data: {
        quoteRequestId,
        dealId: deal.id,
        how: opts.backfill ? 'backfill' : 'created',
      },
    });
  } catch (err) {
    // Lost a race with the other caller (webhook vs sweep). Theirs stands;
    // remove the card we just made so there is only one.
    await db.deal.delete({ where: { id: deal.id } }).catch(() => undefined);
    if (!isUniqueViolation(err)) {
      throw err;
    }
    const raced = await db.quoteDealLink.findUnique({
      where: { quoteRequestId },
      select: { dealId: true },
    });
    if (!raced) {
      throw err;
    }
    return { dealId: raced.dealId, outcome: 'existing' };
  }

  await db.dealActivity.create({
    data: {
      dealId: deal.id,
      action: 'deal_created',
      detail: `New enquiry (${quote.source}) entered the pipeline.`,
    },
  });

  return { dealId: deal.id, outcome: 'created' };
}

/**
 * What a SELLER does, in their card's log (DealActivity). Named here because
 * the api and the website write them and the dashboard looks for them: a
 * typo would hide somebody who is waiting for an answer.
 */

/** An action: a message typed on their own tracking page. */
export const SELLER_MESSAGE = 'seller_message';

/** How the `contact` line for a call to the Kept number starts. */
export const SELLER_RANG = 'Seller rang';

/**
 * Self-moving early stage (founder, 5 Dec 2026): a card at New moves to
 * Talking when the seller does something that only a person in a
 * conversation does: books a call, or emails us on a deal thread. It only
 * ever moves a card OUT of New; every other stage is a person's decision.
 * Returns true when the card moved.
 */
export async function moveNewCardToTalking(
  db: Pick<PrismaClient, 'deal' | 'dealActivity'>,
  dealId: string,
  why: string
): Promise<boolean> {
  const moved = await db.deal.updateMany({
    where: { id: dealId, status: 'new_lead' },
    data: { status: 'contacted', stageEnteredAt: new Date() },
  });
  if (moved.count === 0) {
    return false;
  }
  await db.dealActivity.create({
    data: { dealId, action: 'auto_stage', detail: `Moved to Talking: ${why}` },
  });
  return true;
}

/** The card an enquiry is on, if it has one yet. */
export async function cardOfQuote(
  db: Pick<PrismaClient, 'quoteDealLink'>,
  quoteRequestId: string
): Promise<string | null> {
  const link = await db.quoteDealLink.findUnique({
    where: { quoteRequestId },
    select: { dealId: true },
  });
  return link?.dealId ?? null;
}

/**
 * Where an address would be, on an enquiry that has none yet: a Meta
 * instant form that asked for none, or a website visitor who gave their
 * contact details and stopped before the property questions. Never a
 * guessed address.
 */
export const ADDRESS_NOT_GIVEN = 'Address not given yet';

const contactFromQuote = (quote: {
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
}) => ({
  sellerName: quote.contactName,
  sellerEmail: quote.contactEmail,
  sellerPhone: quote.contactPhone,
});

/**
 * A seller goes back to the first step of the form and puts their number
 * right: the card made a moment ago gets it too, or we ring the wrong
 * person. Only while the card has no address, as below: after that a person
 * may have edited it.
 */
export async function correctContactOnDeal(
  db: Db,
  quoteRequestId: string
): Promise<void> {
  const link = await db.quoteDealLink.findUnique({
    where: { quoteRequestId },
    select: { dealId: true },
  });
  // No card yet: it will be made from the corrected enquiry.
  if (!link) {
    return;
  }
  const quote = await db.quoteRequest.findUnique({
    where: { id: quoteRequestId },
  });
  if (quote?.role === 'seller') {
    await db.deal.updateMany({
      where: { id: link.dealId, address: ADDRESS_NOT_GIVEN },
      data: contactFromQuote(quote),
    });
  }
}

/**
 * Every seller form saves an enquiry as soon as the seller gives
 * their name, phone and email, so a visitor who stops part-way still
 * leaves a number to call. Its card is made then, with no address. When
 * they finish the form, the quote row is filled in and this copies the
 * property onto that card. It only fills a card that still has no
 * address: a card a person has already edited is left alone.
 */
export async function fillDealFromFinishedQuote(
  db: Db,
  quoteRequestId: string
): Promise<{ dealId: string | null; filled: boolean }> {
  const link = await db.quoteDealLink.findUnique({
    where: { quoteRequestId },
    select: { dealId: true },
  });
  if (!link) {
    return { dealId: null, filled: false };
  }
  const [quote, deal] = await Promise.all([
    db.quoteRequest.findUnique({ where: { id: quoteRequestId } }),
    db.deal.findUnique({
      where: { id: link.dealId },
      select: { address: true, notes: true },
    }),
  ]);
  if (!(quote && deal) || deal.address !== ADDRESS_NOT_GIVEN) {
    return { dealId: link.dealId, filled: false };
  }
  await db.deal.update({
    where: { id: link.dealId },
    data: {
      ...(quote.role === 'seller' ? contactFromQuote(quote) : {}),
      address: quote.address,
      postcode: quote.postcode,
      propertyType: quote.propertyType ?? 'unknown',
      bedrooms: quote.bedrooms,
      askingPricePence: quote.askingPricePence,
      // The homepage form asks why they are selling AFTER the contact
      // details, so the card was made before the reason was known.
      sellerType:
        SELLER_SITUATION_TO_TYPE[quote.sellerSituation ?? ''] ?? 'standard',
      notes: [deal.notes?.trim(), quote.notes?.trim()]
        .filter(Boolean)
        .join('\n\n'),
    },
  });
  await db.dealActivity.create({
    data: {
      dealId: link.dealId,
      action: 'enquiry_completed',
      detail: 'Finished the enquiry form: address and property added.',
    },
  });
  return { dealId: link.dealId, filled: true };
}
