import { SELLER_MESSAGE, SELLER_RANG } from '@repo/database/pipeline';
import {
  type DeliveryStatus,
  deliveryLabel,
  isDeliveryProblem,
} from '@repo/email/delivery';
import { gmailThreadUrl } from './deal-email-view';
import { type FormAnswers, type FormRow, formAnswers } from './form-answers';
import { bareSubject, splitBody } from './inbox-thread';
import { OFFER_SENT } from './pipeline-stages';
import { VIA_WORD } from './seller-people';
import { textTrouble } from './text-trouble';
import { ukClock, ukDay, ukDayTitle, ukWhen } from './uk-time';

/**
 * One seller, one thread: every text, every email (sent from the app or from
 * Gmail) and every call, in the order they happened (founder, 24 Dec 2026:
 * "Why shouldn't it just show in the whole thread?").
 *
 * Before this the card held texts and Gmail emails, the Inbox held emails
 * sent from the app, and neither showed all of it. The words are where they
 * always were; this joins them on the way to the screen.
 *
 * Pure, so the joining is tested (__tests__/seller-thread.test.ts). The
 * reads are in seller-thread.ts.
 */

export type ThreadMessage = {
  kind: 'message';
  id: string;
  at: Date;
  /** `page` is a message typed on the seller's own tracking page. */
  via: 'text' | 'email' | 'page';
  ours: boolean;
  /** "Hazel", "Ant", "Kept, by itself", "Jane Smith". */
  who: string;
  /** Between us and somebody else: the seller did not see it. */
  aside: boolean;
  subject: string | null;
  /** The words written this time. Null when no copy was kept. */
  text: string | null;
  /** The whole email, when `text` is only the new part. */
  full: string | null;
  /** One of our set emails: one line, opened with a tap. */
  folded: boolean;
  /** Said in red: it never reached them. */
  problem: string | null;
  /** "title-deeds.pdf", or how many when the names are not known. */
  attachments: string | null;
  /** Where to open it in Gmail, when it came from there. */
  gmail: string | null;
};

export type ThreadIcon =
  | 'call'
  | 'missed'
  | 'rang'
  | 'whatsapp'
  | 'email'
  | 'booked'
  | 'note'
  | 'done'
  | 'later'
  | 'closed'
  | 'back';

export type ThreadEvent = {
  kind: 'event';
  id: string;
  at: Date;
  icon: ThreadIcon;
  text: string;
  /** Who wrote it, for a note. The rest say so in their own words. */
  who: string | null;
};

/** What they put on a form: the first thing most sellers ever say to us. */
export type ThreadForm = {
  kind: 'form';
  id: string;
  at: Date;
  who: string;
  href: string;
} & FormAnswers;

export type ThreadItem = ThreadMessage | ThreadEvent | ThreadForm;

/** Who is who, for the small line above each message. */
export type Names = {
  /** The seller's first name, or null when we do not have one. */
  seller: string | null;
  sellerEmail: string | null;
  /** The founders, by their sign-in id. */
  staff: Map<string, string>;
};

const AUTO = 'Kept, by itself';

const them = (names: Names) => names.seller ?? 'Them';

const staffName = (names: Names, userId: string | null) =>
  (userId && names.staff.get(userId)) || 'Kept';

const SPACES = /\s+/;

const firstWord = (name: string | null) =>
  name?.trim().split(SPACES)[0] || null;

// ─── Texts ────────────────────────────────────────────────────────────────

export type TextRow = {
  id: string;
  direction: string;
  author: string;
  userId: string | null;
  body: string;
  status: string;
  error: string | null;
  createdAt: Date;
};

export function textMessage(row: TextRow, names: Names): ThreadMessage {
  const ours = row.direction === 'outbound';
  const failed = ['failed', 'undelivered', 'blocked'].includes(row.status);
  const by = row.author === 'person' ? staffName(names, row.userId) : AUTO;
  return {
    kind: 'message',
    id: row.id,
    at: row.createdAt,
    via: 'text',
    ours,
    who: ours ? by : them(names),
    aside: false,
    subject: null,
    text: row.body.trim() || null,
    full: null,
    folded: false,
    problem:
      ours && failed
        ? ['Not delivered', textTrouble(row.error)].filter(Boolean).join('. ')
        : null,
    attachments: null,
    gmail: null,
  };
}

