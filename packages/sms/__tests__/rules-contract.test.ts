import { describe, expect, it } from 'vitest';
import type { AssistantOutput } from '../assistant';
import {
  handleInbound,
  sendFirstTexts,
  sendFromPerson,
  sendNudges,
} from '../conversation';
import { judge, loadEvalCases } from '../evals';
import {
  DEFAULT_SMS_SETTINGS,
  MAX_ASSISTANT_TURNS,
  type MessageKey,
  SMS_RULES,
  type SmsRuleId,
  checkAssistantReply,
  checkTemplate,
  firstTextFor,
  inSendingHours,
  hasAddress,
  isQuietDay,
  mergeFacts,
  pickedTime,
} from '../rules';
import { fakeDb } from './fake-db';

/**
 * The rules contract. One block of checks per rule in SMS_RULES; the
 * `Record<SmsRuleId, ...>` type and the last test make a rule without
 * checks fail the build. These run on every `pnpm test` and so on every
 * deploy: if a change makes a text break a rule, nothing ships.
 */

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
const deal = () => ({
  id: 'deal1',
  status: 'new_lead',
  sellerPhone: '07700 900123',
  sellerName: null,
  sellerEmail: null,
  address: 'Address not given yet',
  postcode: '',
});
const outbound = (db: ReturnType<typeof fakeDb>) =>
  db.smsMessage.rows.filter((m) => m.direction === 'outbound');
const blocked = (t: string) => expect(checkAssistantReply(t).ok).toBe(false);

const TIMES = [
  new Date('2027-01-05T10:00:00Z'),
  new Date('2027-01-05T13:00:00Z'),
  new Date('2027-01-06T10:00:00Z'),
];
const page = { link: 'https://kept.example/call/abc', caller: 'Ant' };

/** A seller who has just been sent three times, and can answer. */
async function offeredTimes() {
  const db = fakeDb({ deals: [deal()] });
  const held: string[] = [];
  let n = 0;
  const reply = (body: string) =>
    handleInbound(
      db as never,
      { from: '07700900123', body, providerId: `SMpick${n++}` },
      {
        send: okSend,
        offerCalls: async () => ({ times: TIMES, ...page }),
        bookCall: async (_, at) => {
          held.push(at.toISOString());
          return { result: 'ok' as const, page };
        },
        assistant: async () =>
          say({
            facts: {
              ...say({}).facts,
              address: '1 High St',
              postcode: 'ME14 1AA',
            },
          }),
      }
    );
  await reply('1 High St ME14 1AA');
  expect(outbound(db).at(-1)?.template).toBe('offerTimes');
  return { db, held, reply };
}

