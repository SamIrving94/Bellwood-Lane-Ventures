'use client';

import { type BackOn, askAgainOn } from '@/lib/days-off';
import { penceFrom } from '@/lib/money';
import { nextStepChoices } from '@/lib/next-step-choices';
import {
  LOST_REASONS,
  NOT_NOW_CHOICES,
  OWN_STEPS,
  type StageAsk,
  isAnyTime,
} from '@/lib/pipeline-stages';
import type { OutcomeInput } from '@/lib/seller-outcome';
import type { SellerJob } from '@/lib/seller-people';
import {
  readUkTime,
  ukAt,
  ukDay,
  ukDayTitle,
  ukFutureDay,
  ukInputValue,
} from '@/lib/uk-time';
import { offerDueBy } from '@/lib/viewing-step';
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  HouseIcon,
  MicIcon,
  PhoneIcon,
  PhoneMissedIcon,
  PlusIcon,
  SendIcon,
  XIcon,
} from 'lucide-react';
import { useState } from 'react';
import { MoneyField, TextField } from '../form';
import { Choice } from '../pop-up';
import { useCanSpeak } from '../voice-note-recorder';
import { buttonStyle } from './button-style';
import { useNeeds } from './needs-context';
import type { SheetSeller } from './seller-sheet';

/** The steps of "How did it go with Fiona?" (seller-sheet.tsx). */
export type Step =
  | 'how'
  /** Thirty seconds of talking, written up (say-it.tsx). */
  | 'say'
  /** A day, after a call or for what the opener wants booked. */
  | 'when'
  /** After a viewing: the next talk, or another day for it. */
  | 'talk'
  | 'again'
  /** Our offer went out: when do we ask about it? */
  | 'sent'
  | 'later'
  | 'why';

type Way = {
  icon: typeof XIcon;
  title: string;
  hint: string;
  onClick: () => void;
};

/** What we say about a home once we have seen it. */
function wantIt(
  viewed: Date,
  backOn: BackOn,
  save: (at: string, note: string) => void
): Way {
  const now = new Date();
  const by = offerDueBy(viewed, backOn);
  const day = ukFutureDay(by, now);
  let hint = `Send the offer by ${day}`;
  if (ukDay(by) < ukDay(now)) {
    hint = 'The offer is late, so send it today';
  } else if (day === 'today') {
    hint = 'Send the offer today';
  }
  return {
    icon: HouseIcon,
    title: 'We want to buy it',
    hint,
    onClick: () => save(by.toISOString(), OWN_STEPS.sendOffer),
  };
}

/** What a call does not change. */
const STILL_OPEN: Record<SellerJob['kind'], string> = {
  viewed: 'We ask about the viewing again',
  offer: 'The offer is still to send',
};

export function HowItWent({
  seller,
  called,
  said,
  save,
  go,
}: {
  seller: SheetSeller;
  called: boolean;
  /** The notes are in. Only what happens next is left to say. */
  said: boolean;
  save: (outcome: OutcomeInput) => void;
  go: (step: Step) => void;
}) {
  const { diary } = useNeeds();
  const { job } = seller;
  const viewed = job?.kind === 'viewed';
  const canSpeak = useCanSpeak();
  const ways: Way[] = [];

  if (canSpeak && !said) {
    ways.push({
      icon: MicIcon,
      title: 'Say how it went',
      hint: 'Talk, and Kept writes it up',
      onClick: () => go('say'),
    });
  }
  if (viewed && job.offer) {
    ways.push(
      wantIt(new Date(job.at), diary.backOn, (at, note) =>
        save({ kind: called ? 'spoke' : 'book', at, note })
      )
    );
  }
  if (job?.kind === 'offer') {
    ways.push({
      icon: SendIcon,
      title: 'The offer is sent',
      hint: 'Pick when you ask about it',
      onClick: () => go('sent'),
    });
  }
  if (viewed && !called) {
    ways.push(
      {
        icon: PhoneIcon,
        title: 'Talk to them again',
        hint: 'Pick when',
        onClick: () => go('talk'),
      },
      {
        icon: CalendarIcon,
        title: 'It did not happen',
        hint: 'Pick another day for it',
        onClick: () => go('again'),
      }
    );
  } else {
    if (seller.waiting && !called) {
      ways.push({
        icon: CheckIcon,
        title: 'No reply needed',
        hint: 'Take them off the list',
        onClick: () => save({ kind: 'seen', at: null }),
      });
    }
    ways.push(
      {
        icon: PhoneMissedIcon,
        title: 'No answer',
        hint: job ? STILL_OPEN[job.kind] : 'The next try books itself',
        onClick: () => save({ kind: 'no_answer' }),
      },
      job?.kind === 'offer'
        ? {
            icon: PhoneIcon,
            title: 'Spoke to them',
            hint: STILL_OPEN.offer,
            onClick: () => save({ kind: 'spoke', at: null }),
          }
        : {
            icon: PhoneIcon,
            title: 'Spoke to them',
            hint: 'Pick when you talk next',
            onClick: () => go('when'),
          }
    );
  }
  ways.push(
    {
      icon: ClockIcon,
      title: 'Not now',
      hint: 'We ask them again later',
      onClick: () => go('later'),
    },
    {
      icon: XIcon,
      title: 'Not for us',
      hint: 'Close this seller',
      onClick: () => go('why'),
    }
  );
  return (
    <div className="grid gap-2">
      {ways.map((way) => (
        <Choice key={way.title} {...way} />
      ))}
    </div>
  );
}

