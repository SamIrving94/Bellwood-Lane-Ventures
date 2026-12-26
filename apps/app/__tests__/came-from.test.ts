import { describe, expect, it } from 'vitest';
import { wayBack } from '../app/(authenticated)/components/came-from';
import { remember } from '../app/(authenticated)/components/person/remember';

const LOG = { title: 'Enquiry log', url: '/quotes' };
const here = '/quotes/q1';

const from = (before: string | null, up = LOG) => wayBack(up, { here, before });

describe('the way back from a page', () => {
  it('goes up when nobody can say what was before', () => {
    expect(from(null)).toBe(LOG);
  });

  it('keeps the page it belongs to, with its search', () => {
    const scout = { title: 'Scout', url: '/leads?town=CR0' };
    expect(from('/leads', scout)).toBe(scout);
  });

  it('names the page they came from', () => {
    expect(from('/actions')).toEqual({ title: 'To do', url: '/actions' });
    expect(from('/')).toEqual({ title: 'Home', url: '/' });
  });

  it('names the seller they came from, by first name', () => {
    remember('d1', { name: 'Mr John Smith' });
    expect(from('/deals/d1')).toEqual({ title: 'John', url: '/deals/d1' });
    expect(from('/inbox/seller/d1').title).toBe('John');
  });

  it('uses the whole name for somebody with no first name', () => {
    remember('d2', { name: 'Hartley Lettings Ltd' });
    expect(from('/deals/d2').title).toBe('Hartley Lettings Ltd');
  });

  it('goes up from a page that has no name to give', () => {
    expect(from('/deals/never-seen')).toBe(LOG);
    expect(from('/sign-in')).toBe(LOG);
    expect(from('/leads/some-home')).toBe(LOG);
  });

  it('never points at the page they are on', () => {
    expect(from(here)).toBe(LOG);
  });
});
