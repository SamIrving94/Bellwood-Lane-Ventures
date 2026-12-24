'use client';

import { type StepChoice, nextStepChoices } from '@/lib/next-step-choices';
import { LOST_REASONS, NOT_NOW_CHOICES } from '@/lib/pipeline-stages';
import { type SellerPerson, readablePhone } from '@/lib/seller-people';
import type { OutcomeInput } from '@/lib/seller-outcome';
import {
  readUkTime,
  ukAt,
  ukDayTitle,
  ukInputValue,
  ukMonthsAt,
} from '@/lib/uk-time';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@repo/design-system/components/ui/dialog';
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  type LucideIcon,
  PhoneIcon,
  PhoneMissedIcon,
  XIcon,
} from 'lucide-react';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useState,
} from 'react';
import { toast } from 'sonner';
import { useSellerTap } from './use-seller-tap';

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
  'dealId' | 'first' | 'phone' | 'keep' | 'waiting'
>;

export type SheetRequest = {
  seller: SheetSeller;
  /** Where to start. Default: "How did it go?". */
  step?: Step;
  /** They tapped Call, so closing or "Not now" also logs a call. */
  called?: boolean;
  /** Only a date is wanted, no call: after a stage move, say. */
  book?: { title: string; note: string };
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
  const show = useCallback((ask: SheetRequest) => {
    // The last "Saved, Undo" sits where this sheet's answers are.
    toast.dismiss();
    setRequest((last) => ({ id: (last?.id ?? 0) + 1, ask }));
    setOpen(true);
  }, []);
  return (
    <SheetContext.Provider value={show}>
      {children}
      {request && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            // A sheet from the bottom on a phone, a small window on a computer.
            className="top-auto bottom-0 left-0 max-h-[92dvh] max-w-none translate-x-0 translate-y-0 gap-5 overflow-y-auto rounded-t-3xl rounded-b-none px-5 pt-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:top-[50%] sm:bottom-auto sm:left-[50%] sm:max-w-md sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-3xl"
            data-testid="seller-sheet"
          >
            <Steps
              key={request.id}
              ask={request.ask}
              onDone={() => setOpen(false)}
            />
          </DialogContent>
        </Dialog>
      )}
    </SheetContext.Provider>
  );
}

function Title({ title, hint }: { title: string; hint?: string }) {
  return (
    <DialogHeader className="pr-8 text-left">
      <DialogTitle className="font-[family-name:var(--font-fraunces)] font-medium text-2xl leading-tight">
        {title}
      </DialogTitle>
      {/* Radix wants a description; without one, screen readers get none. */}
      <DialogDescription className={hint ? 'text-base' : 'sr-only'}>
        {hint ?? 'Pick one.'}
      </DialogDescription>
    </DialogHeader>
  );
}

function Choice({
  icon: Icon,
  title,
  hint,
  onClick,
  disabled,
}: {
  icon?: LucideIcon;
  title: string;
  hint?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-16 w-full items-center gap-4 rounded-2xl border bg-card px-4 py-2.5 text-left transition active:scale-[0.99] active:bg-accent disabled:opacity-50 md:hover:bg-accent"
    >
      {Icon && <Icon aria-hidden className="h-6 w-6 shrink-0 text-primary" />}
      <span className="min-w-0">
        <span className="block font-semibold text-base">{title}</span>
        {hint && (
          <span className="block text-muted-foreground text-sm">{hint}</span>
        )}
      </span>
    </button>
  );
}

function Steps({ ask, onDone }: { ask: SheetRequest; onDone: () => void }) {
  const { seller, called = false } = ask;
  const [step, setStep] = useState<Step>(ask.step ?? 'how');
  const { isPending, tap } = useSellerTap(seller.dealId);
  const save = (outcome: OutcomeInput) => tap(outcome, onDone);
  const start = ask.step ?? 'how';
  const back =
    step === start ? null : (
      <button
        type="button"
        onClick={() => setStep(start)}
        className="mx-auto min-h-11 px-5 font-medium text-muted-foreground"
      >
        Go back
      </button>
    );

  if (step === 'when') {
    return (
      <>
        <WhenNext ask={ask} busy={isPending} save={save} />
        {back}
      </>
    );
  }
  if (step === 'later') {
    return (
      <>
        <AskLater
          busy={isPending}
          pick={(months) => save({ kind: 'not_now', months, called })}
        />
        {back}
      </>
    );
  }
  if (step === 'why') {
    return (
      <>
        <Title
          title={`Why close ${seller.first ?? 'this seller'}?`}
          hint="Nothing is deleted. You can bring them back."
        />
        {/* Straight from a card, "How did it go?" has not offered this yet. */}
        {start === 'why' && (
          <Choice
            icon={ClockIcon}
            title="Not now"
            hint="Do not close. We ask them again later"
            disabled={isPending}
            onClick={() => setStep('later')}
          />
        )}
        <div className="grid grid-cols-2 gap-2">
          {LOST_REASONS.map((reason) => (
            <Choice
              key={reason}
              title={reason}
              disabled={isPending}
              onClick={() => save({ kind: 'close', reason, called })}
            />
          ))}
        </div>
        {back}
      </>
    );
  }
  return (
    <HowItWent
      seller={seller}
      called={called}
      busy={isPending}
      save={save}
      go={setStep}
    />
  );
}