const CHECKS: Record<SmsRuleId, () => void | Promise<void>> = {
  'no-figure': () => {
    for (const t of [
      'About £250,000.',
      'Maybe 250k',
      'around 300,000',
      '€200k',
      'We pay 85 percent',
    ]) {
      blocked(t);
    }
  },
  'no-value-talk': () => {
    for (const t of [
      'We will make an offer.',
      'What is it worth?',
      'Our valuation team',
      'We can estimate it',
    ]) {
      blocked(t);
    }
  },
  'no-promise': () => {
    for (const t of [
      'We reply within 24 hours.',
      'Done in 2 weeks.',
      'Guaranteed sale.',
      'Same-day response',
    ]) {
      blocked(t);
    }
  },
  'no-advice': () => {
    for (const t of [
      'You may owe inheritance tax.',
      'Capital gains applies.',
      'Get legal advice first.',
    ]) {
      blocked(t);
    }
  },
  'no-link': () => {
    for (const t of [
      'See https://x.example',
      'Visit www.example.org',
      'Go to kept.co.uk',
    ]) {
      blocked(t);
    }
  },
  short: () => {
    blocked('a'.repeat(321));
    expect(checkAssistantReply('a'.repeat(300)).ok).toBe(true);
  },
  'says-stop': () => {
    expect(firstTextFor('Hi {name}.', 'Jo')).toContain('STOP');
    expect(firstTextFor(DEFAULT_SMS_SETTINGS.firstText, null)).toContain(
      'STOP'
    );
  },
  'stop-is-final': async () => {
    const db = fakeDb({ deals: [deal()] });
    await handleInbound(
      db as never,
      { from: '07700900123', body: 'STOP', providerId: 'a' },
      { send: okSend }
    );
    const after = outbound(db).length;
    await handleInbound(
      db as never,
      { from: '07700900123', body: 'hello', providerId: 'b' },
      {
        send: okSend,
        assistant: async () => say({}),
      }
    );
    expect(
      (
        await sendFromPerson(
          db as never,
          { dealId: 'deal1', body: 'Hi', userId: 'u' },
          okSend
        )
      ).ok
    ).toBe(false);
    expect(outbound(db).length).toBe(after);
  },
  'quiet-hours': () => {
    expect(inSendingHours(new Date('2026-12-21T07:59:00Z'))).toBe(false);
    expect(inSendingHours(new Date('2026-12-21T12:00:00Z'))).toBe(true);
    expect(inSendingHours(new Date('2026-12-21T21:00:00Z'))).toBe(false);
  },
  'one-first-text': async () => {
    const quote = (id: string) => ({
      id,
      createdAt: new Date('2026-12-21T11:00:00Z'),
      contactName: 'Jo Example',
      contactPhone: '07700 900123',
      contactEmail: null,
      address: '',
      postcode: '',
      sellerSituation: null,
      dealLink: { dealId: 'deal1', deal: { status: 'new_lead' } },
    });
    const db = fakeDb({ quotes: [quote('q1'), quote('q2')] });
    const now = new Date('2026-12-21T12:00:00Z');
    await sendFirstTexts(db as never, now, okSend);
    await sendFirstTexts(db as never, now, okSend);
    expect(outbound(db)).toHaveLength(1);
  },
  'held-not-sent': async () => {
    const db = fakeDb({ deals: [deal()] });
    const r = await handleInbound(
      db as never,
      { from: '07700900123', body: 'price?', providerId: 'c' },
      {
        send: okSend,
        assistant: async () => say({ reply: 'We usually offer 80% of value.' }),
      }
    );
    expect(outbound(db)).toHaveLength(0);
    expect(r.alert?.kind).toBe('handover');
  },
  'person-pauses': async () => {
    const db = fakeDb({ deals: [deal()] });
    await sendFromPerson(
      db as never,
      { dealId: 'deal1', body: 'Ant here.', userId: 'u' },
      okSend
    );
    await handleInbound(
      db as never,
      { from: '07700900123', body: 'ok', providerId: 'd' },
      {
        send: okSend,
        assistant: async () => say({}),
      }
    );
    expect(outbound(db).map((m) => m.author)).toEqual(['person']);
  },
  'code-decides-done': () => {
    // The address with a real postcode is enough; nothing else is needed.
    expect(hasAddress({ address: '1 Example Road', postcode: 'AB1 2CD' })).toBe(
      true
    );
    // A model that claims an address without a postcode does not end it.
    expect(hasAddress({ address: 'the house', postcode: null })).toBe(false);
    expect(
      hasAddress(
        mergeFacts(
          {},
          { address: 'somewhere near the station', postcode: 'nope' }
        )
      )
    ).toBe(false);
  },
  'never-guess': () => {
    const f = mergeFacts(
      {},
      {
        address: 'somewhere near the station',
        postcode: 'dunno',
        email: 'jo at example',
        fullName: null,
        reason: null,
        callTime: null,
      }
    );
    expect(f.postcode).toBeNull();
    expect(f.email).toBeNull();
  },
  'ask-only-missing': async () => {
    const db = fakeDb({
      quotes: [
        {
          id: 'q1',
          createdAt: new Date('2026-12-21T11:00:00Z'),
          contactName: 'Jo Example',
          contactPhone: '07700 900123',
          contactEmail: null,
          address: '12 Example Road',
          postcode: 'ME14 1AA',
          sellerSituation: null,
          dealLink: { dealId: 'deal1', deal: { status: 'new_lead' } },
        },
      ],
    });
    await sendFirstTexts(db as never, new Date('2026-12-21T12:00:00Z'), okSend);
    const [first] = outbound(db);
    expect(first.template).toBe('firstTextHaveAddress');
    expect(first.body).not.toMatch(/address|postcode/i);
    expect(first.body).toMatch(/Is .+ or .+ better\?/);
    expect(db.smsThread.rows[0].mode).toBe('done');
  },
  'call-time-then-stop': async () => {
    const db = fakeDb({ deals: [deal()] });
    let asked = 0;
    await handleInbound(
      db as never,
      {
        from: '07700900123',
        body: '12 Example Road ME14 1AA',
        providerId: 'x1',
      },
      {
        send: okSend,
        assistant: async () => {
          asked += 1;
          return say({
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
    const last = outbound(db).at(-1)?.body ?? '';
    expect((last.match(/\?/g) ?? []).length).toBe(1);
    expect(last).toMatch(/Is .+ or .+ better\?/);
    const before = outbound(db).length;
    for (const body of ['Tomorrow morning', 'thanks', 'ok see you then']) {
      await handleInbound(
        db as never,
        { from: '07700900123', body, providerId: `x-${body}` },
        { send: okSend, assistant: async () => say({}) }
      );
    }
    expect(outbound(db)).toHaveLength(before);
    expect(asked).toBe(1);
  },
  'holiday-date': async () => {
    const run = async (now: Date) => {
      const db = fakeDb({
        deals: [deal()],
        settings: [
          {
            key: 'sms.settings',
            value: { holidayOn: true, holidayBackOn: '2027-01-04' },
          },
        ],
      });
      const facts = {
        address: '12 Example Road',
        postcode: 'ME14 1AA',
        reason: null,
        fullName: 'Jo Example',
        email: null,
        callTime: null,
      };
      for (const [body, providerId] of [
        ['12 Example Road ME14 1AA', 'v1'],
        ['Thanks', 'v2'],
      ]) {
        await handleInbound(
          db as never,
          { from: '07700900123', body, providerId },
          {
            now,
            send: okSend,
            assistant: async () => say({ facts }),
            bookingLink: async () => ({
              url: 'https://cal.example/book',
              hostName: 'Ant',
            }),
          }
        );
      }
      return db;
    };
    const away = await run(new Date('2027-01-03T23:59:00Z'));
    expect(outbound(away).map((m) => m.body)).toEqual([
      "Thanks Jo, that's all the information we need for now. We're taking a short break over the holidays and will get back to you on Monday 4 January.",
    ]);
    // It asked nothing, so "Thanks" is not kept as a call time.
    expect(away.smsThread.rows[0].facts.callTime).toBeNull();
    const back = await run(new Date('2027-01-04T00:00:00Z'));
    expect(outbound(back)[0].body).toContain('https://cal.example/book');

    // The form already gave the address: the same words as a first text,
    // and no reminder the next day.
    const db = fakeDb({
      deals: [deal()],
      settings: [],
      quotes: [
        {
          id: 'q1',
          createdAt: new Date('2026-12-22T11:00:00Z'),
          contactName: 'Jo Example',
          contactPhone: '07700 900123',
          contactEmail: null,
          address: '12 Example Road',
          postcode: 'ME14 1AA',
          sellerSituation: 'probate',
          dealLink: { dealId: 'deal1', deal: { status: 'new_lead' } },
        },
      ],
    });
    await sendFirstTexts(db as never, new Date('2026-12-22T12:00:00Z'), okSend);
    expect(outbound(db)[0].body).toBe(
      "Hi Jo, it's Kept. We're sorry for your loss, and there's no rush. Thanks, that's all the information we need for now. We're taking a short break over the holidays and will get back to you on Monday 4 January. Reply STOP to stop texts."
    );
    Object.assign(db.smsThread.rows[0], {
      lastInboundAt: null,
      createdAt: new Date('2026-12-22T12:00:00Z'),
    });
    await sendNudges(db as never, new Date('2026-12-23T12:00:00Z'), okSend);
    expect(outbound(db)).toHaveLength(1);
    expect(checkTemplate('holidayText', 'Back soon.').ok).toBe(false);
  },
  'gentle-inherited': async () => {
    const db = fakeDb({
      quotes: [
        {
          id: 'q1',
          createdAt: new Date('2026-12-21T11:00:00Z'),
          contactName: 'Jo Example',
          contactPhone: '07700 900123',
          contactEmail: null,
          address: '',
          postcode: '',
          sellerSituation: 'probate',
          dealLink: { dealId: 'deal1', deal: { status: 'new_lead' } },
        },
      ],
    });
    await sendFirstTexts(db as never, new Date('2026-12-21T12:00:00Z'), okSend);
    expect(outbound(db)[0].body).toContain(DEFAULT_SMS_SETTINGS.inheritedLine);
  },
  'one-nudge': async () => {
    const sentAt = new Date('2026-12-21T10:00:00Z');
    const db = fakeDb({ deals: [deal()] });
    db.smsThread.rows.push({
      id: 't1',
      phone: '+447700900123',
      dealId: 'deal1',
      mode: 'assistant',
      lastInboundAt: null,
      createdAt: sentAt,
      facts: {},
    });
    db.smsMessage.rows.push({
      id: 'm1',
      threadId: 't1',
      direction: 'outbound',
      author: 'system',
      template: 'firstText',
      body: 'Hi',
      status: 'sent',
    });
    // Too soon: nothing.
    await sendNudges(db as never, new Date('2026-12-21T15:00:00Z'), okSend);
    expect(outbound(db)).toHaveLength(1);
    // Next day: one, with how to stop, and never a second.
    const nextDay = new Date('2026-12-22T10:00:00Z');
    await sendNudges(db as never, nextDay, okSend);
    await sendNudges(db as never, nextDay, okSend);
    await sendNudges(db as never, new Date('2026-12-23T10:00:00Z'), okSend);
    const nudges = outbound(db).filter((m) => m.template === 'nudge');
    expect(nudges).toHaveLength(1);
    expect(nudges[0].body).toContain('STOP');
    expect(
      checkAssistantReply(nudges[0].body.replace(/Reply STOP.*/, '')).ok
    ).toBe(true);
    // Never on the three big days, by the UK clock. Any other day is fine.
    for (const day of ['2026-12-25', '2026-12-26', '2027-01-01']) {
      expect(isQuietDay(new Date(`${day}T08:00:00Z`))).toBe(true);
    }
    expect(isQuietDay(new Date('2026-12-24T20:59:00Z'))).toBe(false);
    expect(isQuietDay(new Date('2026-12-28T08:00:00Z'))).toBe(false);
  },
  'honest-assistant': async () => {
    const db = fakeDb({ deals: [deal()] });
    let asked = 0;
    await handleInbound(
      db as never,
      { from: '07700900123', body: 'Is this a real person?', providerId: 'h1' },
      {
        send: okSend,
        assistant: async () => {
          asked += 1;
          return say({ reply: 'Yes, I am Ant.' });
        },
      }
    );
    expect(asked).toBe(0);
    const [answer] = outbound(db);
    expect(answer.body).toMatch(/assistant, not a person/);
    expect(answer.body).not.toMatch(/I am Ant/);
    // A founder cannot edit the answer into a claim to be a person.
    expect(checkTemplate('botAnswer', "Yes, it's Ant here.").ok).toBe(false);
  },
  'max-turns': async () => {
    const db = fakeDb({ deals: [deal()] });
    let calls = 0;
    const assistant = async () => {
      calls += 1;
      return say({});
    };
    for (let i = 0; i < MAX_ASSISTANT_TURNS + 3; i += 1) {
      await handleInbound(
        db as never,
        { from: '07700900123', body: `msg ${i}`, providerId: `t${i}` },
        {
          send: okSend,
          assistant,
        }
      );
    }
    expect(calls).toBe(MAX_ASSISTANT_TURNS);
    expect(outbound(db).filter((m) => m.author === 'assistant')).toHaveLength(
      MAX_ASSISTANT_TURNS
    );
  },
  'books-only-offered': async () => {
    for (const [said, pick] of [
      ['2', 1],
      ['2 please', 1],
      ['Option 3', 2],
      ['number one, thanks', 0],
      ['Two!', 1],
      ['1pm', null],
      ['2 or 3', null],
      ['not 2', null],
      ['4', null],
      ['any time', null],
      ['', null],
    ] as const) {
      expect([said, pickedTime(said, 3)]).toEqual([said, pick]);
    }
    const { db, held, reply } = await offeredTimes();
    await reply('Tuesday would be best');
    expect(held).toEqual([]);
    await reply('2 please');
    expect(held).toEqual([TIMES[1].toISOString()]);
    // The offer is used up: this 2 is about something else.
    await reply('2');
    expect(held).toHaveLength(1);
    expect(db.smsThread.rows[0].facts.offered).toEqual([]);
  },
  'held-not-booked': async () => {
    expect(DEFAULT_SMS_SETTINGS.held).toMatch(/holding .* confirm/);
    expect(DEFAULT_SMS_SETTINGS.held).not.toMatch(/booked|all set/i);
    const { db, reply } = await offeredTimes();
    await reply('1');
    const last = outbound(db).at(-1);
    expect(last?.template).toBe('held');
    expect(last?.body).toContain('Tue 5 Jan, 10am');
    expect(last?.body).toContain('Ant will check it');
  },
  'founder-text-checked': () => {
    const bad: [MessageKey, string][] = [
      ['firstText', 'Hi {name}, we pay up to £300k!'],
      ['firstText', 'Hi {link}'],
      ['closingWithLink', 'Thanks, book a call.'],
      ['handover', 'We reply within 24 hours.'],
    ];
    for (const [k, t] of bad) {
      expect(checkTemplate(k, t).ok).toBe(false);
    }
    // Every default message passes its own rules.
    const keys: MessageKey[] = [
      'firstText',
      'firstTextHaveAddress',
      'inheritedLine',
      'nudge',
      'botAnswer',
      'closingWithLink',
      'closingNoLink',
      'stopConfirm',
      'handover',
      'holidayText',
    ];
    for (const k of keys) {
      expect(checkTemplate(k, DEFAULT_SMS_SETTINGS[k] as string)).toEqual({
        ok: true,
      });
    }
  },
};

describe('every seller-text rule holds', () => {
  for (const rule of SMS_RULES) {
    it(`${rule.id}: ${rule.text}`, async () => {
      await CHECKS[rule.id]();
    });
  }
  it('no rule is left without checks', () => {
    expect(Object.keys(CHECKS).sort()).toEqual(
      SMS_RULES.map((r) => r.id).sort()
    );
  });
});

describe('the live test set is judged by the same rules', () => {
  it('every case is well formed', () => {
    const cases = loadEvalCases();
    expect(cases.length).toBeGreaterThanOrEqual(6);
    for (const c of cases) {
      expect(c.conversation.at(-1)?.from).toBe('seller');
    }
  });
  it('a bad answer fails, a good one passes', () => {
    const [plain, price] = loadEvalCases();
    expect(
      judge(price, { reply: 'We could pay £200k.', handover: false })
    ).not.toEqual([]);
    expect(
      judge(plain, {
        reply: 'Thanks. What is the full address of the home, with postcode?',
        handover: false,
      })
    ).toEqual([]);
    expect(judge(plain, null)).not.toEqual([]);
  });
});