// ─── Emails ───────────────────────────────────────────────────────────────

/** An email read from the Kept Gmail (DealEmail). */
export type GmailRow = {
  id: string;
  messageId: string | null;
  gmailThreadId: string;
  mailbox: string | null;
  direction: string;
  fromEmail: string;
  fromName: string | null;
  toEmails: string[];
  ccEmails: string[];
  subject: string;
  bodyText: string;
  replyText: string | null;
  sentAt: Date;
  attachments: unknown;
};

/** An email the app sent, or caught on its way in (EmailMessage). */
export type AppEmailRow = {
  id: string;
  messageId: string | null;
  direction: string;
  counterparty: string;
  subject: string;
  textBody: string | null;
  sentBy: string | null;
  deliveryStatus: DeliveryStatus | null;
  deliveryDetail: string | null;
  attachmentCount: number;
  createdAt: Date;
};

const ID_BRACKETS = /[<>\s]/g;
const bareId = (id: string | null) => id?.replace(ID_BRACKETS, '') || null;

const wordsOf = (body: string | null) =>
  splitBody(body ?? '')
    .text.replace(/\s+/g, ' ')
    .toLowerCase()
    .slice(0, 200);

/** How far apart the two copies of one email can be stamped. */
const COPY_GAP_MS = 10 * 60 * 1000;

/**
 * The app's emails without the ones Gmail also has. A reply reaches the app
 * twice: at once through the Inbox, then again when Gmail is read. The Gmail
 * copy stays, because it names the sender and the attachments.
 */
export function withoutCopies(
  gmail: GmailRow[],
  app: AppEmailRow[]
): AppEmailRow[] {
  const ids = new Set(gmail.map((g) => bareId(g.messageId)).filter(Boolean));
  return app.filter((a) => {
    const id = bareId(a.messageId);
    if (id && ids.has(id)) {
      return false;
    }
    // Some copies come without an id. The same words the same way within
    // minutes is the same email.
    const words = wordsOf(a.textBody);
    return !(
      words &&
      gmail.some(
        (g) =>
          g.direction === a.direction &&
          !(id && bareId(g.messageId)) &&
          Math.abs(g.sentAt.getTime() - a.createdAt.getTime()) < COPY_GAP_MS &&
          wordsOf(g.replyText ?? g.bodyText) === words
      )
    );
  });
}

const sameAddress = (a: string | null, b: string | null) =>
  Boolean(a && b) && a?.trim().toLowerCase() === b?.trim().toLowerCase();

const ROBOT = /^(no-?reply|mailer-daemon|postmaster)@/i;

function attachmentNames(raw: unknown): string | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const names = raw
    .map((a) => (a as { filename?: unknown } | null)?.filename)
    .filter((n): n is string => typeof n === 'string' && n.length > 0);
  return names.length > 0 ? names.join(', ') : null;
}

export function gmailMessage(
  row: GmailRow,
  names: Names,
  /** The main Kept mailbox, for rows from before mailboxes were stored. */
  account: string | null
): ThreadMessage {
  const ours = row.direction === 'outbound';
  const seller = names.sellerEmail;
  const from = row.fromName?.trim() || row.fromEmail;
  let who: string;
  let aside: boolean;
  if (ours) {
    const to = [...row.toEmails, ...row.ccEmails];
    aside = Boolean(seller) && !to.some((t) => sameAddress(t, seller));
    const me = firstWord(row.fromName) ?? 'Kept';
    who = aside && to[0] ? `${me} to ${to[0]}` : me;
  } else {
    aside = Boolean(seller) && !sameAddress(row.fromEmail, seller);
    who = from;
    if (ROBOT.test(row.fromEmail)) {
      who = 'An automatic email';
    } else if (!aside && seller) {
      who = them(names);
    }
  }
  const body = row.replyText
    ? {
        text: splitBody(row.replyText).text,
        full: splitBody(row.bodyText).full,
      }
    : splitBody(row.bodyText);
  return {
    kind: 'message',
    id: row.id,
    at: row.sentAt,
    via: 'email',
    ours,
    who,
    aside,
    subject: row.subject,
    text: body.text || null,
    full: body.full,
    folded: false,
    problem: null,
    attachments: attachmentNames(row.attachments),
    gmail: gmailThreadUrl(row.gmailThreadId, row.mailbox ?? account),
  };
}

