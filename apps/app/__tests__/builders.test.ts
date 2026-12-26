import { describe, expect, it } from 'vitest';
import {
  NO_BUILDER,
  builderDone,
  builderRow,
  builderSum,
  checkBuilder,
  covers,
  readAreas,
} from '../lib/builders';

const LEN = {
  ...NO_BUILDER,
  name: 'Len Hartley',
  email: 'Len@partners.example.com ',
};

describe('the builders who view homes for us', () => {
  it('reads the areas however they are typed', () => {
    expect(readAreas('se15, SE22 br1;ct1/dn31')).toEqual({
      areas: ['SE15', 'SE22', 'BR1', 'CT1', 'DN31'],
      wrong: [],
    });
    expect(readAreas('SE15 4AA, W1A 1AA, se15, SE')).toEqual({
      areas: ['SE15', 'W1A', 'SE'],
      wrong: [],
    });
    expect(readAreas('Kent, SE15 ')).toEqual({
      areas: ['SE15'],
      wrong: ['KENT'],
    });
    expect(readAreas('  ')).toEqual({ areas: [], wrong: [] });
  });

  it('knows who is local', () => {
    expect(covers(['SE15'], 'SE15')).toBe(true);
    expect(covers(['SE15'], 'SE1')).toBe(false);
    expect(covers(['SE'], 'SE1')).toBe(true);
    expect(covers(['S'], 'SE1')).toBe(false);
    expect(covers([], 'SE1')).toBe(false);
  });

  it('says what is wrong, by the box', () => {
    expect(checkBuilder(LEN)).toEqual({});
    expect(checkBuilder(NO_BUILDER)).toEqual({
      name: 'Who are they?',
      email: 'We need this to send them the form for each viewing.',
    });
    expect(
      checkBuilder({ ...LEN, email: 'len@', phone: '12', areas: 'BR1, Kent' })
    ).toEqual({
      email: 'That does not look like an email address.',
      phone: 'That is not a whole phone number.',
      areas:
        '“kent” is not the start of a postcode. Try SE15, or SE for all of it.',
    });
  });

  it('stores it tidy, and an empty box as nothing', () => {
    expect(
      builderRow({
        ...LEN,
        name: ` ${LEN.name.replace(' ', '  ')} `,
        phone: '07700 900301',
        areas: 'br1 br1',
      })
    ).toEqual({
      name: 'Len Hartley',
      email: 'len@partners.example.com',
      phone: '07700900301',
      background: null,
      postcodeAreas: ['BR1'],
      notes: null,
    });
  });

  it('counts in words', () => {
    expect(builderDone({ viewings: 1, jobs: 2 })).toBe('1 viewing, 2 jobs');
    expect(builderDone({ viewings: 0, jobs: 0 })).toBeNull();
    const b = { ...LEN, id: '1', viewings: 0, jobs: 0 };
    expect(builderSum([])).toBeNull();
    expect(builderSum([{ ...b, working: false }])).toBe(
      'Nobody is taking work just now.'
    );
    expect(
      builderSum([
        { ...b, working: true, areas: 'BR1, SE13' },
        { ...b, working: true, areas: 'BR1' },
        { ...b, working: false, areas: 'DA1' },
      ])
    ).toBe('2 taking work, covering 2 areas.');
    expect(builderSum([{ ...b, working: true }])).toBe('1 taking work.');
  });
});
