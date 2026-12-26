import { describe, expect, it, vi } from 'vitest';

vi.mock('@repo/database', () => ({ database: {} }));

import {
  type AppEmailRow,
  type GmailRow,
  type LogRow,
  type Names,
  type TextRow,
  type ThreadItem,
  appEmail,
  carriesOn,
  gmailMessage,
  lastWayIn,
  logItem,
  messageLabel,
  ourLatest,
  textMessage,
  threadDays,
  withoutCopies,
} from '../lib/seller-thread-items';

// Every name, number and address here is made up.
const names: Names = {
  seller: 'Hazel',
  sellerEmail: 'hazel@example.com',
  staff: new Map([['user_ant', 'Ant']]),
};
const at = (day: number, h: number, m = 0) =>
  new Date(Date.UTC(2026, 11, day, h, m));

const text = (over: Partial<TextRow> = {}): TextRow => ({
  id: 't1',
  direction: 'inbound',
  author: 'seller',
  userId: null,
  body: 'Can you ring me?',
  status: 'received',
  error: null,
  createdAt: at(20, 15, 10),
  ...over,
});
const gmail = (over: Partial<GmailRow> = {}): GmailRow => ({
  id: 'g1',
  messageId: 'abc@mail.example',
  gmailThreadId: 'th1',
  mailbox: 'hello@kept.example',
  direction: 'inbound',
  fromEmail: 'hazel@example.com',
  fromName: 'Hazel Brook',
  toEmails: ['hello@kept.example'],
  ccEmails: [],
  subject: 'Re: Your home',
  bodyText: 'Friday works for me.\n\nOn Sat, 19 Dec 2026, Kept wrote:\n> Hi',
  replyText: 'Friday works for me.',
  sentAt: at(20, 9, 0),
  attachments: null,
  ...over,
});
const app = (over: Partial<AppEmailRow> = {}): AppEmailRow => ({
  id: 'a1',
  messageId: '<abc@mail.example>',
  direction: 'inbound',
  counterparty: 'hazel@example.com',
  subject: 'Re: Your home',
  textBody: 'Friday works for me.\n\nOn Sat, 19 Dec 2026, Kept wrote:\n> Hi',
  sentBy: null,
  deliveryStatus: null,
  deliveryDetail: null,
  attachmentCount: 0,
  createdAt: at(20, 9, 1),
  ...over,
});
const log = (
  action: string,
  detail: string | null = null,
  userId = 'user_ant'
) =>
  logItem(
    {
      id: 'l1',
      action,
      detail,
      userId,
      createdAt: at(20, 12),
    } satisfies LogRow,
    names
  );

describe('one email, shown once', () => {
  it('drops the app’s copy when Gmail has the same email', () => {
    expect(withoutCopies([gmail()], [app()])).toEqual([]);
  });

  it('matches by the words when an id is missing', () => {
    const noId = app({ messageId: null });
    expect(withoutCopies([gmail()], [noId])).toEqual([]);
    // The same words an hour later is a second email.
    const later = app({ messageId: null, createdAt: at(20, 10, 5) });
    expect(withoutCopies([gmail()], [later])).toHaveLength(1);
    // The same words the other way is not a copy.
    const ours = app({ messageId: null, direction: 'outbound' });
    expect(withoutCopies([gmail()], [ours])).toHaveLength(1);
  });

  it('keeps two emails that only look alike when both have an id', () => {
    const other = app({ messageId: '<different@mail.example>' });
    expect(withoutCopies([gmail()], [other])).toEqual([other]);
  });
});

