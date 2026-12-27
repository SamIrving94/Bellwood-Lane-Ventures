import {
  costOf,
  dollars,
  jobName,
  jobOf,
  modelName,
  sortFailures,
  whyItFailed,
} from '@/lib/ai-jobs';
import { describe, expect, it } from 'vitest';

describe('the names of AI jobs and models', () => {
  it('says a job as a person would', () => {
    expect(jobName('sms_assistant')).toBe('Texting with sellers');
    expect(jobName('some_new_thing')).toBe('Some new thing');
  });

  it('files a tried-out model and a stand-in under the job they did', () => {
    expect(jobOf('ask_kept__shadow')).toEqual({ job: 'ask_kept', tried: true });
    expect(jobOf('ask_kept_via_fallback')).toEqual({
      job: 'ask_kept',
      tried: false,
    });
  });

  it('writes Claude models the way they are sold, both spellings', () => {
    expect(modelName('claude-sonnet-4-5')).toBe('Claude Sonnet 4.5');
    expect(modelName('anthropic/claude-sonnet-4.5')).toBe('Claude Sonnet 4.5');
    expect(modelName('anthropic/claude-opus-5')).toBe('Claude Opus 5');
    expect(modelName('moonshotai/kimi-k2.6')).toBe('kimi-k2.6');
  });
});

describe('what AI costs', () => {
  const million = 1_000_000;
  it('prices both spellings of a model the same', () => {
    const hyphen = { model: 'claude-haiku-4-5', in: million, out: million };
    const dot = { ...hyphen, model: 'anthropic/claude-haiku-4.5' };
    expect(costOf([hyphen])).toBe(6);
    expect(costOf([dot])).toBe(6);
  });

  it('counts a model it does not know as a dear one', () => {
    expect(costOf([{ model: 'new/thing', in: million, out: 0 }])).toBe(3);
  });

  it('never calls something that cost a little free', () => {
    expect(dollars(0.002)).toBe('under 1 cent');
    expect(dollars(1.2)).toBe('$1.20');
    expect(dollars(0)).toBe('$0.00');
  });
});

describe('why a job did not work', () => {
  it.each([
    ['no_api_key', 'The key for OpenRouter is not set.'],
    [
      'all_providers_failed: 402 Insufficient credits',
      'OpenRouter has run out of credit. It needs topping up.',
    ],
    [
      'moonshotai/kimi-k9 is not a valid model ID',
      'There is no AI by that name any more. Pick another one for this job.',
    ],
    ['The operation was aborted', 'It took too long to answer.'],
    ['empty_response', 'It answered with nothing.'],
    [
      'No object generated: response did not match schema.',
      'Its answer came back in the wrong shape.',
    ],
    ['503 Service Unavailable', 'The AI company had a fault of its own.'],
    ['Something nobody has seen', 'Something nobody has seen'],
    [null, 'It did not say why.'],
  ])('says "%s" in plain words', (reason, words) => {
    expect(whyItFailed(reason)).toBe(words);
  });

  it('makes one line of the same trouble, the newest first', () => {
    const at = (hour: number) => new Date(Date.UTC(2026, 11, 26, hour));
    const row = (feature: string, errorReason: string, hour: number) => ({
      feature,
      errorReason,
      createdAt: at(hour),
    });
    expect(
      sortFailures([
        row('ask_kept', 'Request timed out', 9),
        row('blog_draft', '402 credits', 8),
        row('ask_kept_via_fallback', 'timeout', 7),
        // The model being tried beside it: nobody was waiting for that one.
        row('ask_kept__shadow', '402', 10),
      ])
    ).toEqual([
      {
        job: 'ask_kept',
        why: 'It took too long to answer.',
        times: 2,
        last: at(9),
      },
      expect.objectContaining({ job: 'blog_draft', times: 1 }),
    ]);
  });
});
