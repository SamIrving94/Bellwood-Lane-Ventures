'use client';

import { cn } from '@repo/design-system/lib/utils';
import { ArrowUpIcon, Loader2Icon, MicIcon, SparklesIcon } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';

/** The box to ask Kept anything in: typed, or spoken where the phone can. */

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult:
    | ((e: {
        results: ArrayLike<
          ArrayLike<{ transcript: string }> & { isFinal: boolean }
        >;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

function speechRecognition(): (new () => SpeechRec) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRec;
    webkitSpeechRecognition?: new () => SpeechRec;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ROUND =
  'flex size-11 shrink-0 items-center justify-center rounded-full transition-colors';

export function AskBox({
  onAsk,
  thinking,
  suggestions,
  lifted,
}: {
  onAsk: (question: string) => void;
  thinking: boolean;
  /** Questions to tap, shown once the box is tapped. */
  suggestions: string[];
  /** Over a chat, where messages slide under it. */
  lifted: boolean;
}) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const [asking, setAsking] = useState(false);
  const rec = useRef<SpeechRec | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setCanListen(speechRecognition() !== null);
    return () => rec.current?.stop();
  }, []);

  const send = (question: string) => {
    if (!question.trim() || thinking) {
      return;
    }
    setText('');
    setAsking(false);
    input.current?.blur();
    onAsk(question.trim());
  };

  const toggleMic = () => {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const Rec = speechRecognition();
    if (!Rec) {
      return;
    }
    const ear = new Rec();
    ear.lang = 'en-GB';
    ear.interimResults = true;
    ear.continuous = false;
    let heard = '';
    ear.onresult = (e) => {
      heard = '';
      for (let i = 0; i < e.results.length; i++) {
        heard += e.results[i][0].transcript;
      }
      setText(heard);
    };
    ear.onend = () => {
      setListening(false);
      rec.current = null;
      send(heard);
    };
    ear.onerror = () => setListening(false);
    rec.current = ear;
    setListening(true);
    ear.start();
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(text);
  };

  return (
    <>
      <form
        onSubmit={onSubmit}
        data-tour="home-ask"
        className={cn(
          lifted &&
            'sticky bottom-[calc(var(--tabs)+--spacing(3)+env(safe-area-inset-bottom))] z-10 mt-auto md:bottom-4'
        )}
      >
        <div
          className={cn(
            'flex items-end gap-2 rounded-[1.75rem] border bg-card p-1.5 pl-4 transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25',
            lifted ? 'shadow-lg' : 'shadow-xs'
          )}
        >
          <SparklesIcon
            aria-hidden
            className="mb-3 @max-[15rem]:hidden size-5 shrink-0 text-link"
          />
          <textarea
            ref={input}
            value={text}
            onFocus={() => setAsking(true)}
            onBlur={() => setAsking(false)}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(text);
              }
            }}
            rows={1}
            maxLength={500}
            enterKeyHint="send"
            placeholder={listening ? 'Listening…' : 'Ask Kept anything'}
            aria-label="Ask Kept anything"
            className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-base outline-none placeholder:text-muted-foreground"
          />
          {canListen && !text.trim() ? (
            <button
              type="button"
              onClick={toggleMic}
              data-press
              aria-label={listening ? 'Stop listening' : 'Speak'}
              className={cn(
                ROUND,
                listening
                  ? 'animate-pulse bg-bad text-destructive-foreground'
                  : 'bg-secondary text-foreground hover:bg-accent'
              )}
            >
              <MicIcon aria-hidden className="size-5" />
            </button>
          ) : (
            <button
              type="submit"
              data-press
              disabled={!text.trim() || thinking}
              aria-label="Ask"
              className={cn(
                ROUND,
                'bg-primary text-primary-foreground hover:bg-primary/90 disabled:bg-secondary disabled:text-muted-foreground'
              )}
            >
              {thinking ? (
                <Loader2Icon aria-hidden className="size-5 animate-spin" />
              ) : (
                <ArrowUpIcon aria-hidden className="size-5" />
              )}
            </button>
          )}
        </div>
      </form>

      {/* Things to ask, once the box is tapped: out of the way till then, and
          one line that slides, so the list under it hardly moves. */}
      {asking && !lifted && !text.trim() && (
        <div className="scrollbar-none -mx-4 md:-mx-10 -mt-3 flex animate-rise gap-2 overflow-x-auto px-4 md:px-10">
          {suggestions.map((q) => (
            <button
              key={q}
              type="button"
              // Keeps the box in focus, or these vanish before the tap lands.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => send(q)}
              data-press
              className="min-h-11 shrink-0 whitespace-nowrap rounded-full border bg-card px-4 text-sm hover:bg-accent"
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
