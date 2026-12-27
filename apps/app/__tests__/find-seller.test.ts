import { describe, expect, it, vi } from 'vitest';

vi.mock('@repo/database', () => ({ database: {} }));

import { nearOne, searchWhere, whoElse } from '../lib/find-seller';
import { wordsOf } from '../lib/near-name';

type Card = Parameters<typeof whoElse>[0];

const card = (own: Partial<Card>): Card => ({
  id: 'one',
  status: 'contacted',
  sellerName: 'Rosalind Achebe',
  sellerPhone: '07700900210',
  sellerEmail: 'rosalind@example.com',
  address: '3 Juniper Court',
  postcode: 'CR2 0AA',
  solicitorName: null,
  solicitorFirm: null,
  enquiryLinks: [],
  emails: [],
  ...own,
});

const from = (
  source: string,
  contactName: string,
  firmName: string | null
) => ({
  quoteRequest: { source, contactName, firmName },
});

describe('who it was that matched', () => {
  const sale = card({
    solicitorName: 'Gareth Tate',
    solicitorFirm: 'Marlow & Tate',
    enquiryLinks: [from('agent_quick_form', 'Jo Hartley', 'Hartley Homes')],
    emails: [{ fromName: 'Patricia Lowe' }],
  });

  it.each([
    ['gareth', 'Solicitor: Gareth Tate, Marlow & Tate'],
    ['marlow', 'Solicitor: Gareth Tate, Marlow & Tate'],
    ['Jo Hartley', 'Agent: Jo Hartley, Hartley Homes'],
    ['lowe', 'Patricia Lowe wrote to us about it'],
    // One word is the seller's, the other the solicitor's.
    ['rosalind tate', 'Solicitor: Gareth Tate, Marlow & Tate'],
  ])('says who "%s" is', (typed, said) => {
    expect(whoElse(sale, typed)).toBe(said);
  });

  it.each(['rosalind', 'juniper cr2', 'CR20AA', '0210', '07700 900210'])(
    'says nothing extra for the seller: "%s"',
    (typed) => {
      expect(whoElse(sale, typed)).toBeNull();
    }
  );

  it('says a daughter filled in the form', () => {
    const one = card({ enquiryLinks: [from('public_web', 'Ada Bell', null)] });
    expect(whoElse(one, 'ada')).toBe('Form from Ada Bell');
  });
});

describe('a name that is only near', () => {
  const near = (deal: Card, typed: string) => nearOne(deal, wordsOf(typed));

  it('finds the seller, and their solicitor after them', () => {
    const own = near(card({}), 'Rosalynd');
    const other = near(
      card({ solicitorName: 'Rosalynde Kerr' }),
      'Rosalynd Ker'
    );
    expect(own?.matched).toBeNull();
    expect(other?.matched).toBe('Solicitor: Rosalynde Kerr');
    expect(own?.off).toBeLessThan(other?.off ?? 0);
  });

  it('puts a closed sale after an open one', () => {
    const open = near(card({}), 'Rosalynd')?.off ?? 9;
    const shut = near(card({ status: 'rejected' }), 'Rosalynd')?.off ?? 0;
    expect(shut).toBeGreaterThan(open);
  });

  it('is not near anybody else', () => {
    expect(near(card({}), 'Fiona')).toBeNull();
  });
});

describe('what the database is asked', () => {
  const asked = (q: string) => JSON.stringify(searchWhere(q));

  it('finds a phone however it is spaced, with or without its first 0', () => {
    for (const q of ['07700 900210', '+44 7700 900210', '7700900210']) {
      expect(asked(q)).toContain('"sellerPhone":{"contains":"7700900210"}');
      expect(asked(q)).toContain('"sellerPhone":{"contains":"7700 900210"}');
    }
  });

  it('takes three to five digits as the end of a phone, or a house number', () => {
    expect(asked('0210')).toContain('"sellerPhone":{"endsWith":"0210"}');
    expect(asked('0210')).toContain('"address":{"contains":"0210"');
    expect(asked('14')).not.toContain('sellerPhone');
  });

  it('never matches the name on an email we wrote', () => {
    expect(asked('ant')).toContain('"direction":"inbound","fromName"');
  });

  it('takes a percent sign as a percent sign', () => {
    expect(asked('10%')).toContain(JSON.stringify('10\\%'));
  });

  it('finds a postcode typed in one piece', () => {
    expect(asked('cr20aa')).toContain('"postcode":{"contains":"cr2 0aa"');
  });
});
