import { describe, expect, it, vi } from 'vitest';

// email-templates only needs the DealUpdateKind type; stub the client so no
// database connection is attempted.
vi.mock('@repo/database', () => ({}));

import { renderUpdateEmail } from '../email-templates';

const base = {
  title: 'Update',
  trackUrl: null,
  property: { address: '12 Elm Road', postcode: 'M14 5AB' },
  offer: { offerPence: 150_000_00, completionDays: 21 },
};

describe('renderUpdateEmail — no figure before a person sends the offer', () => {
  it('never shows the figure on the acknowledgement', () => {
    const { html, text } = renderUpdateEmail({
      ...base,
      kind: 'quote_requested',
    });
    expect(html).not.toContain('150,000');
    expect(text).not.toContain('150,000');
  });

  it('never repeats the figure on a note or a decline', () => {
    for (const kind of ['note', 'offer_declined', 'delay'] as const) {
      const { html } = renderUpdateEmail({ ...base, kind });
      expect(html).not.toContain('150,000');
    }
  });

  it('shows it once a person has sent the offer', () => {
    expect(renderUpdateEmail({ ...base, kind: 'offer_sent' }).html).toContain(
      '£150,000'
    );
    expect(
      renderUpdateEmail({
        ...base,
        kind: 'offer_accepted',
        offerSentByPerson: true,
      }).html
    ).toContain('£150,000');
  });

  it('never shows the internal estimate on an acceptance when no offer was sent', () => {
    // 20 Dec 2026: "Mark accepted" on a quote with no sent offer would have
    // emailed the seller the engine's estimate.
    for (const offerSentByPerson of [undefined, false]) {
      const { html, text } = renderUpdateEmail({
        ...base,
        kind: 'offer_accepted',
        offerSentByPerson,
      });
      expect(html).not.toContain('150,000');
      expect(text).not.toContain('150,000');
    }
  });
});

describe('renderUpdateEmail — footer speaks as Kept', () => {
  it('leads with the Kept name and domain, naming the entity as a trading name', () => {
    const { html, text } = renderUpdateEmail({
      ...base,
      kind: 'quote_requested',
    });
    expect(html).toContain('wearekept.co.uk');
    expect(html).toContain('Kept is the trading name of');
    expect(text).toContain('wearekept.co.uk');
  });
});

describe('renderUpdateEmail — book a call button', () => {
  const booking = {
    url: 'https://calendar.app.google/abc?utm_content=q1',
    hostName: 'Ant',
  };

  it('offers the booking page on the acknowledgement', () => {
    const { html, text } = renderUpdateEmail({
      ...base,
      kind: 'quote_requested',
      booking,
    });
    expect(html).toContain('Book a call with Ant');
    expect(html).toContain('https://calendar.app.google/abc?utm_content=q1');
    expect(text).toContain('Book a call with Ant: https://calendar.app.google');
  });

  it('says just "Book a call" with no name set', () => {
    const { html } = renderUpdateEmail({
      ...base,
      kind: 'quote_requested',
      booking: { ...booking, hostName: null },
    });
    expect(html).toContain('Book a call &rarr;');
  });

  it('shows no button without a booking page, or with a non-https one', () => {
    expect(
      renderUpdateEmail({ ...base, kind: 'quote_requested' }).html
    ).not.toContain('Book a call');
    expect(
      renderUpdateEmail({
        ...base,
        kind: 'quote_requested',
        booking: { url: 'javascript:alert(1)', hostName: 'Ant' },
      }).html
    ).not.toContain('Book a call');
  });
});
