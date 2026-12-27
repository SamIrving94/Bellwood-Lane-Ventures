// @vitest-environment node
/**
 * One seller, one enquiry, however often the browser sends it: the real
 * routes against a small pretend table.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = {
  id: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  status: string;
  createdAt: Date;
};
const db = vi.hoisted(() => ({
  rows: new Map<string, Row>(),
  counted: 0,
  blind: false,
}));

vi.mock('@repo/database', () => ({
  database: {
    quoteRequest: {
      findUnique: ({ where }: { where: { id: string } }) => {
        if (db.blind) {
          db.blind = false;
          return Promise.reject(new Error('too slow'));
        }
        return Promise.resolve(db.rows.get(where.id) ?? null);
      },
      create: ({ data }: { data: Row }) => {
        const id = data.id ?? `ours_${db.rows.size}`;
        if (db.rows.has(id)) {
          return Promise.reject(
            Object.assign(new Error('taken'), { code: 'P2002' })
          );
        }
        db.rows.set(id, { ...data, id, createdAt: new Date() });
        return Promise.resolve({ id });
      },
      update: ({ where, data }: { where: { id: string }; data: Row }) => {
        const row = db.rows.get(where.id);
        if (!row) {
          return Promise.reject(new Error('no such row'));
        }
        db.rows.set(where.id, { ...row, ...data });
        return Promise.resolve({ id: where.id });
      },
    },
    quoteRequestSource: { create: () => Promise.resolve({}) },
    rateLimitCounter: {
      upsert: ({ create }: { create: { bucket: string } }) => {
        db.counted += create.bucket === 'quote:email' ? 1 : 0;
        return Promise.resolve({ count: 1 });
      },
    },
  },
}));
vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  after: vi.fn(),
}));
const told = vi.hoisted(() => ({ times: 0 }));
vi.mock('@repo/deal-updates', () => ({
  recordDealUpdate: () => {
    told.times += 1;
    return Promise.resolve({ trackUrl: 'https://kept.test/track/t1' });
  },
  ensureTrackToken: () => Promise.resolve({ token: 't1' }),
  getWebOrigin: () => 'https://kept.test',
}));
vi.mock('@repo/calendly/settings', () => ({
  getSellerBookingLink: () => Promise.resolve(null),
}));

const ID = '0b9f3c1e-5d0a-4c55-9a57-2f6d0c6b7e11';
const seller = {
  contactName: 'Jane Example',
  contactEmail: 'jane@example.com',
  contactPhone: '07700 900123',
  situation: 'relocation',
  startedQuoteId: ID,
};
const home = {
  address: '12 Example Road, AB12 3CD',
  postcode: 'AB12 3CD',
  propertyType: 'terraced_house',
  role: 'seller',
};
const post = async (path: 'quote' | 'quote/start', body: unknown) => {
  const { POST } =
    path === 'quote'
      ? await import('@/app/api/quote/route')
      : await import('@/app/api/quote/start/route');
  const res = await POST(
    new Request(`http://localhost/api/${path}`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  );
  return { status: res.status, json: await res.json() };
};
const only = () => {
  expect(db.rows.size).toBe(1);
  return db.rows.get(ID) as Row;
};

beforeEach(() => {
  db.rows.clear();
  db.counted = 0;
  db.blind = false;
  told.times = 0;
});

describe('the first step', () => {
  it('sent twice makes one enquiry, and counts once', async () => {
    await post('quote/start', seller);
    const again = await post('quote/start', seller);
    expect(again.json).toEqual({ quoteId: ID });
    only();
    expect(db.counted).toBe(1);
  });

  it('puts a wrong number and email right on the same enquiry', async () => {
    await post('quote/start', seller);
    await post('quote/start', {
      ...seller,
      contactPhone: '07700 900999',
      contactEmail: 'jane.right@example.com',
    });
    expect(only()).toMatchObject({
      contactPhone: '07700 900999',
      contactEmail: 'jane.right@example.com',
    });
    // A new address on it is counted, or one row could mail anybody.
    expect(db.counted).toBe(2);
  });

  it('turning up late never undoes a finished enquiry', async () => {
    await post('quote', { ...seller, ...home });
    await post('quote/start', { ...seller, contactPhone: '07700 900999' });
    expect(only()).toMatchObject({
      address: home.address,
      contactPhone: '07700 900123',
    });
  });
});

describe('the finished form', () => {
  it('fills in the enquiry the first step made', async () => {
    await post('quote/start', seller);
    const res = await post('quote', { ...seller, ...home });
    expect(res.json.quoteId).toBe(ID);
    expect(only().address).toBe(home.address);
    expect(db.counted).toBe(1);
  });

  it('sent again after a lost reply gives the same answer, once', async () => {
    const first = await post('quote', { ...seller, ...home });
    const again = await post('quote', { ...seller, ...home });
    expect(again.json).toEqual(first.json);
    only();
    expect(told.times).toBe(1);
  });

  it('keeps the property when the first step lands at the same moment', async () => {
    await post('quote/start', seller);
    db.blind = true;
    const res = await post('quote', { ...seller, ...home });
    expect(res.status).toBe(200);
    expect(only().address).toBe(home.address);
  });

  it('saves a second home as a second enquiry', async () => {
    await post('quote', { ...seller, ...home });
    await post('quote', {
      ...seller,
      ...home,
      address: '9 Other Street, AB12 3CD',
    });
    expect(db.rows.size).toBe(2);
  });

  it('does not take over a row by an id somebody could guess', async () => {
    const { startedQuoteId: _, ...noId } = seller;
    await post('quote/start', noId);
    const [guess] = [...db.rows.keys()];
    await post('quote', {
      ...seller,
      ...home,
      contactEmail: 'other@example.com',
      startedQuoteId: guess,
    });
    expect(db.rows.get(guess)?.contactEmail).toBe('jane@example.com');
    expect(db.rows.size).toBe(2);
  });
});
