'use client';

import { HOW_WAS_IT } from '@/lib/needs-you';
import { STAGE_ASKS, type StageAsk } from '@/lib/pipeline-stages';
import type { OutcomeInput, UndoToken } from '@/lib/seller-outcome';
import { type SellerPerson, readablePhone } from '@/lib/seller-people';
import { ukClock, ukOn } from '@/lib/uk-time';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { CopyButton } from '../copy-button';
import { PopUp } from '../pop-up';
import { thisDevice } from '../this-device';
import { useOnScreen } from './on-screen';
import { SayIt } from './say-it';
import {
  AskLater,
  HowItWent,
  type Picked,
  type Step,
  WhenNext,
  WhyClose,
} from './seller-steps';
import { useSellerTap } from './taps';
import { forgetCall, rememberCall, unfinishedCall } from './unfinished-call';

/**
 * "How did it go with Fiona?" then "When do you talk next?".
 *
 * The one place a seller is dealt with, wherever the tap came from. Every
 * way out leaves a date on the card or closes it, so the list goes down
 * (founders, 24 Dec 2026). It lives in the layout, not on each card: when
 * the list refreshes under it, after the phone call it opened with, the
 * question stays put. What each step looks like is in seller-steps.tsx.
 */

export type SheetSeller = Pick<
  SellerPerson,
  | 'dealId'
  | 'first'
  | 'phone'
  | 'keep'
  | 'waiting'
  | 'tries'
  | 'laterToday'
  | 'job'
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
  book?: StageAsk;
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
  useOnScreen(open ? (request?.ask.seller.dealId ?? null) : null);
  // Two cards moved one straight after the other: one question, then the next.
  const waiting = useRef<SheetRequest[]>([]);
  const show = useCallback((ask: SheetRequest) => {
    if (isOpen.current) {
      waiting.current.push(ask);
      return;
    }
    isOpen.current = true;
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

/** The steps that only pick a day, and what each one asks. */
const DATED: Partial<Record<Step, StageAsk>> = {
  talk: STAGE_ASKS.contacted,
  again: STAGE_ASKS.valuation,
  sent: STAGE_ASKS.offer_made,
};

/** What the day is for. Null: the next talk, after a call. */
const dateFor = (step: Step, ask: SheetRequest): StageAsk | null =>
  (step === 'when' ? ask.book : DATED[step]) ?? null;

/** What each step asks, and the line under it. */
function wordsFor(step: Step, ask: SheetRequest) {
  const { seller } = ask;
  const who = seller.first ?? 'This seller';
  switch (step) {
    case 'how':
      return howWords(ask);
    case 'say':
      return {
        title: `Say how it went${seller.first ? ` with ${seller.first}` : ''}`,
        hint: 'Nothing is saved until you have looked at it.',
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
        title: dateFor(step, ask)?.title ?? 'When do you talk next?',
        // Moving a card answers nobody (`leavesTheList` in needs-you.ts).
        hint:
          ask.move && seller.waiting
            ? `${who} stays on your list until you answer them.`
            : `${who} is off your list until then.`,
      };
  }
}

function howWords({ seller, called, rangAt }: SheetRequest) {
  const { first, job } = seller;
  if (job?.kind === 'viewed' && !called) {
    return {
      title: HOW_WAS_IT,
      hint: `${first ? `${first}’s home` : 'This home'}, seen ${ukOn(new Date(job.at))}.`,
    };
  }
  let hint: string | undefined;
  if (called && rangAt) {
    hint = `You rang them at ${ukClock(new Date(rangAt))}.`;
  } else if (called && seller.phone) {
    hint =
      thisDevice() === 'computer'
        ? 'Ring from your phone, then say how it went.'
        : `Ringing ${readablePhone(seller.phone)}`;
  }
  return { title: `How did it go${first ? ` with ${first}` : ''}?`, hint };
}

/** Most computers cannot ring anybody, so the number is there to key in. */
function BigNumber({ phone }: { phone: string }) {
  return thisDevice() === 'computer' ? (
    <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-secondary/70 py-3 pr-3 pl-5">
      <span className="select-all font-semibold text-3xl tabular-nums tracking-tight">
        {phone}
      </span>
      <CopyButton text={phone} label="Copy" />
    </p>
  ) : null;
}

function Steps({
  ask,
  open,
  onDone,
}: { ask: SheetRequest; open: boolean; onDone: () => void }) {
  const { seller, move, called = false } = ask;
  const start = ask.step ?? 'how';
  const [step, setStep] = useState<Step>(start);
  const { tap } = useSellerTap(seller);
  const [said, setSaid] = useState(false);
  const book = dateFor(step, ask);
  // The sheet goes at once. A save that fails says so, with "Try again".
  const save = (outcome: OutcomeInput) => {
    onDone();
    tap(outcome, move);
  };
  const onDate = ({ at, note, pence }: Picked) => {
    if (step === 'sent') {
      save({ kind: 'offer_sent', at, note, pence, called });
    } else if (!book) {
      save({ kind: 'spoke', at, note });
    } else if (at) {
      save({ kind: 'book', at, note, pence, moved: Boolean(move) });
    }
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
        {step === 'how' && called && seller.phone && (
          <BigNumber phone={readablePhone(seller.phone)} />
        )}
        {step === 'how' && (
          <HowItWent
            seller={seller}
            called={called}
            said={said}
            save={save}
            go={setStep}
          />
        )}
        {step === 'say' && (
          <SayIt
            seller={seller}
            save={save}
            go={(next) => {
              setSaid(true);
              setStep(next);
            }}
          />
        )}
        {(step === 'when' || step in DATED) && (
          <WhenNext seller={seller} book={book} pick={onDate} />
        )}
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
