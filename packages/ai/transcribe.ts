import 'server-only';
import { logSafely } from './claude';
import { keys } from './keys';

/**
 * Speech to text, through OpenRouter like every other model call (founder,
 * 3 Oct 2026: one bill). It used to go to OpenAI with a key of its own.
 * The sound is sent once and never stored. Never throws: null is a failure,
 * '' is a recording with nobody talking.
 */

const URL = 'https://openrouter.ai/api/v1/audio/transcriptions';
/** The second is only asked when the first does not answer. */
const MODELS = ['openai/gpt-4o-transcribe', 'openai/whisper-1'];
const TIMEOUT_MS = 25_000;

/** iPhones record mp4 and everything else records webm. */
const FORMATS: Record<string, string> = {
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/m4a': 'm4a',
  'video/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
};

export const audioFormat = (mime: string): string =>
  FORMATS[mime.split(';')[0].trim().toLowerCase()] ?? 'webm';

export const canTranscribe = (): boolean => Boolean(keys().OPENROUTER_API_KEY);

type Answer = {
  text?: string;
  usage?: { input_tokens?: number; output_tokens?: number };
};

async function ask(
  model: string,
  key: string,
  input_audio: { data: string; format: string }
): Promise<Answer> {
  const res = await fetch(URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      input_audio,
      language: 'en',
      temperature: 0,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    // Not the body: it can repeat what was said.
    throw new Error(`transcription answered ${res.status}`);
  }
  const answer = (await res.json()) as Answer;
  if (typeof answer.text !== 'string') {
    throw new Error('transcription had no text');
  }
  return answer;
}

export async function transcribe(sound: Blob): Promise<string | null> {
  const key = keys().OPENROUTER_API_KEY;
  if (!key) {
    return null;
  }
  const audio = {
    data: Buffer.from(await sound.arrayBuffer()).toString('base64'),
    format: audioFormat(sound.type),
  };
  for (const model of MODELS) {
    const started = Date.now();
    const log = (used: Answer['usage'], errorReason?: string) =>
      logSafely({
        feature: 'voice_note',
        model,
        inputTokens: used?.input_tokens ?? 0,
        outputTokens: used?.output_tokens ?? 0,
        durationMs: Date.now() - started,
        success: !errorReason,
        errorReason,
      });
    try {
      const answer = await ask(model, key, audio);
      await log(answer.usage);
      return answer.text?.trim() ?? '';
    } catch (err) {
      const why = err instanceof Error ? err.message : 'unknown';
      console.error('[transcribe] failed', { model, why });
      await log(undefined, why);
    }
  }
  return null;
}
