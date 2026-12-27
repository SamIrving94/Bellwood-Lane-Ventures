'use client';

import { editSeller } from '@/app/actions/deals/edit-seller';
import { sendToSeller } from '@/app/actions/inbox/send';
import {
  type CallNotes,
  MOST_SAID,
  type SpokenField,
  justTheWords,
} from '@/lib/call-notes';
import type { OutcomeInput } from '@/lib/seller-outcome';
import { ukFuture } from '@/lib/uk-time';
import { Loader2Icon } from 'lucide-react';
import { useRef, useState } from 'react';
import { AreaField } from '../form';
import { freshPass } from '../pass';
import { useSave } from '../saving';
import { VoiceNoteRecorder } from '../voice-note-recorder';
import { buttonStyle } from './button-style';
import type { SheetSeller } from './seller-sheet';
import type { Step } from './seller-steps';

/**
 * "Say how it went": talk for thirty seconds, look at what Kept made of it,
 * save. The rules on what it may fill in are in lib/call-notes.ts. If the
 * write-up fails, their own words are the note, so nothing said is lost.
 */

async function writeUp(dealId: string, said: string): Promise<CallNotes> {
  await freshPass();
  const res = await fetch('/api/call-notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dealId, said }),
  });
  if (!res.ok) {
    throw new Error(`call-notes answered ${res.status}`);
  }
  return (await res.json()) as CallNotes;
}

type Props = {
  seller: SheetSeller;
  save: (outcome: OutcomeInput) => void;
  /** On to the next question, with the notes already in. */
  go: (step: Step) => void;
};

export function SayIt(props: Props) {
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<{ made: CallNotes; plain: boolean }>();

  const make = async (words: string) => {
    const text = words.trim().slice(0, MOST_SAID);
    if (!text || busy) {
      return;
    }
    setSaid(text);
    setBusy(true);
    const made = await writeUp(props.seller.dealId, text).catch(() => null);
    setBusy(false);
    setNotes({ made: made ?? justTheWords(text), plain: !made });
  };

  if (busy) {
    return (
      <p
        role="status"
        className="flex min-h-32 items-center justify-center gap-2 font-medium text-base"
      >
        <Loader2Icon aria-hidden className="size-5 animate-spin" />
        Writing it up…
      </p>
    );
  }
  if (notes) {
    return <LookAtIt {...props} notes={notes.made} plain={notes.plain} />;
  }
  return (
    <>
      <ul className="list-disc space-y-1 pl-5 text-base">
        <li>What they told you</li>
        <li>About the home</li>
        <li>When you talk next</li>
      </ul>
      <div className="flex flex-wrap gap-2">
        <VoiceNoteRecorder main onTranscript={make} />
      </div>
      <AreaField
        label="Or type it"
        value={said}
        maxLength={MOST_SAID}
        onChange={(e) => setSaid(e.target.value)}
      />
      {said.trim() && (
        <button
          type="button"
          onClick={() => make(said)}
          className={buttonStyle(false)}
        >
          Write it up
        </button>
      )}
    </>
  );
}

/** What it made of it. Only what is ticked is saved. */
function LookAtIt({
  seller,
  save,
  go,
  notes,
  plain,
}: Props & { notes: CallNotes; plain: boolean }) {
  const [note, setNote] = useState(notes.note);
  // An empty box is filled in. Something already there is only changed when
  // a person says so.
  const [ticked, setTicked] = useState<SpokenField[]>(() =>
    notes.fills.filter((f) => f.was === null).map((f) => f.field)
  );
  const saving = useSave();
  /** The note may have landed without telling us so. */
  const again = useRef(false);

  // After a viewing, or with an offer to send, the day they said is not the
  // whole answer: they are asked what happens next as always.
  const { next } = notes;
  const books = next !== null && !seller.job;
  const noAnswer = notes.outcome === 'no_answer' && !seller.job;

  const keep = async () => {
    const body = note.trim();
    if (body) {
      const sent = await sendToSeller(seller.dealId, {
        via: 'note',
        body,
        subject: null,
        again: again.current,
      });
      if (!sent.ok) {
        return sent;
      }
      again.current = true;
    }
    const changes = notes.fills.filter((f) => ticked.includes(f.field));
    if (changes.length > 0) {
      await editSeller(
        seller.dealId,
        Object.fromEntries(changes.map((f) => [f.field, f.value]))
      );
    }
    return { ok: true as const };
  };

  const thenAsk = (step: Step) => () =>
    saving.save(keep, { say: 'Notes saved.', after: () => go(step) });

  const finish = () => {
    if (noAnswer) {
      return saving.save(keep, {
        say: null,
        after: () => save({ kind: 'no_answer' }),
      });
    }
    if (books) {
      return saving.save(keep, {
        say: null,
        after: () => save({ kind: 'spoke', at: next.at, note: next.note }),
      });
    }
    return thenAsk(notes.outcome === 'spoke' && !seller.job ? 'when' : 'how')();
  };

  let label = 'Save the notes';
  if (books) {
    label = 'Save and book it';
  } else if (noAnswer) {
    label = 'Save as no answer';
  }

  return (
    <>
      {plain && (
        <p className="font-medium text-base">
          Kept could not write it up. Here are your own words.
        </p>
      )}
      <AreaField
        label="The note"
        rows={4}
        value={note}
        maxLength={2000}
        onChange={(e) => setNote(e.target.value)}
      />
      {notes.fills.length > 0 && (
        <fieldset>
          <legend className="mb-1.5 font-medium text-sm">
            Put on their page
          </legend>
          <div className="divide-y rounded-2xl border bg-card">
            {notes.fills.map((f) => (
              <label
                key={f.field}
                className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2"
              >
                <input
                  type="checkbox"
                  checked={ticked.includes(f.field)}
                  onChange={(e) =>
                    setTicked((all) =>
                      e.target.checked
                        ? [...all, f.field]
                        : all.filter((x) => x !== f.field)
                    )
                  }
                  className="size-5 shrink-0 accent-primary"
                />
                <span className="min-w-0">
                  <span className="block text-muted-foreground text-sm">
                    {f.label}
                  </span>
                  <span className="block font-semibold text-base">
                    {f.shown}
                  </span>
                  {f.was && (
                    <span className="block text-muted-foreground text-sm">
                      Now it says {f.was}
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {books && (
        <div>
          <p className="mb-1.5 font-medium text-sm">What happens next</p>
          <p className="rounded-2xl bg-secondary/70 px-4 py-3 text-base">
            <span className="font-semibold">
              {next.note}, {ukFuture(new Date(next.at))}
            </span>
            {!next.timeSaid && (
              <span className="block text-muted-foreground text-sm">
                You did not say a time, so it says 10am.
              </span>
            )}
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {books && (
          <button
            type="button"
            disabled={saving.busy}
            onClick={thenAsk('when')}
            className={buttonStyle(false)}
          >
            Pick another day
          </button>
        )}
        <button
          type="button"
          disabled={saving.busy}
          onClick={finish}
          className={buttonStyle(true)}
        >
          {saving.busy ? 'Saving…' : label}
        </button>
      </div>
    </>
  );
}
