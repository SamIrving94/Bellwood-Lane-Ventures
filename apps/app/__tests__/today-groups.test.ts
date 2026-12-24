import { describe, expect, it } from 'vitest';
import {
  type TodayAction,
  groupTodayActions,
  todayGroup,
} from '../lib/today-groups';

const action = (over: Partial<TodayAction>): TodayAction => ({
  type: 'general',
  priority: 'medium',
  agent: 'system',
  createdAt: new Date('2026-12-20T09:00:00Z'),
  metadata: null,
  ...over,
});

describe('todayGroup', () => {
  it('keeps a seller email out of the app warnings', () => {
    expect(
      todayGroup(action({ metadata: { sourceType: 'email_inbound' } }))
    ).toBe('sellers');
    expect(todayGroup(action({ metadata: { sourceType: 'deal_email' } }))).toBe(
      'sellers'
    );
    expect(todayGroup(action({}))).toBe('app');
  });

  it('sorts shared "general" items by who raised them', () => {
    expect(todayGroup(action({ agent: 'liaison' }))).toBe('sellers');
    expect(todayGroup(action({ agent: 'marketer' }))).toBe('marketing');
    expect(todayGroup(action({ agent: 'scout' }))).toBe('leads');
  });

  it('shows a type it does not know under app updates', () => {
    expect(
      todayGroup(action({ type: 'brand_new' as TodayAction['type'] }))
    ).toBe('app');
  });
});

describe('groupTodayActions', () => {
  it('loses no item, skips empty groups, puts the most urgent first', () => {
    const groups = groupTodayActions([
      action({ type: 'review_leads', priority: 'high' }),
      action({ type: 'review_leads', priority: 'critical' }),
      action({ type: 'approve_blog_draft' }),
      action({}),
    ]);
    expect(groups.map((g) => [g.key, g.items.length, g.urgent])).toEqual([
      ['leads', 2, 1],
      ['marketing', 1, 0],
      ['app', 1, 0],
    ]);
    expect(groups[0]?.items[0]?.priority).toBe('critical');
  });
});
