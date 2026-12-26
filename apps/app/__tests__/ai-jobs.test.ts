import { costOf, dollars, jobName, jobOf, modelName } from '@/lib/ai-jobs';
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