export function appEmail(row: AppEmailRow, names: Names): ThreadMessage {
  const ours = row.direction === 'outbound';
  const aside =
    Boolean(names.sellerEmail) &&
    !sameAddress(row.counterparty, names.sellerEmail);
  const by = row.sentBy ? staffName(names, row.sentBy) : AUTO;
  let who = ours ? by : them(names);
  if (aside) {
    who = ours ? `${by} to ${row.counterparty}` : row.counterparty;
  }
  const body = row.textBody ? splitBody(row.textBody) : null;
  const n = row.attachmentCount;
  const bad = row.deliveryStatus && isDeliveryProblem(row.deliveryStatus);
  return {
    kind: 'message',
    id: row.id,
    at: row.createdAt,
    via: 'email',
    ours,
    who,
    aside,
    subject: row.subject,
    text: body?.text || null,
    full: body?.full ?? null,
    folded: ours && row.sentBy === null,
    problem:
      ours && bad && row.deliveryStatus
        ? [
            `Not delivered. ${deliveryLabel(row.deliveryStatus)}`,
            row.deliveryDetail,
          ]
            .filter(Boolean)
            .join('. ')
        : null,
    attachments: n > 0 ? `${n} attachment${n === 1 ? '' : 's'}` : null,
    gmail: null,
  };
}

// ─── Forms ────────────────────────────────────────────────────────────────

export const formItem = (
  row: FormRow & {
    id: string;
    createdAt: Date;
    /** An agent, when one filled it in for the owner. */
    agent: string | null;
  },
  names: Names
): ThreadForm => ({
  kind: 'form',
  id: row.id,
  at: row.createdAt,
  who: row.agent ?? them(names),
  href: `/quotes/${row.id}`,
  ...formAnswers(row),
});

// ─── Calls, notes and the rest ────────────────────────────────────────────

export type LogRow = {
  id: string;
  action: string;
  detail: string | null;
  userId: string | null;
  createdAt: Date;
};

const CONTACT: Record<string, [ThreadIcon, (who: string) => string]> = {
  'Called, spoke to them': ['call', (who) => `${who} rang. Spoke to them.`],
  'Called, no answer': ['missed', (who) => `${who} rang. No answer.`],
  'Opened WhatsApp': ['whatsapp', (who) => `${who} opened WhatsApp.`],
  'Opened email': ['email', (who) => `${who} opened a new email.`],
};

const MONEY = /£[\d,]+/;

/** The stored detail ends in a raw timestamp, so read the time out of it. */
const ISO_TIME = /\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z/;

const CLOSED_FOR = /^(Lost|Removed from the pipeline): /;

/**
 * What a log line looks like in the thread. Null for everything that is not
 * between us and them (stage moves, valuations, legal steps), and for "Text
 * sent", which is already there as the text itself.
 */
export function logItem(row: LogRow, names: Names): ThreadItem | null {
  const detail = row.detail?.trim() ?? '';
  const event = (
    icon: ThreadIcon,
    text: string,
    by: string | null = null
  ): ThreadEvent => ({
    kind: 'event',
    id: row.id,
    at: row.createdAt,
    icon,
    text,
    who: by,
  });
  const who = staffName(names, row.userId);
  switch (row.action) {
    case SELLER_MESSAGE:
      return {
        kind: 'message',
        id: row.id,
        at: row.createdAt,
        via: 'page',
        ours: false,
        who: them(names),
        aside: false,
        subject: null,
        text: detail || null,
        full: null,
        folded: false,
        problem: null,
        attachments: null,
        gmail: null,
      };
    case 'contact': {
      if (detail.startsWith(SELLER_RANG)) {
        return event('rang', 'They rang the Kept number.');
      }
      if (detail.startsWith(OFFER_SENT)) {
        const sum = MONEY.exec(detail)?.[0];
        return event('done', `${who} sent our offer${sum ? `: ${sum}` : ''}.`);
      }
      const known = CONTACT[detail];
      return known ? event(known[0], known[1](who)) : null;
    }
    case 'note':
      return detail ? event('note', detail, who) : null;
    case 'call_booked': {
      const at = ISO_TIME.exec(detail)?.[0];
      const did = detail.startsWith('They moved')
        ? 'They moved their call'
        : 'They booked a call';
      return event(
        'booked',
        at ? `${did}: ${ukWhen(new Date(at), row.createdAt)}.` : `${did}.`
      );
    }
    case 'call_cancelled':
      return event('missed', 'They cancelled their call.');
    case 'call_confirmed':
    case 'call_declined':
      return event(
        row.action === 'call_confirmed' ? 'booked' : 'missed',
        `${detail}.`,
        who
      );
    case 'seen':
      return event('done', `${who}: no reply needed.`);
    case 'not_now':
      return event('later', `${detail || 'Not now'}.`);
    case 'removed':
    case 'lost_reason':
      return event('closed', `Closed: ${detail.replace(CLOSED_FOR, '')}.`);
    case 'brought_back':
      return event('back', 'Back on the board.');
    default:
      return null;
  }
}

