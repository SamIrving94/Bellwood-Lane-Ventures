import { describe, expect, it, vi } from 'vitest';

vi.mock('@repo/database', () => ({ database: {} }));
vi.mock('@repo/sms', () => ({ ukMobileE164: () => null }));

import {
  type DoNowEntry,
  type UpdateEvent,
  latestUpdate,
  repliesFirst,
} from '../lib/latest-update';
import { cardFlag } from '../lib/pipeline-stages';

const at = (h: number) => new Date(Date.UTC(2026, 11, 20, h));
const text = (h: number, direction: string, body = 'Any news?') =>
  ({
    kind: 'text',
    direction,
    body,
    failed: false,
    at: at(h),
  }) satisfies UpdateEvent;

describe('latestUpdate', () => {
  it('quotes them when they wrote last', () => {
    expect(latestUpdate([text(9, 'outbound'), text(10, 'inbound')])).toEqual({
      text: 'They texted: “Any news?”',
      at: at(10),
      needsReply: true,
    });
  });

  it('says we are waiting when we wrote last, in any order', () => {
    const u = latestUpdate([text(11, 'outbound'), text(10, 'inbound')]);
    expect(u.text).toBe('We texted. No reply yet.');
    expect(u.needsReply).toBe(false);
  });

  it('a call after their text means nobody is waiting', () => {
    const u = latestUpdate([
      text(10, 'inbound'),
      {
        kind: 'log',
        action: 'contact',
        detail: 'Called, no answer',
        at: at(12),
      },
    ]);
    expect(u).toMatchObject({ text: 'Called, no answer.', needsReply: false });
  });

  it('ignores the "Text sent" log line and says when one did not arrive', () => {
    const u = latestUpdate([
      { ...text(10, 'outbound'), failed: true },
      { kind: 'log', action: 'contact', detail: 'Text sent', at: at(11) },
    ]);
    expect(u.text).toBe('Our text did not arrive.');
  });

  it('says so when nothing has happened', () => {
    expect(latestUpdate([]).text).toBe('No contact yet.');
  });
});

describe('repliesFirst', () => {
  it('lifts sellers waiting for an answer and keeps the rest in order', () => {
    const e = (id: string, needsReply: boolean) =>
      ({
        card: { id },
        update: { text: '', at: null, needsReply },
      }) as DoNowEntry;
    expect(
      repliesFirst([e('a', false), e('b', false), e('c', true)]).map(
        (x) => x.card.id
      )
    ).toEqual(['c', 'a', 'b']);
  });
});

describe('waiting time', () => {
  it('uses days once it is two days or more', () => {
    const now = new Date('2026-12-24T10:00:00Z');
    const flag = (h: number) =>
      cardFlag({
        status: 'new_lead',
        stageEnteredAt: new Date(now.getTime() - h * 3_600_000),
        nextStepAt: null,
        now,
      })?.text;
    expect(flag(686)).toBe('Late · 28 days waiting');
    expect(flag(30)).toBe('Late · 30h waiting');
  });
});