function HowItWent({
  seller,
  called,
  busy,
  save,
  go,
}: {
  seller: SheetSeller;
  called: boolean;
  busy: boolean;
  save: (outcome: OutcomeInput) => void;
  go: (step: Step) => void;
}) {
  return (
    <>
      <Title
        title={`How did it go${seller.first ? ` with ${seller.first}` : ''}?`}
        hint={
          called && seller.phone
            ? `Ringing ${readablePhone(seller.phone)}`
            : undefined
        }
      />
      <div className="grid gap-2">
        {seller.waiting && !called && (
          <Choice
            icon={CheckIcon}
            title="No reply needed"
            hint="Take them off the list"
            disabled={busy}
            onClick={() => save({ kind: 'seen', at: null })}
          />
        )}
        <Choice
          icon={PhoneMissedIcon}
          title="No answer"
          hint="The next try books itself"
          disabled={busy}
          onClick={() => save({ kind: 'no_answer' })}
        />
        <Choice
          icon={PhoneIcon}
          title="Spoke to them"
          hint="Pick when you talk next"
          disabled={busy}
          onClick={() => go('when')}
        />
        <Choice
          icon={ClockIcon}
          title="Not now"
          hint="We ask them again later"
          disabled={busy}
          onClick={() => go('later')}
        />
        <Choice
          icon={XIcon}
          title="Not for us"
          hint="Close this seller"
          disabled={busy}
          onClick={() => go('why')}
        />
      </div>
    </>
  );
}

const PICKED_IN_TWO_DAYS = 2;

function WhenNext({
  ask: { seller, book },
  busy,
  save,
}: {
  ask: SheetRequest;
  busy: boolean;
  save: (outcome: OutcomeInput) => void;
}) {
  const now = new Date();
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState(
    ukInputValue(ukAt(now, PICKED_IN_TWO_DAYS, 10))
  );
  const date = readUkTime(picked);
  const choose = (at: Date | null) => {
    const said = note.trim();
    if (book) {
      if (at) {
        save({
          kind: 'book',
          at: at.toISOString(),
          note: said || book.note,
        });
      }
      return;
    }
    save({ kind: 'spoke', at: at?.toISOString() ?? null, note: said || null });
  };
  const { keep } = seller;
  const choices: StepChoice[] = nextStepChoices(now);
  return (
    <>
      <Title
        title={book?.title ?? 'When do you talk next?'}
        hint={`${seller.first ?? 'This seller'} is off your list until then.`}
      />
      <div className="grid grid-cols-2 gap-2">
        {keep && !book && (
          <Choice
            title="As booked"
            hint={keep.label}
            disabled={busy}
            // No date sent: the one on the card stands, with its own note.
            onClick={() => choose(note.trim() ? new Date(keep.at) : null)}
          />
        )}
        {choices.map((c) => (
          <Choice
            key={c.label}
            title={c.label}
            hint={c.when}
            disabled={busy}
            onClick={() => choose(c.at)}
          />
        ))}
        {!picking && (
          <Choice
            icon={CalendarIcon}
            title="Pick a day"
            disabled={busy}
            onClick={() => setPicking(true)}
          />
        )}
      </div>
      {picking && (
        <div className="flex gap-2">
          <label htmlFor="sheet-when" className="sr-only">
            Day and time
          </label>
          <input
            id="sheet-when"
            type="datetime-local"
            value={picked}
            min={ukInputValue(now)}
            onChange={(e) => setPicked(e.target.value)}
            className="min-h-12 min-w-0 flex-1 rounded-xl border bg-card px-3 text-base"
          />
          <button
            type="button"
            disabled={busy || !date}
            onClick={() => date && choose(date)}
            className="min-h-12 rounded-xl bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-50"
          >
            Book it
          </button>
        </div>
      )}
      <div>
        <label
          htmlFor="sheet-note"
          className="block text-muted-foreground text-sm"
        >
          A note, if you want. Type it first, then pick a day.
        </label>
        <input
          id="sheet-note"
          value={note}
          maxLength={500}
          autoComplete="off"
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ask about the keys"
          className="mt-1.5 min-h-12 w-full rounded-xl border bg-card px-4 text-base"
        />
      </div>
    </>
  );
}

function AskLater({
  busy,
  pick,
}: {
  busy: boolean;
  pick: (months: 1 | 3 | 6) => void;
}) {
  const now = new Date();
  return (
    <>
      <Title
        title="When do we ask again?"
        hint="They leave the board until then."
      />
      <div className="grid gap-2">
        {NOT_NOW_CHOICES.map(({ months, label }) => (
          <Choice
            key={months}
            icon={ClockIcon}
            title={`In ${label}`}
            hint={ukDayTitle(ukMonthsAt(now, months, 10), now)}
            disabled={busy}
            onClick={() => pick(months)}
          />
        ))}
      </div>
    </>
  );
}