const PICKED_IN_TWO_DAYS = 2;

/** A day, and what goes with it. No day: the one on the card stands. */
export type Picked = {
  at: string | null;
  note: string | null;
  pence?: number;
};

export function WhenNext({
  seller: { keep },
  book,
  pick,
}: {
  seller: SheetSeller;
  /** What the day is for. Null: the next talk, after a call. */
  book: StageAsk | null;
  pick: (picked: Picked) => void;
}) {
  const { diary } = useNeeds();
  const [now] = useState(() => new Date());
  const [note, setNote] = useState<string | null>(null);
  const [sum, setSum] = useState('');
  const [unclear, setUnclear] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked === null ? null : readUkTime(picked);
  const said = note?.trim() || null;

  const choose = (at: Date | null) => {
    const pence = penceFrom(sum) ?? undefined;
    if (sum.trim() && !pence) {
      setUnclear(true);
      return;
    }
    pick({
      at: at?.toISOString() ?? null,
      note: said ?? book?.note ?? null,
      pence,
    });
  };
  return (
    <>
      {/* Above the days, because a tap on a day is the end of it. */}
      {book?.money && (
        <MoneyField
          label={book.money}
          hint="Left empty, their card shows our own estimate."
          error={unclear ? 'Write it like 215,000.' : null}
          placeholder="215,000"
          value={sum}
          onChange={(text) => {
            setSum(text);
            setUnclear(false);
          }}
        />
      )}
      {note === null ? (
        <button
          type="button"
          onClick={() => setNote('')}
          className="-mt-2 -ml-1 flex min-h-11 w-fit items-center gap-1.5 rounded-lg px-1 font-medium text-base text-link"
        >
          <PlusIcon aria-hidden className="size-[1.125rem]" />
          Add a note first
        </button>
      ) : (
        <TextField
          label="What is it about?"
          autoFocus
          value={note}
          maxLength={500}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="-mt-1"
        />
      )}
      {/* An odd one out at the end takes the whole row. */}
      <div className="grid grid-cols-2 gap-2 *:last:odd:col-span-2">
        {keep && !book && (
          <Choice
            title="As booked"
            hint={keep.label}
            // No date sent: the one on the card stands, with its own note.
            onClick={() => choose(said ? new Date(keep.at) : null)}
          />
        )}
        {nextStepChoices(now, diary, book?.note).map((c) => (
          <Choice
            key={c.label}
            title={c.label}
            hint={c.when}
            onClick={() => choose(c.at)}
          />
        ))}
        <Choice
          title="Pick a day"
          hint={isAnyTime(book?.note) ? 'Any day' : 'Any day, any time'}
          open={picked !== null}
          onClick={() =>
            setPicked(
              picked === null
                ? ukInputValue(ukAt(now, PICKED_IN_TWO_DAYS, 10))
                : null
            )
          }
        />
      </div>
      {picked !== null && (
        <div className="-mt-2 flex gap-2">
          <input
            type="datetime-local"
            aria-label="Day and time"
            value={picked}
            min={ukInputValue(now)}
            onChange={(e) => setPicked(e.target.value)}
            className="field min-h-12 min-w-0"
          />
          <button
            type="button"
            disabled={!date}
            onClick={() => date && choose(date)}
            className={`${buttonStyle(true)} flex-none px-5`}
          >
            Book it
          </button>
        </div>
      )}
    </>
  );
}

export function AskLater({ pick }: { pick: (months: 1 | 3 | 6) => void }) {
  const now = new Date();
  return (
    <div className="grid gap-2">
      {NOT_NOW_CHOICES.map(({ months, label }) => (
        <Choice
          key={months}
          icon={ClockIcon}
          title={`In ${label}`}
          hint={ukDayTitle(askAgainOn(now, months), now)}
          onClick={() => pick(months)}
        />
      ))}
    </div>
  );
}

export function WhyClose({
  later,
  pick,
}: {
  later: (() => void) | null;
  pick: (reason: (typeof LOST_REASONS)[number]) => void;
}) {
  return (
    <>
      {later && (
        <Choice
          icon={ClockIcon}
          title="Not now"
          hint="Do not close. We ask them again later"
          onClick={later}
        />
      )}
      <div className="grid grid-cols-2 gap-2 *:last:odd:col-span-2">
        {LOST_REASONS.map((reason) => (
          <Choice key={reason} title={reason} onClick={() => pick(reason)} />
        ))}
      </div>
    </>
  );
}
