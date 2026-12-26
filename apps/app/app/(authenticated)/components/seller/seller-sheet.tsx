'use client';

import { askAgainOn } from '@/lib/days-off';
import { nextStepChoices } from '@/lib/next-step-choices';
import { LOST_REASONS, NOT_NOW_CHOICES } from '@/lib/pipeline-stages';
import type { OutcomeInput, UndoToken } from '@/lib/seller-outcome';
import { type SellerPerson, readablePhone } from '@/lib/seller-people';
import {
  readUkTime,
  ukAt,
  ukClock,
  ukDayTitle,
  ukInputValue,
} from '@/lib/uk-time';
import {
  CheckIcon,
  ClockIcon,
  PhoneIcon,
  PhoneMissedIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import { Choice, PopUp } from '../pop-up';
import { buttonStyle } from './button-style';
import { useNeeds } from './needs-context';
import { useSellerTap } from './taps';
import { forgetCall, rememberCall, unfinishedCall } from './unfinished-call';

/**
 * "How did it go with Fiona?" then "When do you talk next?".
 *
 * The one place a seller is dealt with, wherever the tap came from. Every
 * way out leaves a date on the card or closes it, so the list goes down
 * (founders, 24 Dec 2026). It lives in the layout, not on each card: when
 * the list refreshes under it, after the phone call it opened with, the
 * question stays put.
 */

type Step = 'how' | 'when' | 'later' | 'why';

export type SheetSeller = Pick<
  SellerPerson,
  'dealId' | 'first' | 'phone' | 'keep' | 'waiting' | 'tries' | 'laterToday'
>;

export type SheetRequest = {
  seller: SheetSeller;
  /** Where to start. Default: "How did it go?". */
  step?: Step;
  /** They tapped Call, so closing or "Not now" also logs a call. */
  called?: boolean;
  /** The app was closed during that call, and this is when it was made. */
  rangAt?: number;
  /** Only a date is wanted, no call: after a stage move, say. */
  book?: { title: string; note: string };
  /** The move that asked for a date. One Undo takes both back. */
  move?: UndoToken;
  /** They put the question away without an answer. */
  onSkip?: () => void;
};

const SheetContext = createContext<(request: SheetRequest) => void>(
  () => undefined
);

/** Opens the question for one seller. */
export const useSellerSheet = () => useContext(SheetContext);

export function SellerSheetProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<{
    id: number;
    ask: SheetRequest;
  } | null>(null);
  const [open, setOpen] = useState(false);
  const isOpen = useRef(false);
  // Two cards moved one straight after the other: one question, then the next.
  const waiting = useRef<SheetRequest[]>([]);
  const show = useCallback((ask: SheetRequest) => {
    if (isOpen.current) {
      waiting.current.push(ask);
      return;
    }
    isOpen.current = true;
    // The last "Saved, Undo" sits where this sheet's answers are.
    toast.dismiss();
    if (ask.called && !ask.rangAt) {
      rememberCall(ask.seller);
    }
    setRequest((last) => ({ id: (last?.id ?? 0) + 1, ask }));
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    forgetCall();
    isOpen.current = false;
    const next = waiting.current.shift();
    if (next) {
      show(next);
    } else {
      setOpen(false);
    }
  }, [show]);

  // The phone threw the app away during a call: pick up where it left off.
  useEffect(() => {
    const call = unfinishedCall();
    if (call) {
      show({ seller: call.seller, called: true, rangAt: call.at });
    }
  }, [show]);

  return (
    <SheetContext.Provider value={show}>
      {children}
      {request && (
        <Steps key={request.id} ask={request.ask} open={open} onDone={close} />
      )}
    </SheetContext.Provider>
  );
}

/** What each step asks, and the line under it. */
function wordsFor(step: Step, ask: SheetRequest) {
  const { seller, book } = ask;
  const who = seller.first ?? 'This seller';
  switch (step) {
    case 'when':
      return {
        title: book?.title ?? 'When do you talk next?',
        hint: `${who} is off your list until then.`,
      };
    case 'later':
      return {
        title: 'When do we ask again?',
        hint: `${who} is off the board until then.`,
      };
    case 'why':
      return {
        title: `Why close ${seller.first ?? 'this seller'}?`,
        hint: 'Nothing is deleted. You can bring them back.',
      };
    default:
      return {
        title: `How did it go${seller.first ? ` with ${seller.first}` : ''}?`,
        hint: callLine(ask),
      };
  }
}

function callLine({ seller, called, rangAt }: SheetRequest) {
  if (!called) {
    return;
  }
  if (rangAt) {
    return `You rang them at ${ukClock(new Date(rangAt))}.`;
  }
  return seller.phone ? `Ringing ${readablePhone(seller.phone)}` : undefined;
}

