'use client';

import { submitFeedback } from '@/app/actions/feedback/submit';
import { penceFrom, poundsText } from '@/lib/money';
import { cn } from '@repo/design-system/lib/utils';
import { StarIcon } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { AreaField, MoneyField, SelectField, TextField } from './form';
import { useSave } from './saving';
import { buttonStyle } from './seller/button-style';
import { VoiceNoteRecorder } from './voice-note-recorder';

/**
 * "Did Kept get this right?" Stars, the figures to put right, and why. What
 * is said here is what the scoring learns from, so it is the same form
 * wherever something Kept worked out is shown.
 */

export const VIEWS = [
  { value: 'STRONG', label: 'Strong' },
  { value: 'VIABLE', label: 'Could work' },
  { value: 'THIN', label: 'Thin' },
  { value: 'PASS', label: 'Pass' },
];

const STARS = ['Poor', 'Not great', 'Fine', 'Good', 'Excellent'];

type Correction = {
  /** The name it is saved under. */
  key: string;
  label: string;
  /** What Kept has now. */
  now: unknown;
} & (
  | { type: 'money' | 'number' }
  | { type: 'choice'; choices: { value: string; label: string }[] }
);

type Feedback = Parameters<typeof submitFeedback>[0];

export type RateFormProps = Pick<
  Feedback,
  'targetType' | 'targetId' | 'context'
> & {
  /** What the stars are for: "How good is this home for us?". */
  question: string;
  corrections?: Correction[];
  /** The last rating given, to start from. */
  last?: { rating: number; notes: string | null } | null;
  onSaved?: () => void;
};

/** A correction as it is stored. Undefined when the box was left alone. */
const corrected = (c: Correction, text: string): unknown => {
  if (!text.trim()) {
    return;
  }
  if (c.type === 'money') {
    return penceFrom(text) ?? undefined;
  }
  return c.type === 'number' ? Number(text) || undefined : text;
};

export function Stars({
  rating,
  question,
  quiet = false,
  onPick,
}: {
  rating: number;
  question: string;
  /** In a list: the row says what it is about, and there is no room. */
  quiet?: boolean;
  onPick: (star: number) => void;
}) {
  const [over, setOver] = useState(0);
  const lit = over || rating;
  // Two sets of stars on one page must not share a name, or they share an
  // answer.
  const name = useId();
  return (
    <fieldset className="flex flex-wrap items-center gap-x-3">
      <legend className={quiet ? 'sr-only' : 'mb-1 font-medium text-sm'}>
        {question}
      </legend>
      <span className="-ml-2 flex" onPointerLeave={() => setOver(0)}>
        {STARS.map((word, i) => (
          <label
            key={word}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(i + 1)}
            className="flex size-11 cursor-pointer items-center justify-center rounded-lg has-focus-visible:ring-[3px] has-focus-visible:ring-ring/40"
          >
            <input
              type="radio"
              name={name}
              value={i + 1}
              checked={rating === i + 1}
              onChange={() => onPick(i + 1)}
              className="sr-only"
            />
            <StarIcon
              aria-hidden
              className={cn(
                'size-7 transition-colors',
                i < lit ? 'fill-warn text-warn' : 'text-foreground/25'
              )}
            />
            <span className="sr-only">
              {i + 1} out of 5, {word}
            </span>
          </label>
        ))}
      </span>
      {!quiet && (
        <span aria-hidden className="text-base text-muted-foreground">
          {lit > 0 ? STARS[lit - 1] : ''}
        </span>
      )}
    </fieldset>
  );
}

export function RateForm({
  targetType,
  targetId,
  context,
  question,
  corrections = [],
  last = null,
  onSaved,
}: RateFormProps) {
  const [rating, setRating] = useState(last?.rating ?? 0);
  const [notes, setNotes] = useState(last?.notes ?? '');
  const [spoken, setSpoken] = useState(false);
  const [boxes, setBoxes] = useState<Record<string, string>>({});
  const { busy, save } = useSave();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const overrides = Object.fromEntries(
      corrections.flatMap((c) => {
        const value = corrected(c, boxes[c.key] ?? '');
        return value === undefined || value === c.now ? [] : [[c.key, value]];
      })
    );
    save(
      () =>
        submitFeedback({
          targetType,
          targetId,
          rating,
          overrides: Object.keys(overrides).length > 0 ? overrides : undefined,
          context,
          notes: notes.trim() || undefined,
          voiceNote: spoken || undefined,
        }),
      { say: 'Thank you. Kept learns from this.', after: onSaved }
    );
  };

  const put = (key: string, text: string) =>
    setBoxes((b) => ({ ...b, [key]: text }));

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Stars rating={rating} question={question} onPick={setRating} />
      {corrections.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {corrections.map((c) => {
            const value = boxes[c.key] ?? '';
            if (c.type === 'choice') {
              return (
                <SelectField
                  key={c.key}
                  label={c.label}
                  value={value || String(c.now ?? '')}
                  onChange={(e) => put(c.key, e.target.value)}
                >
                  {!c.now && <option value="">Not set</option>}
                  {c.choices.map((choice) => (
                    <option key={choice.value} value={choice.value}>
                      {choice.label}
                    </option>
                  ))}
                </SelectField>
              );
            }
            if (c.type === 'money') {
              return (
                <MoneyField
                  key={c.key}
                  label={c.label}
                  value={boxes[c.key] ?? poundsText(c.now as number | null)}
                  onChange={(text) => put(c.key, text)}
                />
              );
            }
            return (
              <TextField
                key={c.key}
                label={c.label}
                inputMode="numeric"
                value={boxes[c.key] ?? String(c.now ?? '')}
                onChange={(e) => put(c.key, e.target.value)}
              />
            );
          })}
        </div>
      )}
      <AreaField
        label="Why?"
        hint="What you like and do not like."
        rows={2}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={rating === 0 || busy}
          className={`${buttonStyle(true)} flex-none px-6`}
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
        <VoiceNoteRecorder
          onTranscript={(text) => {
            setNotes((n) => (n ? `${n} ${text}` : text));
            setSpoken(true);
          }}
        />
      </div>
    </form>
  );
}
