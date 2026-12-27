import { describe, expect, it } from 'vitest';
import type { AssistantOutput } from '../assistant';
import {
  handleInbound,
  sendFirstTexts,
  sendFromPerson,
  sendNudges,
  textCallAnswer,
} from '../conversation';
import { isFromUs, yesOrNo } from '../host';
import { fakeDb } from './fake-db';

const deal = {
  id: 'deal1',
  status: 'new_lead',
  sellerPhone: '07700 900123',
  sellerName: null,
  sellerEmail: null,
  address: 'Address not given yet',
  postcode: '',
};

const okSend = async () => ({
  ok: true as const,
  providerId: `SM${Math.random()}`,
  status: 'queued',
});

const say = (o: Partial<AssistantOutput>): AssistantOutput => ({
  reply: 'Thanks. Why are you thinking of selling?',
  facts: {
    address: null,
    postcode: null,
    reason: null,
    fullName: null,
    email: null,
    callTime: null,
  },
  handover: false,
  handoverReason: null,
  ...o,
});

const sent = (db: ReturnType<typeof fakeDb>) =>
  db.smsMessage.rows.filter((m) => m.direction === 'outbound');

describe('a seller texts us', () => {
  it('stores it, moves the card to Talking, and the assistant answers', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    const r = await handleInbound(
      db as never,
      {
        from: '+447700900123',
        body: 'Hi, yes I got your text',
        providerId: 'SMin1',
      },
      {
        send: okSend,
        assistant: async () =>
          say({ reply: 'Thanks. What is the full address, with postcode?' }),
      }
    );
    expect(r.dealId).toBe('deal1');
    expect(db.deal.rows[0].status).toBe('contacted');
    expect(sent(db).map((m) => m.author)).toEqual(['assistant']);
  });

  it('never sends a reply that breaks a rule, and hands over', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    const r = await handleInbound(
      db as never,
      { from: '07700900123', body: 'what will you pay?', providerId: 'SMin2' },
      {
        send: okSend,
        assistant: async () => say({ reply: 'Around £200,000 I expect.' }),
      }
    );
    expect(sent(db)).toHaveLength(0);
    expect(r.alert).toEqual({
      kind: 'handover',
      reason: "The assistant's reply was held back: mentions a figure.",
    });
    expect(db.smsThread.rows[0].mode).toBe('person');
  });

  it('on STOP, confirms once and never texts again', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    await handleInbound(
      db as never,
      { from: '07700900123', body: 'STOP', providerId: 'SMin3' },
      { send: okSend }
    );
    expect(db.smsThread.rows[0].mode).toBe('opted_out');
    expect(sent(db)).toHaveLength(1);
    await handleInbound(
      db as never,
      { from: '07700900123', body: 'hello?', providerId: 'SMin4' },
      {
        send: okSend,
        assistant: async () => say({}),
      }
    );
    expect(sent(db)).toHaveLength(1);
    const r = await sendFromPerson(
      db as never,
      { dealId: 'deal1', body: 'Hi', userId: 'u' },
      okSend
    );
    expect(r.ok).toBe(false);
  });

  it('stops asking once the address is in, and hands over', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    let asked = 0;
    const r = await handleInbound(
      db as never,
      {
        from: '07700900123',
        body: '12 Example Road ME14 1AA',
        providerId: 'SMaddr',
      },
      {
        send: okSend,
        bookingLink: async () => null,
        assistant: async () => {
          asked += 1;
          // The model would ask another question: code does not send it.
          return say({
            reply: 'Thanks! And why are you selling?',
            facts: {
              address: '12 Example Road',
              postcode: 'ME14 1AA',
              reason: null,
              fullName: null,
              email: null,
              callTime: null,
            },
          });
        },
      }
    );
    expect(asked).toBe(1);
    expect(db.deal.rows[0].postcode).toBe('ME14 1AA');
    expect(r.alert).toEqual({ kind: 'ready_to_call' });
    const last = sent(db).at(-1)?.body ?? '';
    expect(last).not.toContain('why are you selling');
    expect(last).toContain('Someone from Kept will call you.');
    expect(last).toMatch(/Is .+ or .+ better\?/);
    expect(db.smsThread.rows[0].mode).toBe('done');
    // Their answer to the call-time question is kept for the card, and gets
    // no automatic reply.
    const before = sent(db).length;
    await handleInbound(
      db as never,
      { from: '07700900123', body: 'Tomorrow morning', providerId: 'SMaddr2' },
      { send: okSend, assistant: async () => say({ reply: 'Hi' }) }
    );
    expect(sent(db)).toHaveLength(before);
    expect(db.smsThread.rows[0].facts.callTime).toBe('Tomorrow morning');
  });

  it('sends the booking link once the address is in', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    const r = await handleInbound(
      db as never,
      { from: '07700900123', body: 'Tuesday 10am works', providerId: 'SMin5' },
      {
        send: okSend,
        bookingLink: async () => ({
          url: 'https://cal.example/book',
          hostName: 'Ant',
        }),
        assistant: async () =>
          say({
            facts: {
              address: '12 Example Road',
              postcode: 'ME14 1AA',
              reason: 'Probate',
              fullName: 'Jo Example',
              email: null,
              callTime: 'Tuesday 10am',
            },
          }),
      }
    );
    expect(r.alert).toEqual({ kind: 'ready_to_call' });
    expect(sent(db).at(-1)?.body).toContain('https://cal.example/book');
    expect(db.smsThread.rows[0].mode).toBe('done');
  });

  it('a Twilio retry of the same text is stored once', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    const input = { from: '07700900123', body: 'hi', providerId: 'SMdup' };
    await handleInbound(db as never, input, {
      send: okSend,
      assistant: async () => say({}),
    });
    await handleInbound(db as never, input, {
      send: okSend,
      assistant: async () => say({}),
    });
    expect(
      db.smsMessage.rows.filter((m) => m.direction === 'inbound')
    ).toHaveLength(1);
    expect(sent(db)).toHaveLength(1);
  });

  it('a text the database will not take is an error, not a repeat', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    db.smsMessage.create = () =>
      Promise.reject(new Error('the database is down'));
    await expect(
      handleInbound(
        db as never,
        { from: '07700900123', body: 'Please call me', providerId: 'SMlost' },
        { send: okSend }
      )
    ).rejects.toThrow('the database is down');
  });

  it('a founder texting from the card pauses the assistant', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    await handleInbound(
      db as never,
      { from: '07700900123', body: 'hi', providerId: 'SMa' },
      { send: okSend, assistant: async () => say({}) }
    );
    await sendFromPerson(
      db as never,
      { dealId: 'deal1', body: 'Ant here, I will call at 4.', userId: 'u' },
      okSend
    );
    expect(db.smsThread.rows[0].mode).toBe('person');
    const r = await handleInbound(
      db as never,
      { from: '07700900123', body: 'ok', providerId: 'SMb' },
      {
        send: okSend,
        assistant: async () => say({}),
      }
    );
    expect(r.alert).toEqual({ kind: 'replied' });
    expect(sent(db).map((m) => m.author)).toEqual(['assistant', 'person']);
  });
});

