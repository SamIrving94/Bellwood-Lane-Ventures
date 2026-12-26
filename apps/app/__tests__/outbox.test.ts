import { beforeEach, describe, expect, it, vi } from 'vitest';

// Every message here is made up.
const PATH = '/inbox/seller/one';

const kept = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => kept.get(k) ?? null,
  setItem: (k: string, v: string) => kept.set(k, v),
  removeItem: (k: string) => kept.delete(k),
});
vi.stubGlobal('navigator', { onLine: true });

/** A fresh copy each time, as after closing the app and opening it again. */
async function open() {
  vi.resetModules();
  const box = await import('../app/(authenticated)/components/thread/outbox');
  const close = box.watchOutbox(() => undefined);
  return { ...box, close };
}

const words = (body: string) => ({
  to: 'Hazel',
  via: 'text' as const,
  body,
  subject: null,
});
const settled = () => new Promise((done) => setTimeout(done, 0));

beforeEach(() => kept.clear());

describe('a message on its way out', () => {
  it('shows at once, then as sent', async () => {
    const box = await open();
    let answer: (a: { ok: true }) => void = () => undefined;
    box.sendOut(
      PATH,
      words('On my way'),
      () =>
        new Promise((done) => {
          answer = done;
        }),
      []
    );
    expect(box.outboxFor(PATH)).toMatchObject([
      { body: 'On my way', state: 'sending' },
    ]);
    await settled();
    answer({ ok: true });
    await settled();
    expect(box.outboxFor(PATH)).toMatchObject([{ state: 'sent' }]);
  });

  it('stays, with the reason, when it does not go', async () => {
    const box = await open();
    box.sendOut(
      PATH,
      words('On my way'),
      () => Promise.resolve({ ok: false, error: 'They said STOP.' }),
      []
    );
    await settled();
    expect(box.outboxFor(PATH)).toMatchObject([
      { state: 'failed', error: 'They said STOP.' },
    ]);
    expect(box.firstUnsent()).toMatchObject({
      path: PATH,
      message: { to: 'Hazel', body: 'On my way' },
    });
  });

  it('says so on a second go, so nobody gets it twice', async () => {
    const box = await open();
    const send = vi.fn().mockRejectedValueOnce(new Error('gone'));
    send.mockResolvedValueOnce({ ok: true });
    box.sendOut(PATH, words('On my way'), send, []);
    await settled();
    box.sendAgain(PATH, box.outboxFor(PATH)[0], send);
    await settled();
    expect(send.mock.calls.map(([input]) => input.again)).toEqual([
      false,
      true,
    ]);
    expect(box.outboxFor(PATH)).toMatchObject([{ state: 'sent' }]);
  });

  it('is still there after the app was closed halfway', async () => {
    const before = await open();
    before.sendOut(
      PATH,
      words('On my way'),
      () => new Promise(() => undefined),
      []
    );
    const after = await open();
    expect(after.outboxFor(PATH)).toMatchObject([
      { body: 'On my way', state: 'failed' },
    ]);
  });
});

describe('when the real one arrives', () => {
  const send = () => Promise.resolve({ ok: true as const });

  it('takes the place of ours, and only once', async () => {
    const box = await open();
    box.sendOut(PATH, words('Ok'), send, []);
    box.sendOut(PATH, words('Ok'), send, []);
    const list = box.outboxFor(PATH);
    expect(box.stillOut(list, [])).toHaveLength(2);
    expect(box.stillOut(list, [{ id: '1', text: 'Ok' }])).toHaveLength(1);
    expect(
      box.stillOut(list, [
        { id: '1', text: 'Ok' },
        { id: '2', text: 'Ok' },
      ])
    ).toHaveLength(0);
  });

  it('is never mistaken for the same words from last week', async () => {
    const box = await open();
    const lastWeek = [{ id: 'old', text: 'Ok' }];
    box.sendOut(PATH, words('Ok'), send, lastWeek);
    expect(box.stillOut(box.outboxFor(PATH), lastWeek)).toHaveLength(1);
  });

  it('knows an email by its start, whatever is added to the end', async () => {
    const box = await open();
    box.sendOut(PATH, words('Hello Hazel.\n\nFriday works.'), send, []);
    const landed = [
      { id: 'e1', text: 'Hello Hazel. Friday works.\n\nAnt, Kept' },
    ];
    expect(box.stillOut(box.outboxFor(PATH), landed)).toHaveLength(0);
  });
});
