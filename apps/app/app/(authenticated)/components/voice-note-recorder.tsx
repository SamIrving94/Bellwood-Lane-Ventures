'use client';

import { Loader2Icon, MicIcon, SquareIcon } from 'lucide-react';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { buttonStyle } from './seller/button-style';

/**
 * One-tap voice note → transcript. Records from the mic (MediaRecorder),
 * sends the audio to /api/transcribe (Whisper), and hands the text back via
 * onTranscript — the parent decides where it goes (usually the notes field).
 *
 * Why voice: speaking "the garden backs onto a railway line and the kitchen
 * needs gutting, but the street is lovely" takes 10 seconds and carries far
 * more signal than a star. The transcript is stored with the feedback and
 * mined for structured likes/dislikes, so every note compounds into the
 * founder taste profile.
 *
 * Audio itself is NOT stored — the transcript is the asset. Recording is
 * capped so a forgotten open mic can't run up transcription cost.
 */

const MAX_RECORDING_MS = 120_000;

const SpeechContext = createContext(false);

/** Whether this server can write speech down. Without it there is no button. */
export const SpeechProvider = ({
  ready,
  children,
}: { ready: boolean; children: ReactNode }) => (
  <SpeechContext.Provider value={ready}>{children}</SpeechContext.Provider>
);

type RecorderState = 'idle' | 'recording' | 'transcribing';

/**
 * Why it could not be written down. 503 means the server has no key for it:
 * the server log names the key, and the person who tapped can only type.
 */
const describeFailure = (res: Response): string =>
  res.status === 503
    ? 'Kept cannot write down speech yet. Please type it.'
    : 'That did not work. Try once more, or type it.';

type VoiceNoteProps = { onTranscript: (text: string) => void };

export const VoiceNoteRecorder = (props: VoiceNoteProps) =>
  useContext(SpeechContext) ? <Recorder {...props} /> : null;

function Recorder({ onTranscript }: VoiceNoteProps) {
  const [state, setState] = useState<RecorderState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const capRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cleanup = useCallback(() => {
    clearInterval(timerRef.current ?? undefined);
    clearTimeout(capRef.current ?? undefined);
    timerRef.current = null;
    capRef.current = null;
    for (const track of recorderRef.current?.stream.getTracks() ?? []) {
      track.stop();
    }
    recorderRef.current = null;
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const transcribe = useCallback(
    async (blob: Blob) => {
      setState('transcribing');
      try {
        const form = new FormData();
        // Name must match the bytes: iOS Safari records audio/mp4, not webm.
        const ext = blob.type.startsWith('audio/mp4') ? 'm4a' : 'webm';
        form.append('file', blob, `voice-note.${ext}`);
        const res = await fetch('/api/transcribe', {
          method: 'POST',
          body: form,
        });
        if (!res.ok) {
          throw new Error(describeFailure(res));
        }
        const data = (await res.json()) as { text?: string };
        const text = (data.text ?? '').trim();
        if (!text) {
          throw new Error('Nothing heard. Try again.');
        }
        onTranscript(text);
        setState('idle');
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'That did not work.');
        setState('idle');
      }
    },
    [onTranscript]
  );

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  }, []);

  const startRecording = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        cleanup();
        if (blob.size > 0) {
          void transcribe(blob);
        } else {
          setState('idle');
        }
      };
      recorder.start();
      setState('recording');
      setElapsedSec(0);
      timerRef.current = setInterval(() => setElapsedSec((s) => s + 1), 1000);
      capRef.current = setTimeout(stopRecording, MAX_RECORDING_MS);
    } catch {
      setError('Kept cannot hear you. Let it use the microphone in Settings.');
      setState('idle');
    }
  }, [cleanup, stopRecording, transcribe]);

  if (state === 'recording') {
    const clock = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')}`;
    return (
      <button
        type="button"
        onClick={stopRecording}
        className={`${buttonStyle(false)} flex-none border-bad-line bg-bad-soft px-4 text-bad-ink hover:bg-bad-tint`}
      >
        <SquareIcon aria-hidden className="size-4 fill-current" />
        Stop
        <span aria-hidden className="tabular-nums">
          {clock}
        </span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        disabled={state === 'transcribing'}
        onClick={startRecording}
        className={`${buttonStyle(false)} flex-none px-4`}
      >
        {state === 'transcribing' ? (
          <Loader2Icon aria-hidden className="size-[1.125rem] animate-spin" />
        ) : (
          <MicIcon aria-hidden className="size-[1.125rem]" />
        )}
        {state === 'transcribing' ? 'Writing it down…' : 'Say it'}
      </button>
      {error && (
        <p role="alert" className="w-full font-medium text-bad-ink text-sm">
          {error}
        </p>
      )}
    </>
  );
}
