import { canTranscribe, transcribe } from '@repo/ai/transcribe';
import { isFounder } from '@repo/auth/server';
import { NextResponse } from 'next/server';

/**
 * Speech to words, for "Say it" (voice-note-recorder.tsx). Only the words
 * come back: the sound is never stored.
 */

export const maxDuration = 60;

/** Two minutes of talking is about 2 MB. Vercel stops at 4.5 MB. */
const MOST_BYTES = 4_000_000;

export async function POST(request: Request) {
  if (!(await isFounder())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!canTranscribe()) {
    console.warn('[transcribe] OPENROUTER_API_KEY is not set on this app');
    return NextResponse.json({ error: 'Not set up' }, { status: 503 });
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof Blob) || file.size > MOST_BYTES) {
    return NextResponse.json({ error: 'No sound to read' }, { status: 400 });
  }
  const text = await transcribe(file);
  return text === null
    ? NextResponse.json({ error: 'Transcription failed' }, { status: 502 })
    : NextResponse.json({ text });
}
