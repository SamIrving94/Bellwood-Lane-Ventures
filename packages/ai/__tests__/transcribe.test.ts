import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
process.env.OPENROUTER_API_KEY = 'or-test-key';

const { audioFormat, transcribe } = await import('../transcribe');

const asked: { url: string; body: Record<string, unknown> }[] = [];
let answers: Response[] = [];

beforeEach(() => {
  asked.length = 0;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    asked.push({ url, body: JSON.parse(String(init.body)) });
    return answers.shift() ?? new Response('', { status: 500 });
  });
});

describe('speech to text', () => {
  it('sends the sound to OpenRouter, named for what it is', async () => {
    answers = [Response.json({ text: ' Spoke to Jo. ' })];
    const said = await transcribe(new Blob(['abc'], { type: 'audio/mp4' }));
    expect(said).toBe('Spoke to Jo.');
    expect(asked[0].url).toBe(
      'https://openrouter.ai/api/v1/audio/transcriptions'
    );
    expect(asked[0].body).toMatchObject({
      model: 'openai/gpt-4o-transcribe',
      input_audio: { data: 'YWJj', format: 'm4a' },
      language: 'en',
    });
    expect(audioFormat('audio/webm;codecs=opus')).toBe('webm');
  });

  it('asks the second model when the first is down', async () => {
    answers = [
      new Response('', { status: 503 }),
      Response.json({ text: 'Hi' }),
    ];
    expect(await transcribe(new Blob(['a']))).toBe('Hi');
    expect(asked.map((a) => a.body.model)).toEqual([
      'openai/gpt-4o-transcribe',
      'openai/whisper-1',
    ]);
  });

  it('tells silence from a failure', async () => {
    answers = [Response.json({ text: '' })];
    expect(await transcribe(new Blob(['a']))).toBe('');
    answers = [];
    expect(await transcribe(new Blob(['a']))).toBeNull();
  });
});
