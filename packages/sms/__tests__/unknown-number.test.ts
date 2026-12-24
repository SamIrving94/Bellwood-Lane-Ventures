import { describe, expect, it } from 'vitest';
import { handleInbound, sendFromPerson } from '../conversation';
import { fileNumber, hideNumber, sellerFromNumber } from '../unknown-number';
import { fakeDb } from './fake-db';

/**
 * A text from a number on no card (founder, 24 Dec 2026). A person says whose
 * it is; code never guesses. Every number here is made up.
 */

const STRANGER = '+447700900456';

const okSend = async () => ({
  ok: true as const,
  providerId: `SM${Math.random()}`,
  status: 'queued',
});

const card = (over: Record<string, unknown> = {}) => ({
  id: 'deal1',
  status: 'new_lead',
  sellerPhone: '07700 900123',
  sellerName: 'Fiona Gale',
  sellerEmail: null,
  address: '19 Juniper Court',
  postcode: 'CR2 0AA',
  ...over,
});

type Fake = ReturnType<typeof fakeDb>;

/**
 * The assistant has nothing to say, so a person takes it. Always passed in:
 * the machine that builds the live site has a real AI key, and a test must
 * never use it.
 */
const quiet = async () => null;

let sms = 0;
const texts = (db: Fake, body: string, now?: Date) =>
  handleInbound(
    db as never,
    { from: STRANGER, body, providerId: `SM-in-${++sms}` },
    { send: okSend, assistant: quiet, now }
  );

const actions = (db: Fake) => db.dealActivity.rows.map((a) => a.action);

describe('saying whose it is', () => {
  it('puts their texts on the card and keeps the number already there', async () => {
    const db = fakeDb({ deals: [card()] });
    const { threadId, dealId } = await texts(db, 'It is Fiona, new phone');
    expect(dealId).toBeNull();
    await fileNumber(db as never, { threadId, dealId: 'deal1', userId: 'u' });
    expect(db.smsThread.rows[0].dealId).toBe('deal1');
    expect(db.smsMessage.rows.every((m) => m.dealId === 'deal1')).toBe(true);
    expect(db.deal.rows[0].sellerPhone).toBe('07700 900123');
    // They have been in touch, so they are not New any more.
    expect(db.deal.rows[0].status).toBe('contacted');
  });

  it('fills in the number on a card that has none', async () => {
    const db = fakeDb({ deals: [card({ sellerPhone: null })] });
    const { threadId } = await texts(db, 'Hello');
    await fileNumber(db as never, { threadId, dealId: 'deal1', userId: 'u' });
    expect(db.deal.rows[0].sellerPhone).toBe(STRANGER);
  });

  it('is not an answer: they are still waiting for one', async () => {
    const db = fakeDb({ deals: [card()] });
    const { threadId } = await texts(db, 'Can you ring me?');
    await fileNumber(db as never, { threadId, dealId: 'deal1', userId: 'u' });
    // `contact` is what counts as a person having dealt with them.
    expect(actions(db)).toContain('texts_filed');
    expect(actions(db)).not.toContain('contact');
  });

  it('carries over an answer one of us had already sent', async () => {
    const db = fakeDb({ deals: [card()] });
    const { threadId } = await texts(
      db,
      'Can you ring me?',
      new Date(Date.now() - 60_000)
    );
    await sendFromPerson(
      db as never,
      { threadId, body: 'Of course. Who is this?', userId: 'ant' },
      okSend
    );
    await fileNumber(db as never, { threadId, dealId: 'deal1', userId: 'sam' });
    const contact = db.dealActivity.rows.find((a) => a.action === 'contact');
    expect(contact).toMatchObject({ detail: 'Text sent', userId: 'ant' });
  });

  it('will not move a conversation that is already on a card', async () => {
    const db = fakeDb({ deals: [card(), card({ id: 'deal2' })] });
    const { threadId } = await texts(db, 'Hello');
    await fileNumber(db as never, { threadId, dealId: 'deal1', userId: 'u' });
    await expect(
      fileNumber(db as never, { threadId, dealId: 'deal2', userId: 'u' })
    ).rejects.toThrow('already put this number on a card');
    expect(db.smsThread.rows[0].dealId).toBe('deal1');
  });

  it('leaves the number unknown when the card has gone', async () => {
    const db = fakeDb();
    const { threadId } = await texts(db, 'Hello');
    await expect(
      fileNumber(db as never, { threadId, dealId: 'gone', userId: 'u' })
    ).rejects.toThrow('That card is gone.');
    expect(db.smsThread.rows[0].dealId ?? null).toBeNull();
  });
});

describe('a new seller', () => {
  it('gets a card at Talking, with their number and their texts', async () => {
    const db = fakeDb();
    const { threadId } = await texts(db, 'Do you buy flats?');
    const dealId = await sellerFromNumber(db as never, {
      threadId,
      name: ' Rosa ',
      userId: 'u',
    });
    expect(db.deal.rows[0]).toMatchObject({
      id: dealId,
      status: 'contacted',
      source: 'manual',
      sellerName: 'Rosa',
      sellerPhone: STRANGER,
    });
    expect(db.smsThread.rows[0].dealId).toBe(dealId);
  });
});

describe('not a seller', () => {
  it('is hidden, and comes back by itself if they text again', async () => {
    const db = fakeDb();
    const { threadId } = await texts(db, 'Parcel at your door');
    await hideNumber(db as never, { threadId, hide: true });
    expect(db.smsThread.rows[0].mode).toBe('ignored');
    expect(db.smsMessage.rows).toHaveLength(1);
    await texts(db, 'Actually, I want to sell my house');
    expect(db.smsThread.rows[0].mode).toBe('person');
  });

  it('can be undone', async () => {
    const db = fakeDb();
    const { threadId } = await texts(db, 'Hello');
    await hideNumber(db as never, { threadId, hide: true });
    await hideNumber(db as never, { threadId, hide: false });
    expect(db.smsThread.rows[0].mode).toBe('person');
  });

  it('never loses a STOP: hiding and undoing cannot start texts again', async () => {
    const db = fakeDb();
    const { threadId } = await texts(db, 'STOP');
    expect(db.smsThread.rows[0].mode).toBe('opted_out');
    const send = async () => {
      const r = await sendFromPerson(
        db as never,
        { threadId, body: 'Hi', userId: 'u' },
        okSend
      );
      return r.ok;
    };
    await hideNumber(db as never, { threadId, hide: true });
    expect(await send()).toBe(false);
    await hideNumber(db as never, { threadId, hide: false });
    expect(db.smsThread.rows[0].mode).toBe('opted_out');
    expect(await send()).toBe(false);
    await hideNumber(db as never, { threadId, hide: true });
    await texts(db, 'hello?');
    expect(db.smsThread.rows[0].mode).toBe('opted_out');
    expect(await send()).toBe(false);
  });
});