describe('who said it', () => {
  const label = (m: ReturnType<typeof textMessage>) => messageLabel(m);

  it('names them, the founder who wrote, or Kept by itself', () => {
    expect(label(textMessage(text(), names))).toBe('Hazel · Text · 3:10pm');
    const typed = text({
      direction: 'outbound',
      author: 'person',
      userId: 'user_ant',
      status: 'sent',
    });
    expect(label(textMessage(typed, names))).toBe('Ant · Text · 3:10pm');
    const auto = { ...typed, author: 'assistant', userId: null };
    expect(label(textMessage(auto, names))).toBe(
      'Kept, by itself · Text · 3:10pm'
    );
    // Somebody whose name could not be read is not blamed on the app.
    const unknown = { ...typed, userId: 'user_gone' };
    expect(textMessage(unknown, names).who).toBe('Kept');
  });

  it('marks what the seller did not see', () => {
    const solicitor = gmailMessage(
      gmail({ fromEmail: 'jane@law.example', fromName: 'Jane Smith' }),
      names,
      null
    );
    expect(solicitor).toMatchObject({ who: 'Jane Smith', aside: true });
    const toSolicitor = gmailMessage(
      gmail({
        direction: 'outbound',
        fromEmail: 'ant@kept.example',
        fromName: 'Ant Taylor',
        toEmails: ['jane@law.example'],
      }),
      names,
      null
    );
    expect(toSolicitor).toMatchObject({
      who: 'Ant to jane@law.example',
      aside: true,
    });
    expect(gmailMessage(gmail(), names, null)).toMatchObject({
      who: 'Hazel',
      aside: false,
    });
  });

  it('shows the new words, with the whole email behind them', () => {
    for (const m of [
      gmailMessage(gmail(), names, null),
      appEmail(app(), names),
    ]) {
      expect(m.text).toBe('Friday works for me.');
      expect(m.full).toContain('Kept wrote');
    }
  });

  it('folds our set emails, never a typed one or theirs', () => {
    const ours = { direction: 'outbound', messageId: null };
    expect(appEmail(app(ours), names).folded).toBe(true);
    expect(appEmail(app({ ...ours, sentBy: 'user_ant' }), names)).toMatchObject(
      { folded: false, who: 'Ant' }
    );
    expect(appEmail(app(), names).folded).toBe(false);
  });

  it('says in plain words when one did not arrive', () => {
    const lostText = text({
      direction: 'outbound',
      author: 'person',
      status: 'undelivered',
      error: 'The phone is off',
    });
    expect(textMessage(lostText, names).problem).toBe(
      'Not delivered. The phone is off'
    );
    const bounced = app({ direction: 'outbound', deliveryStatus: 'bounced' });
    expect(appEmail(bounced, names).problem).toMatch(/^Not delivered\. /);
    const fine = app({ direction: 'outbound', deliveryStatus: 'delivered' });
    expect(appEmail(fine, names).problem).toBeNull();
  });
});

describe('calls, notes and the rest', () => {
  const words = (item: ThreadItem | null) =>
    item?.kind === 'event' ? item.text : null;

  it('says who did it', () => {
    expect(words(log('contact', 'Called, spoke to them'))).toBe(
      'Ant rang. Spoke to them.'
    );
    expect(words(log('contact', 'Called, no answer'))).toBe(
      'Ant rang. No answer.'
    );
    expect(words(log('contact', 'Offer sent: £215,000'))).toBe(
      'Ant sent our offer: £215,000.'
    );
    expect(words(log('contact', 'Offer sent'))).toBe('Ant sent our offer.');
    expect(log('note', 'Keys are with a friend')).toMatchObject({
      text: 'Keys are with a friend',
      who: 'Ant',
    });
    expect(words(log('seen'))).toBe('Ant: no reply needed.');
    expect(words(log('contact', 'Seller rang the text number'))).toBe(
      'They rang the Kept number.'
    );
  });

  it('reads the time out of a booked call', () => {
    expect(
      words(log('call_booked', 'They booked a call: 2026-12-22T14:00:00.000Z'))
    ).toBe('They booked a call: Tue 22 Dec, 2pm.');
    expect(
      words(log('call_booked', 'They moved their call: 2026-12-23T10:30:00Z'))
    ).toBe('They moved their call: Wed 23 Dec, 10:30am.');
    expect(words(log('call_booked', 'They booked a call'))).toBe(
      'They booked a call.'
    );
  });

  it('shows why a card was closed, without saying it twice', () => {
    expect(words(log('lost_reason', 'Lost: No reply'))).toBe(
      'Closed: No reply.'
    );
  });

  it('leaves out what is not between us and them', () => {
    // The text itself is already in the thread.
    expect(log('contact', 'Text sent')).toBeNull();
    expect(log('status_change', 'Moved from New to Talking')).toBeNull();
    expect(log('valuation', 'Valued')).toBeNull();
  });

  it('shows a message from their tracking page as their words', () => {
    expect(log('seller_message', 'Is Friday still OK?')).toMatchObject({
      kind: 'message',
      ours: false,
      via: 'page',
      who: 'Hazel',
      text: 'Is Friday still OK?',
    });
  });
});

