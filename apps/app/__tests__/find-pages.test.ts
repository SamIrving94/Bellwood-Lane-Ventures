import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { matchPages } from '../app/(authenticated)/components/find/pages';

const APP = join(__dirname, '../app');

/** Every name in the menu and at the top of a page until 26 Dec 2026. */
const BEFORE: [name: string, now: string][] = [
  ['Home', '/'],
  ['Pipeline', '/pipeline'],
  ['Inbox', '/inbox'],
  ['Scout', '/leads'],
  ['Auctions', '/auctions'],
  ['Deep appraisals', '/appraisals'],
  ['Batch', '/batch'],
  ['Email log', '/deals/email-log'],
  ['Field network', '/network'],
  ['Book', '/book'],
  ['Investors', '/investors'],
  ['Investor feed', '/investors'],
  ['Research', '/research'],
  ['WhatsApp Intake', '/intake'],
  ['Marketing', '/marketing'],
  ['Marketing report', '/reports/marketing'],
  ['Enquiry log', '/quotes'],
  ['Outreach', '/outreach'],
  ['Contacts', '/outreach?tab=people'],
  ['Documents', '/documents'],
  ['Action Centre', '/actions'],
  ['Lost & done', '/pipeline?tab=archive'],
  ['Numbers', '/pipeline?tab=numbers'],
  ['Not now', '/pipeline?tab=notnow'],
  ['Calibration', '/leads/calibration'],
  ['Tune the lead scorer', '/leads/scorer-config'],
  ['Tune offer policy', '/deals/offer-config'],
  ['Valuation method', '/settings/valuation'],
  ['AVM accuracy', '/appraisals/backtest'],
  ['AI models', '/settings/ai'],
  ['LLM usage', '/settings/ai'],
  ['Scouting', '/settings/scouting'],
  ['Phone app', '/settings/phone'],
  ['Text number', '/settings/text-number'],
  ['Booking', '/settings/booking'],
  ['Messages', '/settings/messages'],
  ['Google', '/settings/google'],
  ['Marketing access', '/settings/marketing-access'],
  ['Settings', '/settings'],
  ['Launch', '/launch'],
  ['Strategy', '/strategy'],
  ['Guide', '/guide'],
  ['Changelog', '/changelog'],
];

const first = (typed: string) => matchPages(typed)[0];

describe('pages in the Find box', () => {
  it.each(BEFORE)('"%s" still finds its page', (name, now) => {
    expect(first(name)?.url).toBe(now);
    const path = now.split('?')[0];
    const file = join(path, 'page.tsx');
    expect(
      ['(authenticated)', '(marketing-view)'].some((group) =>
        existsSync(join(APP, group, file))
      )
    ).toBe(true);
  });

  it('says so when a page has a new name', () => {
    expect(first('batch')).toMatchObject({
      title: 'Value a list',
      hint: 'It was called “Batch”.',
    });
    expect(first('contacts').hint).toBe('It was called “Contacts”.');
    // The name it has now needs no explaining.
    expect(first('value a list').hint).not.toContain('was called');
    expect(first('appraisals').hint).not.toContain('was called');
  });

  it('knows what is on a page by the words people use for it', () => {
    for (const typed of ['password', 'my account', 'sign out', 'log out']) {
      expect(first(typed)?.url).toBe('/settings/account');
    }
    for (const typed of ['dark', 'dark mode', 'light', 'theme']) {
      expect(first(typed)?.url).toBe('/settings');
    }
  });

  it('takes a name as people type it', () => {
    expect(first('lost and done').url).toBe('/pipeline?tab=archive');
    expect(first('to-do').url).toBe('/actions');
    expect(first('todo').url).toBe('/actions');
    expect(first("what's new").url).toBe('/changelog');
    expect(first('whats’ new').url).toBe('/changelog');
    expect(first('ACTION cen').url).toBe('/actions');
  });

  it.each([
    ['help', '/guide'],
    ['leads', '/leads'],
    ['deals', '/pipeline'],
    ['twilio', '/settings/text-number'],
    ['calendly', '/settings/booking'],
    ['avm', '/appraisals/backtest'],
    ['trades', '/network'],
    ['holds', '/outreach'],
    ['quotes', '/quotes'],
    ['calendar', '/coming-up'],
  ])('knows what people mean by "%s"', (typed, url) => {
    expect(matchPages(typed).map((p) => p.url)).toContain(url);
  });

  it('puts a name before what a page is for', () => {
    expect(first('book').title).toBe('Homes we bought');
    expect(matchPages('book')[1].title).toBe('Booking a call');
    expect(first('inbox').title).toBe('Inbox');
  });

  it('finds nothing for nothing', () => {
    expect(matchPages('')).toEqual([]);
    expect(matchPages("  '")).toEqual([]);
    expect(matchPages('zzz')).toEqual([]);
  });
});