describe('a founder answering in the thread', () => {
  it('replies to the number they wrote from, not the one on the card', async () => {
    // They texted from a second phone, filed on their card by a person.
    const db = fakeDb({ deals: [{ ...deal }] });
    await handleInbound(
      db as never,
      { from: '07700900456', body: 'It is my other phone', providerId: 'SMx' },
      { send: okSend, assistant: async () => say({}) }
    );
    const thread = db.smsThread.rows[0];
    const to: string[] = [];
    const r = await sendFromPerson(
      db as never,
      { threadId: thread.id, body: 'Got it, thanks.', userId: 'u' },
      (phone) => {
        to.push(phone);
        return okSend();
      }
    );
    expect(r.ok).toBe(true);
    expect(to).toEqual(['+447700900456']);
    expect(thread.mode).toBe('person');
  });

  it('says so when the conversation is gone', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    const r = await sendFromPerson(
      db as never,
      { threadId: 'nope', body: 'Hi', userId: 'u' },
      okSend
    );
    expect(r).toEqual({ ok: false, error: 'That conversation is gone.' });
  });
});

describe('the first text', () => {
  const quote = (over: Record<string, unknown> = {}) => ({
    id: 'q1',
    createdAt: new Date('2026-12-21T09:55:00Z'),
    contactName: 'Jo Example',
    contactPhone: '07700 900123',
    contactEmail: 'jo@example.com',
    address: 'Address not given yet',
    postcode: '',
    sellerSituation: null,
    dealLink: { dealId: 'deal1', deal: { status: 'new_lead' } },
    ...over,
  });
  const at10am = new Date('2026-12-21T10:00:00Z');

  it('goes once per number, and says how to stop', async () => {
    const db = fakeDb({ quotes: [quote(), quote({ id: 'q2' })] });
    const r = await sendFirstTexts(db as never, at10am, okSend);
    expect(r.sent).toBe(1);
    expect(sent(db)[0].body).toMatch(/^Hi Jo, it's Kept\./);
    expect(sent(db)[0].body).toContain('STOP');
    const again = await sendFirstTexts(db as never, at10am, okSend);
    expect(again.sent).toBe(0);
  });

  it('reaches a seller who left the first 0 off their mobile', async () => {
    // 25 Dec 2026: this seller got no text at all.
    const db = fakeDb({ quotes: [quote({ contactPhone: '7700 900123' })] });
    const to: string[] = [];
    const send = (phone: string) => {
      to.push(phone);
      return okSend();
    };
    await sendFirstTexts(db as never, at10am, send);
    await sendFirstTexts(db as never, at10am, send);
    expect(to).toEqual(['+447700900123']);
  });

  it('waits for 8am, skips landlines and cards already moved on', async () => {
    const db = fakeDb({
      quotes: [
        quote({ id: 'a', contactPhone: '01622 123456' }),
        quote({
          id: 'b',
          contactPhone: '07700 900999',
          dealLink: { dealId: 'd2', deal: { status: 'contacted' } },
        }),
      ],
    });
    expect(
      (
        await sendFirstTexts(
          db as never,
          new Date('2026-12-21T22:00:00Z'),
          okSend
        )
      ).skipped
    ).toBe('quiet hours');
    expect((await sendFirstTexts(db as never, at10am, okSend)).sent).toBe(0);
  });

  it('sends nothing when switched off', async () => {
    const db = fakeDb({
      quotes: [quote()],
      settings: [{ key: 'sms.settings', value: { autoFirstText: false } }],
    });
    expect((await sendFirstTexts(db as never, at10am, okSend)).skipped).toBe(
      'switched off'
    );
  });
});

describe('the next-day reminder', () => {
  const dueForOne = (
    textedAt = '2027-01-11T18:00:00Z',
    over: Parameters<typeof fakeDb>[0] = {}
  ) => {
    const db = fakeDb({ deals: [deal], ...over });
    db.smsThread.rows.push({
      id: 't1',
      phone: '+447700900123',
      dealId: 'deal1',
      mode: 'done',
      lastInboundAt: null,
      createdAt: new Date(textedAt),
      facts: {},
    });
    db.smsMessage.rows.push({
      id: 'm1',
      threadId: 't1',
      direction: 'outbound',
      author: 'system',
      template: 'firstText',
      status: 'sent',
    });
    return db;
  };
  const nextDay = new Date('2027-01-12T17:00:00Z');
  const reminders = (db: ReturnType<typeof fakeDb>) =>
    sent(db).filter((m) => m.template === 'nudge');

  it('never goes to someone who replied and we have no copy: it may be STOP', async () => {
    const db = dueForOne();
    const whoTexted = async () => new Set(['+447700900123']);
    await sendNudges(db as never, nextDay, okSend, whoTexted);

    expect(reminders(db)).toEqual([]);
    expect(db.smsThread.rows[0].mode).toBe('person');
    expect(db.smsThread.rows[0].handoverReason).toContain('They texted');
  });

  it('waits while Twilio cannot say, then goes', async () => {
    const db = dueForOne();
    await sendNudges(db as never, nextDay, okSend, async () => null);
    expect(reminders(db)).toEqual([]);

    await sendNudges(db as never, nextDay, okSend, async () => new Set());
    expect(reminders(db)).toHaveLength(1);
  });

  it('waits for Christmas to pass, then says the day we are back', async () => {
    // No saved settings: the holiday switch is on, back on 4 January.
    const db = dueForOne('2026-12-24T18:00:00Z', {
      deals: [{ ...deal, sellerName: 'Jo Example' }],
      settings: [],
    });
    const nobody = async () => new Set<string>();
    for (const at of ['2026-12-25T17:00:00Z', '2026-12-26T08:00:00Z']) {
      await sendNudges(db as never, new Date(at), okSend, nobody);
    }
    expect(reminders(db)).toEqual([]);

    const after = new Date('2026-12-27T08:00:00Z');
    await sendNudges(db as never, after, okSend, nobody);
    expect(reminders(db).map((m) => m.body)).toEqual([
      "Hi Jo, it's Kept again. No rush at all. If you'd still like to talk about selling, just reply here and Someone from Kept will call you. We're back on Monday 4 January. Reply STOP to stop texts.",
    ]);
  });

  it('says nothing about being away once we are back', async () => {
    const db = dueForOne(undefined, { settings: [] });
    await sendNudges(db as never, nextDay, okSend, async () => new Set());
    expect(reminders(db)).toHaveLength(1);
    expect(reminders(db)[0].body).not.toContain('back on');
  });

  it('does not ask Twilio when no reminder is due', async () => {
    let asked = 0;
    const whoTexted = async () => {
      asked += 1;
      return new Set<string>();
    };
    const db = dueForOne();
    await sendNudges(db as never, nextDay, okSend, whoTexted);
    await sendNudges(db as never, nextDay, okSend, whoTexted);
    expect(asked).toBe(1);
  });
});

describe('a call they picked', () => {
  const at = new Date('2027-01-05T14:00:00Z');
  const page = { link: 'https://kept.example/call/abc', caller: 'Ant' };
  const tell = (db: ReturnType<typeof fakeDb>, key: 'confirmed' | 'cantMake') =>
    textCallAnswer(db as never, { dealId: 'deal1', key, at, page }, okSend);

  it('starts a conversation when they booked on the website', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    await tell(db, 'confirmed');
    const [text] = sent(db);
    expect(text.body).toBe(
      'All set. Ant will call you on Tue 5 Jan, 2pm. Need to change it? https://kept.example/call/abc Reply STOP to stop texts.'
    );
  });

  it('says nothing to somebody who said STOP, or has no mobile', async () => {
    const db = fakeDb({ deals: [{ ...deal }] });
    await handleInbound(
      db as never,
      { from: '07700900123', body: 'STOP', providerId: 'SMstop' },
      { send: okSend }
    );
    await tell(db, 'cantMake');
    expect(sent(db).map((m) => m.template)).toEqual(['stopConfirm']);
    const none = fakeDb({ deals: [{ ...deal, sellerPhone: '020 7946 0000' }] });
    expect(await tell(none, 'confirmed')).toBeNull();
  });

  it('goes straight to three times when the form gave the address', async () => {
    const now = new Date('2027-01-05T09:00:00Z');
    const db = fakeDb({
      deals: [{ ...deal }],
      quotes: [
        {
          id: 'q1',
          createdAt: now,
          contactName: 'Jo Example',
          contactPhone: '07700900123',
          address: '1 High St',
          postcode: 'ME14 1AA',
          dealLink: { dealId: 'deal1', deal: { status: 'new_lead' } },
        },
      ],
    });
    await sendFirstTexts(db as never, now, okSend, async () => ({
      times: [at],
      ...page,
    }));
    expect(sent(db)[0].template).toBe('firstTextOfferTimes');
    expect(sent(db)[0].body).toContain('1. Tue 5 Jan, 2pm\nReply 1.');
    expect(sent(db)[0].body).toContain(page.link);
    expect(sent(db)[0].body).not.toMatch(/[{}]/);
    expect(db.smsThread.rows[0].facts.offered).toEqual([at.toISOString()]);
  });
});

describe('our own YES or NO', () => {
  it('is only a plain one', () => {
    expect(yesOrNo('Yes')).toBe('yes');
    expect(yesOrNo('ok!')).toBe('yes');
    expect(yesOrNo('No.')).toBe('no');
    expect(yesOrNo('Can’t')).toBe('no');
    expect(yesOrNo('yes but later')).toBeNull();
    expect(yesOrNo('STOP')).toBeNull();
  });
  it('is only from the mobile set for calls', async () => {
    const db = fakeDb({
      settings: [{ key: 'sms.calls', value: { forwardTo: '07700900999' } }],
    });
    expect(await isFromUs(db as never, '+447700900999')).toBe(true);
    expect(await isFromUs(db as never, '+447700900123')).toBe(false);
    expect(await isFromUs(fakeDb() as never, '+447700900123')).toBe(false);
  });
});
