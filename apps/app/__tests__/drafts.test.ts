import { describe, expect, it } from 'vitest';
import { mailtoUrl } from '../lib/deal-email-view';
import { notBeforeWords, readDraft } from '../lib/drafts';

/** The shapes are the ones the marketing jobs store (apps/api/app/cron). */
describe('readDraft', () => {
  it('reads an email to a firm, with another way to send it', () => {
    const draft = readDraft('approve_outreach_draft', {
      firm: { name: 'Finch and Co', phone: '02079460123', email: null },
      email: {
        subject: 'Homes that have stuck',
        bodyPlainText: 'Hello,\n\nHi',
      },
      linkedInDm: { openingHook: 'I saw your board.', bodyPlainText: 'Hello' },
    });
    expect(draft.kind).toBe('email');
    expect(draft.email).toEqual({
      to: null,
      subject: 'Homes that have stuck',
      body: 'Hello,\n\nHi',
    });
    expect(draft.instead?.text).toBe('I saw your board.\n\nHello');
    expect(draft.firm.phone).toBe('02079460123');
  });

  it('does not say the opening line twice', () => {
    const draft = readDraft('approve_outreach_draft', {
      email: { subject: 'x', bodyPlainText: 'y' },
      linkedInDm: {
        openingHook: 'I saw your board.',
        bodyPlainText: 'I saw your board. Could we talk?',
      },
    });
    expect(draft.instead?.text).toBe('I saw your board. Could we talk?');
  });

  it('gives every line of an advert its own piece', () => {
    const { pieces, checks } = readDraft('approve_paid_ad_copy', {
      headlines: [{ text: 'Your buyer pulled out', angle: 'their_situation' }],
      bodies: [{ text: 'We view every home.' }],
      complianceNotes: ['Check the timing'],
    });
    expect(pieces).toEqual([
      {
        label: 'Headline 1',
        text: 'Your buyer pulled out',
        hint: 'their situation',
      },
      { label: 'Main words 1', text: 'We view every home.', hint: undefined },
    ]);
    expect(checks).toEqual(['Check the timing']);
  });

  it('writes hashtags one way, and says when a post may name somebody', () => {
    const { pieces, checks } = readDraft('approve_ig_post', {
      caption: 'A home sold.',
      hashtags: ['#probate', 'uk property'],
      anonymisationCheck: { postcodeAreaOnly: true, noVendorName: false },
    });
    expect(pieces[0]?.text).toBe('A home sold.\n\n#probate #ukproperty');
    expect(checks).toEqual(['It may name the seller.']);
  });

  it('waits a month before writing about a sale', () => {
    const draft = readDraft('approve_case_study', {
      starterCaption: 'Three brothers.',
      publishNotBefore: '2027-01-20T10:00:00.000Z',
    });
    const now = new Date('2026-12-26T10:00:00Z');
    expect(notBeforeWords(draft.notBefore as Date, now)).toMatch(
      /^Not before 20 Jan/
    );
  });

  it('holds nothing when there is nothing to hold, and never throws', () => {
    for (const odd of [null, undefined, 'x', [], { topics: 'no' }]) {
      expect(readDraft('approve_linkedin_post', odd).pieces).toEqual([]);
      expect(readDraft('approve_outreach_draft', odd).email).toBeNull();
    }
  });
});

describe('mailtoUrl', () => {
  it('carries the words, and works with nobody to send it to', () => {
    expect(
      mailtoUrl({ to: 'jo@example.com', subject: 'A & B', body: 'Hi\nJo' })
    ).toBe('mailto:jo@example.com?subject=A%20%26%20B&body=Hi%0D%0AJo');
    expect(mailtoUrl({ to: null, subject: 'x' })).toBe('mailto:?subject=x');
  });
});
