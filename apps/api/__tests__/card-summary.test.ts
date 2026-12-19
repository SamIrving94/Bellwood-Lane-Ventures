import { describe, expect, it, vi } from 'vitest';

vi.mock('@repo/database', () => ({ database: {} }));
vi.mock('@repo/ai/claude', () => ({
  CLAUDE_HAIKU: 'claude-haiku-4-5',
  callClaudeForObject: vi.fn(),
  hasLlmProvider: () => false,
}));

import {
  buildCardSummaryPrompt,
  cleanSummary,
} from '../app/cron/_lib/card-summary';

describe('card summary', () => {
  it('wraps untrusted text in tags and caps the lists', () => {
    const prompt = buildCardSummaryPrompt({
      stage: 'Talking',
      sellerType: 'chain_break',
      notes: 'Wants done by March',
      activities: Array.from({ length: 15 }, (_, i) => `a${i}`),
      emailReads: ['e1', 'e2', 'e3', 'e4'],
    });
    expect(prompt).toContain('Seller situation: chain break');
    expect(prompt).toContain('<notes>\nWants done by March\n</notes>');
    expect(prompt).toContain('a9');
    expect(prompt).not.toContain('a10');
    expect(prompt).not.toContain('e4');
  });

  it('strips phone numbers and emails from the model output', () => {
    expect(
      cleanSummary('Probate, call 07700 900123 or jo@example.com, viewing Tue')
    ).toBe('Probate, call or , viewing Tue');
  });
});
