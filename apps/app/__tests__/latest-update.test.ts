import { describe, expect, it, vi } from 'vitest';

vi.mock('@repo/database', () => ({ database: {} }));
vi.mock('@repo/sms', () => ({ ukMobileE164: () => null }));

import {
  type UpdateEvent,
  latestUpdate,
  otherSender,
  theirLastWords,
  triedLine,
} from '../lib/latest-update';
import { cardFlag } from '../lib/pipeline-stages';

const at = (h: number) => new Date(Date.UTC(2026, 11, 20, h));
const text = (
  h: number,
  direction: 'inbound' | 'outbound',
  over: Partial<Extract<UpdateEvent, { kind: 'text' | 'email' }>> = {}
): UpdateEvent => ({
  kind: 'text',
  direction,
  body: 'Any news?',
  failed: false,
  auto: false,
  from: null,
  at: at(h),
  ...over,
});
const log = (
  h: number,
  action: string,
  detail: string | null = null
): UpdateEvent => ({ kind: 'log', action, detail, at: at(h) });

describe('latestUpdate', () => {
  it('quotes them when they wrote last, in any order', () => {
    expect(latestUpdate([text(10, 'inbound'), text(9, 'outbound')])).toEqual({
      text: 'They texted: “Any news?”',
      at: at(10),
    });
  });

  it('cuts a long message between two words', () => {
    const long = `${'Nothing can be signed before the middle of January. '.repeat(3)}`;
    const said = latestUpdate([text(10, 'inbound', { body: long })]).text;
    expect(said).toBe(
      'They texted: “Nothing can be signed before the middle of January. Nothing can be signed before the…”'
    );
  });

  it('says we are waiting when we wrote last', () => {
    expect(latestUpdate([text(11, 'outbound'), text(10, 'inbound')]).text).toBe(
      'We texted. No reply yet.'
    );
  });

  it('names a solicitor who wrote, so it is not taken for the seller', () => {
    const update = latestUpdate([
      text(10, 'inbound', { kind: 'email', from: 'Jane Smith' }),
    ]);
    expect(update.text).toBe('Jane Smith emailed: “Any news?”');
  });

  it('ignores the "Text sent" log line and says when one did not arrive', () => {
    const update = latestUpdate([
      text(10, 'outbound', { failed: true }),
      log(11, 'contact', 'Text sent'),
    ]);
    expect(update.text).toBe('Our text did not arrive.');
  });

  it('says what happened on a call, a booking and a note', () => {
    expect(latestUpdate([log(9, 'contact', 'Called, no answer')]).text).toBe(
      'Called, no answer.'
    );
    expect(
      latestUpdate([
        log(9, 'call_booked', 'They booked a call: 2027-01-05T14:00:00.000Z'),
      ]).text
    ).toBe('They booked a call.');
    expect(latestUpdate([log(9, 'note', 'Keys are with a friend')]).text).toBe(
      'Note: Keys are with a friend'
    );
  });

  it('says STOP plainly', () => {
    expect(latestUpdate([text(10, 'inbound', { body: 'STOP' })]).text).toBe(
      'They said STOP to texts.'
    );
  });

  it('says so when nothing has happened', () => {
    expect(latestUpdate([])).toEqual({ text: 'No contact yet.', at: null });
  });
});

describe('theirLastWords', () => {
  it('is what THEY said, even when an automatic text went back', () => {
    const words = theirLastWords([
      text(10, 'inbound', { body: 'Can you ring me today?' }),
      text(11, 'outbound', { auto: true, body: 'Thanks, when suits?' }),
    ]);
    expect(words).toEqual({
      by: 'text',
      text: '“Can you ring me today?”',
      at: at(10),
      autoReplied: true,
    });
  });

  it('does not call a person’s own answer, or one that failed, automatic', () => {
    const typed = text(11, 'outbound');
    const lost = text(12, 'outbound', { auto: true, failed: true });
    expect(
      theirLastWords([text(10, 'inbound'), typed, lost])?.autoReplied
    ).toBe(false);
  });

  it('counts a call to the Kept number and a message on their own page', () => {
    const rang = theirLastWords([
      text(9, 'inbound'),
      log(10, 'contact', 'Seller rang the text number, put through to Ant'),
    ]);
    expect(rang).toMatchObject({
      by: 'call',
      text: 'They rang the Kept number.',
    });
    expect(
      theirLastWords([log(10, 'seller_message', 'Is Friday still OK?')])
    ).toMatchObject({ by: 'form', text: '“Is Friday still OK?”' });
  });

  it('shows the email that needs an answer, not the STOP after it', () => {
    const theirs = theirLastWords([
      text(9, 'inbound', { kind: 'email', body: 'Mornings suit me.' }),
      text(10, 'inbound', { body: 'STOP' }),
    ]);
    expect(theirs?.text).toBe('“Mornings suit me.”');
    expect(theirs?.by).toBe('email');
  });

  it('has nothing to say when only we have been in touch', () => {
    expect(
      theirLastWords([
        text(10, 'outbound'),
        log(11, 'contact', 'Called, no answer'),
        log(12, 'note', 'Left a voicemail'),
      ])
    ).toBeNull();
  });
});

describe('triedLine', () => {
  it('adds up the tries since they came in, in plain words', () => {
    const tries = [
      log(8, 'contact', 'Called, no answer'),
      log(9, 'contact', 'Called, no answer'),
      log(10, 'contact', 'Called, no answer'),
      log(11, 'contact', 'Text sent'),
    ];
    expect(triedLine(tries, at(9))).toBe('Rang twice, texted once. No reply.');
    expect(triedLine([], at(9))).toBeNull();
  });
});

describe('otherSender', () => {
  const from = (fromEmail: string, fromName: string | null = null) =>
    otherSender({ fromEmail, fromName }, 'Fiona@Example.com');

  it('is null for the seller themselves, however their address is typed', () => {
    expect(from('fiona@example.com', 'Fiona Gale')).toBeNull();
  });

  it('names anyone else, and says when it was a robot', () => {
    expect(from('jane@solicitors.example', 'Jane Smith')).toBe('Jane Smith');
    expect(from('jane@solicitors.example')).toBe('jane@solicitors.example');
    expect(from('no-reply@portal.example', 'Portal')).toBe(
      'An automatic email'
    );
  });
});

describe('waiting time', () => {
  it('uses days once it is two days or more', () => {
    const now = new Date('2026-12-24T10:00:00Z');
    const flag = (h: number) =>
      cardFlag({
        status: 'new_lead',
        stageEnteredAt: new Date(now.getTime() - h * 3_600_000),
        nextStepAt: null,
        now,
      })?.text;
    expect(flag(686)).toBe('Late · 28 days waiting');
    expect(flag(30)).toBe('Late · 30h waiting');
  });
});
