import { describe, expect, it } from 'vitest';
import {
  type TodoLike,
  linkWords,
  movedLink,
  todoHref,
  todoLink,
  todoPlace,
} from '../lib/todo-links';

const todo = (over: Partial<TodoLike>): TodoLike => ({
  id: 't1',
  type: 'general',
  agent: 'system',
  title: 'Something',
  dealId: null,
  metadata: null,
  ...over,
});

describe('todoPlace', () => {
  it('sends each draft to the one page that deals with it', () => {
    expect(todoPlace(todo({ type: 'approve_paid_ad_copy' }))).toBe(
      '/marketing#t1'
    );
    expect(todoPlace(todo({ type: 'approve_outreach_draft' }))).toBe(
      '/outreach#t1'
    );
    expect(todoPlace(todo({ type: 'review_appraisal' }))).toBe(
      '/appraisals/t1'
    );
    expect(
      todoPlace(
        todo({
          type: 'approve_blog_draft',
          metadata: { guidePostId: 'g1', link: '/marketing/guides' },
        })
      )
    ).toBe('/marketing/guides/g1');
  });

  it('sends a check on a held email to where the email is', () => {
    expect(
      todoPlace(
        todo({
          type: 'approve_outreach_draft',
          agent: 'liaison',
          metadata: { outreachHoldId: 'h1', link: '/outreach/holds' },
        })
      )
    ).toBe('/outreach');
  });

  it('keeps anything else on the To do page', () => {
    expect(todoPlace(todo({}))).toBeNull();
    expect(todoHref(todo({}))).toBe('/actions#t1');
  });
});

describe('todoLink', () => {
  it('follows a page that has moved since the link was stored', () => {
    expect(movedLink('/outreach/holds')).toBe('/outreach');
    expect(movedLink('/contacts?type=estate_agent')).toBe(
      '/outreach?tab=people'
    );
    expect(movedLink('/leads/abc')).toBe('/leads/abc');
    expect(todoLink(todo({ metadata: { link: '/contacts' } }))).toBe(
      '/outreach?tab=people'
    );
  });

  it('falls back to the seller, then the enquiry, then the list', () => {
    expect(
      todoLink(todo({ dealId: 'd1', metadata: { quoteRequestId: 'q1' } }))
    ).toBe('/deals/d1');
    expect(todoLink(todo({ metadata: { quoteRequestId: 'q1' } }))).toBe(
      '/quotes/q1'
    );
    expect(
      todoLink(todo({ type: 'review_leads', title: 'Review 3 auction lots' }))
    ).toBe('/auctions');
    expect(todoLink(todo({ type: 'review_leads' }))).toBe('/leads');
    expect(todoLink(todo({}))).toBeNull();
  });
});

describe('linkWords', () => {
  it('says where the button goes', () => {
    expect(linkWords('/deals/d1')).toBe('Open the seller');
    expect(linkWords('/deals/email-log')).toBe('Open the email log');
    expect(linkWords('/somewhere/new')).toBe('Open it');
  });
});