describe('the thread', () => {
  const now = at(21, 9);

  it('is oldest first, with a line for each day', () => {
    const items = [
      textMessage(text({ id: 'late', createdAt: at(21, 8) }), names),
      gmailMessage(gmail(), names, null),
      textMessage(text({ id: 'mid' }), names),
      textMessage(text({ id: 'old', createdAt: at(14, 8) }), names),
    ];
    const days = threadDays(items, now);
    expect(days.map((d) => [d.title, d.items.map((i) => i.id)])).toEqual([
      ['Monday 14 December', ['old']],
      ['Yesterday', ['g1', 'mid']],
      ['Today', ['late']],
    ]);
  });

  it('prints an email’s subject only when it changes', () => {
    const items = [
      gmailMessage(gmail({ id: '1', subject: 'Your home' }), names, null),
      gmailMessage(
        gmail({ id: '2', subject: 'RE: Re: Your home', sentAt: at(20, 10) }),
        names,
        null
      ),
      gmailMessage(
        gmail({ id: '3', subject: 'Keys', sentAt: at(20, 11) }),
        names,
        null
      ),
    ];
    const subjects = threadDays(items, now)
      .flatMap((d) => d.items)
      .map((i) => (i.kind === 'message' ? i.subject : null));
    expect(subjects).toEqual(['Your home', null, 'Keys']);
  });
});

describe('answering the way they wrote', () => {
  it('goes by their newest message, not a solicitor’s or our own', () => {
    const email = gmailMessage(gmail(), names, null);
    const texted = textMessage(text(), names);
    const solicitor = gmailMessage(
      gmail({ fromEmail: 'jane@law.example', sentAt: at(20, 18) }),
      names,
      null
    );
    const ours = gmailMessage(
      gmail({
        direction: 'outbound',
        toEmails: ['hazel@example.com'],
        sentAt: at(20, 19),
      }),
      names,
      null
    );
    expect(lastWayIn([email, texted, solicitor, ours])).toBe('text');
    expect(lastWayIn([email, solicitor])).toBe('email');
    expect(lastWayIn([solicitor, ours])).toBeNull();
  });
});

describe('a run of messages', () => {
  const first = textMessage(text(), names);
  const next = (over: Partial<TextRow>) =>
    textMessage(text({ id: 't2', createdAt: at(20, 15, 12), ...over }), names);

  it('needs one name and time, not one each', () => {
    expect(carriesOn(next({}), first)).toBe(true);
    expect(carriesOn(first, undefined)).toBe(false);
  });

  it('starts again for somebody else, another way, or later on', () => {
    expect(
      carriesOn(next({ direction: 'outbound', author: 'person' }), first)
    ).toBe(false);
    expect(carriesOn(next({ createdAt: at(20, 15, 40) }), first)).toBe(false);
    const email = gmailMessage(gmail({ sentAt: at(20, 15, 11) }), names, null);
    expect(carriesOn(email, first)).toBe(false);
  });

  it('never hides that one did not arrive', () => {
    const ours = { direction: 'outbound', author: 'person', status: 'sent' };
    const lost = textMessage(text({ ...ours, status: 'failed' }), names);
    expect(carriesOn(next(ours), lost)).toBe(false);
  });
});

describe('what we have sent', () => {
  it('is our messages and our notes, newest last', () => {
    const mine = textMessage(
      text({ id: 'mine', direction: 'outbound', author: 'person', body: 'Hi' }),
      names
    );
    const note = log('note', 'Keys are with a friend');
    const items = [textMessage(text(), names), mine, note, log('seen')].filter(
      (i): i is ThreadItem => i !== null
    );
    expect(ourLatest(items)).toEqual([
      { id: 'mine', text: 'Hi' },
      { id: 'l1', text: 'Keys are with a friend' },
    ]);
  });
});