function Steps({
  ask,
  open,
  onDone,
}: { ask: SheetRequest; open: boolean; onDone: () => void }) {
  const { seller, called = false } = ask;
  const start = ask.step ?? 'how';
  const [step, setStep] = useState<Step>(start);
  const { tap } = useSellerTap(seller);
  // The sheet goes at once. A save that fails says so, with "Try again".
  const save = (outcome: OutcomeInput) => {
    onDone();
    tap(outcome, ask.move);
  };

  return (
    <PopUp
      open={open}
      onClose={() => {
        onDone();
        ask.onSkip?.();
      }}
      testId="seller-sheet"
      {...wordsFor(step, ask)}
    >
      <div key={step} className="flex animate-appear flex-col gap-5">
        {step === 'how' && (
          <HowItWent seller={seller} called={called} save={save} go={setStep} />
        )}
        {step === 'when' && <WhenNext ask={ask} save={save} />}
        {step === 'later' && (
          <AskLater
            pick={(months) => save({ kind: 'not_now', months, called })}
          />
        )}
        {step === 'why' && (
          <WhyClose
            // Straight from a card, "How did it go?" has not offered this yet.
            later={start === 'why' ? () => setStep('later') : null}
            pick={(reason) => save({ kind: 'close', reason, called })}
          />
        )}
        {step !== start && (
          <button
            type="button"
            onClick={() => setStep(start)}
            className="mx-auto min-h-11 rounded-lg px-5 font-medium text-base text-muted-foreground hover:text-foreground"
          >
            Go back
          </button>
        )}
      </div>
    </PopUp>
  );
}

function HowItWent({
  seller,
  called,
  save,
  go,
}: {
  seller: SheetSeller;
  called: boolean;
  save: (outcome: OutcomeInput) => void;
  go: (step: Step) => void;
}) {
  return (
    <div className="grid gap-2">
      {seller.waiting && !called && (
        <Choice
          icon={CheckIcon}
          title="No reply needed"
          hint="Take them off the list"
          onClick={() => save({ kind: 'seen', at: null })}
        />
      )}
      <Choice
        icon={PhoneMissedIcon}
        title="No answer"
        hint="The next try books itself"
        onClick={() => save({ kind: 'no_answer' })}
      />
      <Choice
        icon={PhoneIcon}
        title="Spoke to them"
        hint="Pick when you talk next"
        onClick={() => go('when')}
      />
      <Choice
        icon={ClockIcon}
        title="Not now"
        hint="We ask them again later"
        onClick={() => go('later')}
      />
      <Choice
        icon={XIcon}
        title="Not for us"
        hint="Close this seller"
        onClick={() => go('why')}
      />
    </div>
  );
}

const FIELD =
  'min-h-12 w-full min-w-0 rounded-xl border bg-card px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25';

const PICKED_IN_TWO_DAYS = 2;

function WhenNext({
  ask: { seller, book, move },
  save,
}: {
  ask: SheetRequest;
  save: (outcome: OutcomeInput) => void;
}) {
  const { diary } = useNeeds();
  const [now] = useState(() => new Date());
  const [note, setNote] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked === null ? null : readUkTime(picked);
  const said = note?.trim() || null;

  const choose = (at: Date | null) => {
    if (!book) {
      save({ kind: 'spoke', at: at?.toISOString() ?? null, note: said });
    } else if (at) {
      save({
        kind: 'book',
        at: at.toISOString(),
        note: said ?? book.note,
        moved: Boolean(move),
      });
    }
  };
  const { keep } = seller;
  return (
    <>
      {/* Above the days, because a tap on a day is the end of it. */}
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
        <label className="-mt-1 block">
          <span className="mb-1.5 block text-muted-foreground text-sm">
            What is it about?
          </span>
          <input
            // biome-ignore lint/a11y/noAutofocus: they just asked for this box
            autoFocus
            value={note}
            maxLength={500}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className={FIELD}
          />
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        {keep && !book && (
          <Choice
            title="As booked"
            hint={keep.label}
            // No date sent: the one on the card stands, with its own note.
            onClick={() => choose(said ? new Date(keep.at) : null)}
          />
        )}
        {nextStepChoices(now, diary).map((c) => (
          <Choice
            key={c.label}
            title={c.label}
            hint={c.when}
            onClick={() => choose(c.at)}
          />
        ))}
        <Choice
          title="Pick a day"
          hint="Any day, any time"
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
            className={FIELD}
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

function AskLater({ pick }: { pick: (months: 1 | 3 | 6) => void }) {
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

function WhyClose({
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
      <div className="grid grid-cols-2 gap-2">
        {LOST_REASONS.map((reason) => (
          <Choice key={reason} title={reason} onClick={() => pick(reason)} />
        ))}
      </div>
    </>
  );
}
