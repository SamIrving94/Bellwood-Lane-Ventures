import { describe, expect, it } from 'vitest';
import { allowedPath } from '../lib/ask/pages';
import { type ModelAnswer, checkAnswer } from '../lib/ask/plan';
import { buildAskPrompt, scrub } from '../lib/ask/prompt';
import { quickAnswer } from '../lib/ask/quick';
import { readUkTime } from '../lib/uk-time';

const ID = 'cmabc12345xyz';
const cards = new Map([[ID, 'Margaret, SE9']]);
const now = new Date('2026-12-20T14:00:00Z');

const blank: ModelAnswer = {
  reply: 'Here you go.',
  openPath: null,
  openNow: false,
  cardIds: [],
  actions: [],
  view: {
    type: null,
    measure: null,
    groupBy: null,
    splitBySource: null,
    chart: null,
    days: null,
  },
};

describe('allowedPath', () => {
  it('opens listed pages and cards the model was shown', () => {
    const ids = new Set([ID]);
    expect(allowedPath('/pipeline', ids)).toBe('/pipeline');
    expect(allowedPath('/pipeline/', ids)).toBe('/pipeline');
    expect(allowedPath('/pipeline?tab=lost', ids)).toBe('/pipeline');
    expect(allowedPath(`/deals/${ID}`, ids)).toBe(`/deals/${ID}`);
  });
  it('drops made-up pages, other cards and other sites', () => {
    const ids = new Set([ID]);
    expect(allowedPath('/deals/someoneelse123', ids)).toBeNull();
    expect(allowedPath('/admin/secret', ids)).toBeNull();
    expect(allowedPath('https://evil.example', ids)).toBeNull();
    expect(allowedPath('//evil.example', ids)).toBeNull();
    expect(allowedPath(null, ids)).toBeNull();
  });
});

describe('checkAnswer', () => {
  it('keeps only cards it was shown', () => {
    const a = checkAnswer({ ...blank, cardIds: [ID, 'nope', ID] }, cards, now);
    expect(a.cardIds).toEqual([ID]);
  });

  it('turns actions into labelled suggestions', () => {
    const a = checkAnswer(
      {
        ...blank,
        actions: [
          {
            type: 'move_stage',
            dealId: ID,
            stage: 'contacted',
            at: null,
            note: null,
            answered: null,
          },
          {
            type: 'next_step',
            dealId: ID,
            stage: null,
            at: '2026-12-22T10:00:00',
            note: 'Call back',
            answered: null,
          },
          {
            type: 'log_call',
            dealId: ID,
            stage: null,
            at: null,
            note: null,
            answered: false,
          },
        ],
      },
      cards,
      now
    );
    expect(a.proposals.map((p) => p.label)).toEqual([
      'Move Margaret, SE9 to Talking',
      'Margaret, SE9: next step Tue 22 Dec, 10:00, Call back',
      'Log a call with Margaret, SE9: no answer',
    ]);
  });

  it('never more than three, never on an unknown card, never in the past', () => {
    const move = {
      type: 'move_stage' as const,
      dealId: ID,
      stage: 'valuation' as const,
      at: null,
      note: null,
      answered: null,
    };
    const a = checkAnswer(
      {
        ...blank,
        actions: [
          { ...move, dealId: 'unknown' },
          {
            type: 'next_step',
            dealId: ID,
            stage: null,
            at: '2026-12-01T10:00:00',
            note: null,
            answered: null,
          },
          move,
          move,
          move,
          move,
        ],
      },
      cards,
      now
    );
    expect(a.proposals).toHaveLength(3);
    expect(a.proposals.every((p) => p.type === 'move_stage')).toBe(true);
  });

  it('opens only allowed paths, and names them', () => {
    expect(
      checkAnswer(
        { ...blank, openPath: '/pipeline', openNow: true },
        cards,
        now
      ).open
    ).toEqual({
      path: '/pipeline',
      name: 'Pipeline',
      now: true,
    });
    expect(
      checkAnswer({ ...blank, openPath: `/deals/${ID}` }, cards, now).open?.name
    ).toBe('Margaret, SE9');
    expect(
      checkAnswer({ ...blank, openPath: '/made-up' }, cards, now).open
    ).toBeNull();
  });

  it('never shows an empty reply', () => {
    expect(checkAnswer({ ...blank, reply: '  ' }, cards, now).reply).toMatch(
      /did not get that/
    );
  });
});

describe('readUkTime', () => {
  it('reads a bare time as UK time, in winter and in summer', () => {
    expect(readUkTime('2026-12-22T10:00:00')?.toISOString()).toBe(
      '2026-12-22T10:00:00.000Z'
    );
    expect(readUkTime('2026-07-01T10:00:00')?.toISOString()).toBe(
      '2026-07-01T09:00:00.000Z'
    );
  });
  it('keeps an explicit zone', () => {
    expect(readUkTime('2026-07-01T10:00:00Z')?.toISOString()).toBe(
      '2026-07-01T10:00:00.000Z'
    );
  });
  it('rejects nonsense', () => {
    expect(readUkTime('next tuesday')).toBeNull();
  });
});

describe('quickAnswer', () => {
  it('opens a page with no model call', () => {
    expect(quickAnswer('pipeline')?.open?.path).toBe('/pipeline');
    expect(quickAnswer('Open the pipeline')?.open?.path).toBe('/pipeline');
    expect(quickAnswer('take me to settings')?.open?.path).toBe('/settings');
    expect(quickAnswer('show me scout')?.open?.path).toBe('/leads');
  });
  it('leaves real questions to the model', () => {
    expect(quickAnswer('who should I call today?')).toBeNull();
    expect(quickAnswer('move Margaret to talking')).toBeNull();
  });
});

describe('buildAskPrompt', () => {
  it('never carries a phone number or an email address', () => {
    const prompt = buildAskPrompt({
      now,
      founderName: 'Sam',
      cards: [
        {
          id: ID,
          name: 'Margaret, SE9',
          sellerName: 'Margaret Smith',
          address: '1 High St',
          postcode: 'SE9 1AB',
          stageName: 'New',
          stageEnteredAt: now,
          createdAt: now,
          nextStepAt: null,
          nextStepNote: 'Ring 07700 900123 or margaret@example.com',
          read: null,
        },
      ],
      history: [{ role: 'founder', text: 'her number is 07700900123' }],
      question: 'email jane@example.com',
    });
    expect(prompt).not.toMatch(/07700/);
    expect(prompt).not.toMatch(/@example\.com/);
    expect(prompt).toContain(`id=${ID}`);
  });
  it('scrub leaves dates and postcodes alone', () => {
    expect(scrub('Call 22 Dec at 10:00, SE9 1AB')).toBe(
      'Call 22 Dec at 10:00, SE9 1AB'
    );
  });
});
