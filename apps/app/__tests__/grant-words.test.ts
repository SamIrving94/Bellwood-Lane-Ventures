import { describe, expect, it } from 'vitest';
import { isUnread, paperTitle, readGrant } from '../lib/grant-words';

const cited = (value: unknown, excerpt: string, pageIndex = 0) => ({
  value,
  citation: { pageIndex, excerpt },
});

const GRANT = {
  deceasedName: cited('Margaret Example', 'MARGARET EXAMPLE'),
  dateOfDeath: cited('2026-03-04', 'who died on 4 March 2026'),
  dateOfGrant: cited('soon', 'dated soon'),
  grantType: 'letters_of_administration',
  executors: [
    {
      name: 'Peter Example',
      address: '2 MADE UP LANE',
      citation: { pageIndex: 1, excerpt: 'PETER EXAMPLE of 2 MADE UP LANE' },
    },
    { address: 'nobody' },
  ],
  solicitorFirm: null,
  totalEstateGrossPence: cited(24_500_000, 'does not exceed £245,000'),
  totalEstateNetPence: null,
  propertyAddresses: [
    { address: '1 MADE UP ROAD', postcode: 'CT1 9ZZ', citation: {} },
  ],
  ihtPaidIndicator: cited(false, 'no tax is payable'),
  confidence: 0.9,
};

describe('a grant of probate in plain words', () => {
  it('says each thing with the words it was read from', () => {
    const grant = readGrant(GRANT);
    expect(grant.kind).toBe('Letters of administration');
    expect(grant.sure).toBe(true);
    expect(grant.estate).toEqual([
      {
        label: 'Who died',
        value: 'Margaret Example',
        from: 'Page 1: “MARGARET EXAMPLE”',
      },
      {
        label: 'Died',
        value: '4 March 2026',
        from: 'Page 1: “who died on 4 March 2026”',
      },
      // A date it could not make sense of is shown as it came.
      { label: 'Granted', value: 'soon', from: 'Page 1: “dated soon”' },
      {
        label: 'Worth, before debts',
        value: '£245,000',
        from: 'Page 1: “does not exceed £245,000”',
      },
      {
        label: 'Inheritance tax',
        value: 'Not paid',
        from: 'Page 1: “no tax is payable”',
      },
    ]);
    expect(grant.people).toEqual([
      {
        value: 'Peter Example',
        more: '2 Made Up Lane',
        from: 'Page 2: “PETER EXAMPLE of 2 MADE UP LANE”',
      },
    ]);
    expect(grant.homes).toEqual([
      { value: '1 Made Up Road, CT1 9ZZ', from: undefined },
    ]);
    expect(grant.missing).toEqual(['a solicitor']);
  });

  it('copes with a row that holds nothing', () => {
    const grant = readGrant(null);
    expect(grant.kind).toBeNull();
    expect(grant.sure).toBe(false);
    expect([...grant.estate, ...grant.people, ...grant.homes]).toEqual([]);
    expect(grant.missing).toHaveLength(3);
  });

  it('is called by whose estate it is, or by its file', () => {
    const paper = {
      filename: 'scan 4.pdf',
      deceasedName: ' Margaret Example ',
      primaryAddress: null,
      errorReason: null,
    };
    expect(paperTitle(paper)).toBe('Estate of Margaret Example');
    expect(isUnread(paper)).toBe(false);
    const broken = { ...paper, deceasedName: null };
    expect(paperTitle(broken)).toBe('scan 4.pdf');
    expect(isUnread(broken)).toBe(true);
    expect(isUnread({ ...paper, errorReason: 'no_api_key' })).toBe(true);
  });
});