/** Which log lines to read at all. */
export const THREAD_LOGS = [
  SELLER_MESSAGE,
  'contact',
  'note',
  'call_booked',
  'call_cancelled',
  'call_confirmed',
  'call_declined',
  'seen',
  'not_now',
  'removed',
  'lost_reason',
  'brought_back',
];

// ─── The thread ───────────────────────────────────────────────────────────

export type ThreadDay = {
  title: string;
  items: ThreadItem[];
};

/**
 * Oldest first, under a line for each day. An email repeats its subject only
 * when the subject has changed.
 */
export function threadDays(
  items: ThreadItem[],
  now: Date = new Date()
): ThreadDay[] {
  const sorted = [...items].sort((a, b) => a.at.getTime() - b.at.getTime());
  const days: ThreadDay[] = [];
  let day = '';
  let lastSubject: string | null = null;
  for (const item of sorted) {
    const thisDay = ukDay(item.at);
    if (thisDay !== day) {
      day = thisDay;
      days.push({ title: ukDayTitle(item.at, now), items: [] });
    }
    let shown = item;
    if (item.kind === 'message' && item.subject !== null) {
      const subject = bareSubject(item.subject);
      // A folded email IS its subject line, so it always keeps it.
      if (subject === lastSubject && !item.folded) {
        shown = { ...item, subject: null };
      }
      lastSubject = subject;
    }
    days.at(-1)?.items.push(shown);
  }
  return days;
}

/** "Hazel · Text · 3:10pm", over the first of a run of messages. */
export const messageLabel = (m: ThreadMessage | ThreadForm): string =>
  [m.who, m.kind === 'form' ? m.title : VIA_WORD[m.via], ukClock(m.at)].join(
    ' · '
  );

/** Further apart than this, a message has its own time over it. */
const RUN_MS = 10 * 60 * 1000;

/**
 * Whether a message carries straight on from the one above: the same person,
 * the same way, minutes later. Then it needs no name and time of its own.
 */
export const carriesOn = (
  m: ThreadItem,
  above: ThreadItem | undefined
): boolean =>
  m.kind === 'message' &&
  above?.kind === 'message' &&
  m.who === above.who &&
  m.via === above.via &&
  m.ours === above.ours &&
  m.aside === above.aside &&
  !m.subject &&
  !above.problem &&
  !(above.gmail && (above.aside || above.attachments)) &&
  m.at.getTime() - above.at.getTime() < RUN_MS;

/** How they last wrote to us, so a reply goes back the same way. */
export function lastWayIn(items: ThreadItem[]): 'text' | 'email' | null {
  let newest: ThreadMessage | null = null;
  for (const item of items) {
    if (
      item.kind === 'message' &&
      !item.ours &&
      !item.aside &&
      item.via !== 'page' &&
      (!newest || item.at > newest.at)
    ) {
      newest = item;
    }
  }
  return newest ? (newest.via as 'text' | 'email') : null;
}

/** More than anybody sends while a page is open. */
const LATEST = 30;

/**
 * Our newest messages and notes, so one we have just sent can be matched to
 * the real thing when it lands (components/thread/outbox.ts).
 */
export const ourLatest = (
  items: ThreadItem[]
): { id: string; text: string }[] =>
  items
    .flatMap((i) => {
      if (i.kind === 'form') {
        return [];
      }
      const ours = i.kind === 'event' ? i.icon === 'note' : i.ours;
      return ours && i.text ? [{ id: i.id, text: i.text }] : [];
    })
    .slice(-LATEST);
