import { describe, expect, it, vi } from 'vitest';
import {
  ensureDealForQuote,
  matchingCards,
  normalisePhone,
  stageForQuote,
} from '../pipeline';

describe('normalisePhone', () => {
  it('makes +44, 0044 and 07 the same number', () => {
    expect(normalisePhone('+44 7700 900123')).toBe('07700900123');
    expect(normalisePhone('0044 7700 900123')).toBe('07700900123');
    expect(normalisePhone('07700 900 123')).toBe('07700900123');
  });
  it('refuses something too short to be a phone', () => {
    expect(normalisePhone('12345')).toBeNull();
    expect(normalisePhone(null)).toBeNull();
  });
});

describe('stageForQuote', () => {
  it('starts a new enquiry at New, a talked-to seller at contacted', () => {
    expect(stageForQuote('draft')).toBe('new_lead');
    expect(stageForQuote('quoted')).toBe('contacted');
    expect(stageForQuote('accepted')).toBe('contacted');
    expect(stageForQuote('declined')).toBe('rejected');
  });
});

describe('matchingCards', () => {
  const card = (id: string, phone: string | null, email: string | null, postcode: string) => ({
    id,
    sellerPhone: phone,
    sellerEmail: email,
    postcode,
  });
  const person = { phone: '07700900123', email: 'jo@example.com', postcode: 'ME14 1AA'.replace(' ', '') };

  it('matches the same person on the same postcode', () => {
    expect(matchingCards(person, [card('a', '+447700900123', null, 'me14 1aa')])).toHaveLength(1);
  });
  it('matches when the enquiry has no postcode yet (Meta lead)', () => {
    expect(
      matchingCards({ ...person, postcode: null }, [card('a', null, 'JO@example.com', 'ME14 1AA')])
    ).toHaveLength(1);
  });
  it('does not match the same person on another property', () => {
    expect(matchingCards(person, [card('a', '07700900123', null, 'CT1 2AB')])).toHaveLength(0);
  });
  it('does not match a different person on the same postcode', () => {
    expect(matchingCards(person, [card('a', '07000000000', 'x@y.com', 'ME141AA')])).toHaveLength(0);
  });
});

function fakeDb(opts: {
  link?: { dealId: string } | null;
  candidates?: Array<{ id: string; sellerPhone: string | null; sellerEmail: string | null; postcode: string }>;
  linkCreateError?: unknown;
}) {
  const quote = {
    id: 'q1',
    source: 'meta_instant_form',
    role: 'seller',
    referralCode: null,
    firmName: null,
    contactName: 'Jo',
    contactEmail: 'jo@example.com',
    contactPhone: '07700 900123',
    address: 'No address given',
    postcode: '',
    propertyType: null,
    bedrooms: null,
    askingPricePence: null,
    sellerSituation: 'probate',
    notes: 'Wants to sell by March',
    status: 'draft',
    createdAt: new Date('2026-12-01T10:00:00Z'),
  };
  return {
    quoteDealLink: {
      findUnique: vi.fn().mockResolvedValue(opts.link ?? null),
      create: opts.linkCreateError
        ? vi.fn().mockRejectedValue(opts.linkCreateError)
        : vi.fn().mockResolvedValue({}),
    },
    quoteRequest: { findUnique: vi.fn().mockResolvedValue(quote) },
    deal: {
      findMany: vi.fn().mockResolvedValue(opts.candidates ?? []),
      create: vi.fn().mockResolvedValue({ id: 'd-new' }),
      delete: vi.fn().mockResolvedValue({}),
    },
    dealActivity: { create: vi.fn().mockResolvedValue({}) },
  };
}

describe('ensureDealForQuote', () => {
  it('does nothing when the enquiry already has a card', async () => {
    const db = fakeDb({ link: { dealId: 'd1' } });
    // biome-ignore lint/suspicious/noExplicitAny: fake client
    const r = await ensureDealForQuote(db as any, 'q1');
    expect(r).toEqual({ dealId: 'd1', outcome: 'existing' });
    expect(db.deal.create).not.toHaveBeenCalled();
  });

  it('creates a card at New, with the seller type and the clock from the enquiry', async () => {
    const db = fakeDb({});
    // biome-ignore lint/suspicious/noExplicitAny: fake client
    const r = await ensureDealForQuote(db as any, 'q1');
    expect(r).toEqual({ dealId: 'd-new', outcome: 'created' });
    const data = db.deal.create.mock.calls[0][0].data;
    expect(data.status).toBe('new_lead');
    expect(data.sellerType).toBe('probate');
    expect(data.source).toBe('intake_form');
    expect(data.stageEnteredAt).toEqual(new Date('2026-12-01T10:00:00Z'));
    expect(db.quoteDealLink.create.mock.calls[0][0].data.how).toBe('created');
  });

  it('attaches to the one open card of the same seller', async () => {
    const db = fakeDb({
      candidates: [{ id: 'd1', sellerPhone: '+447700900123', sellerEmail: null, postcode: 'ME14 1AA' }],
    });
    // biome-ignore lint/suspicious/noExplicitAny: fake client
    const r = await ensureDealForQuote(db as any, 'q1');
    expect(r).toEqual({ dealId: 'd1', outcome: 'matched' });
    expect(db.deal.create).not.toHaveBeenCalled();
  });

  it('never guesses between two cards: makes a new one and flags it', async () => {
    const db = fakeDb({
      candidates: [
        { id: 'd1', sellerPhone: '07700900123', sellerEmail: null, postcode: 'ME14 1AA' },
        { id: 'd2', sellerPhone: null, sellerEmail: 'jo@example.com', postcode: 'CT1 2AB' },
      ],
    });
    // biome-ignore lint/suspicious/noExplicitAny: fake client
    const r = await ensureDealForQuote(db as any, 'q1');
    expect(r.outcome).toBe('created');
    expect(db.deal.create.mock.calls[0][0].data.notes).toContain('Possible duplicate');
  });

  it("keeps an agent's details out of the seller fields", async () => {
    const db = fakeDb({});
    db.quoteRequest.findUnique.mockResolvedValueOnce({
      ...(await db.quoteRequest.findUnique()),
      role: 'agent',
      firmName: 'Acme Lettings',
    });
    // biome-ignore lint/suspicious/noExplicitAny: fake client
    await ensureDealForQuote(db as any, 'q1');
    const data = db.deal.create.mock.calls[0][0].data;
    expect(data.sellerEmail).toBeNull();
    expect(data.sellerPhone).toBeNull();
    expect(data.notes).toContain('Acme Lettings');
    expect(db.deal.findMany).not.toHaveBeenCalled();
  });

  it('removes its own card when it loses a race to the other caller', async () => {
    const db = fakeDb({ linkCreateError: { code: 'P2002' } });
    db.quoteDealLink.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ dealId: 'd-theirs' });
    // biome-ignore lint/suspicious/noExplicitAny: fake client
    const r = await ensureDealForQuote(db as any, 'q1');
    expect(r).toEqual({ dealId: 'd-theirs', outcome: 'existing' });
    expect(db.deal.delete).toHaveBeenCalledWith({ where: { id: 'd-new' } });
  });
});
