'use client';

import { answerBookedCall } from '@/app/actions/deals/booked-call';
import { bringBack, setLostReason } from '@/app/actions/deals/plan';
import type { PickedCall } from '@/lib/seller-details';
import type { NeedKind, NextWords, WroteBy } from '@/lib/needs-you';
import {
  CHASE_LIMIT,
  LOST_REASONS,
  OWN_STEPS,
  STAGES,
  STAGE_ASKS,
} from '@/lib/pipeline-stages';
import type { SellerPerson } from '@/lib/seller-people';
import { together } from '@/lib/words';
import type { DealStatus } from '@repo/database/generated/client';
import { cn } from '@repo/design-system/lib/utils';
import { CalendarIcon, FileTextIcon, RotateCcwIcon } from 'lucide-react';
import { useState } from 'react';
import { PopUpButton } from '../../components/form-pop-up';
import { LinkRow } from '../../components/link-row';
import { Panel } from '../../components/page-frame';
import { Choice, PopUp } from '../../components/pop-up';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { MoveSheet } from '../../components/seller/move-sheet';
import {
  CallButton,
  DoneButton,
  MessageLink,
  SellerButtons,
} from '../../components/seller/seller-buttons';
import { useSellerSheet } from '../../components/seller/seller-sheet';
import { useStageMove } from '../../components/seller/use-stage-move';

/**
 * The top of a seller's Details page: what happens next, the way to say it is
 * done, and how far along they are. The same questions as everywhere else,
 * so a tap here books the next step too.
 */

type Need = { kind: NeedKind; by: WroteBy | null } | null;

type Props = {
  seller: SellerPerson;
  status: DealStatus;
  /** "Not now": off the board, with a day to ask again. */
  parked: boolean;
  closed: boolean;
  need: Need;
  next: NextWords;
  /** Whether a day is set, even one that has gone by. */
  booked: boolean;
  lostReason: string | null;
  /** Tries so far, while the seller is New. */
  tries: number;
  /** The enquiry with an offer letter that is written and not sent. */
  letterFor: string | null;
  picked: PickedCall | null;
};

/** Three tries, then a person closes it (founders, 20 Dec 2026). */
function Tries({ tries }: { tries: number }) {
  const done = Math.min(tries, CHASE_LIMIT);
  return (
    <p className="mt-2 flex items-center gap-2 text-muted-foreground text-sm">
      <span aria-hidden className="flex gap-1">
        {Array.from({ length: CHASE_LIMIT }, (_, i) => (
          <span
            key={i}
            className={cn(
              'size-2 rounded-full',
              i < done ? 'bg-foreground/70' : 'bg-foreground/15'
            )}
          />
        ))}
      </span>
      {done} of {CHASE_LIMIT} tries
    </p>
  );
}

function BackOnTheBoard({ seller }: { seller: SellerPerson }) {
  const ask = useSellerSheet();
  const { busy, save } = useSave();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        save(() => bringBack(seller.dealId), {
          say: null,
          after: () =>
            ask({ seller, step: 'when', book: STAGE_ASKS.contacted }),
        })
      }
      className={buttonStyle(false)}
    >
      <RotateCcwIcon aria-hidden className="size-[1.125rem]" />
      Back on the board
    </button>
  );
}

function ChangeWhy({ dealId, reason }: { dealId: string; reason: string }) {
  const { save } = useSave();
  return (
    <PopUpButton label="Change why" className={buttonStyle(false)}>
      {(popUp) => (
        <PopUp {...popUp} title="Why did it end?">
          <div className="grid grid-cols-2 gap-2">
            {LOST_REASONS.map((r) => (
              <Choice
                key={r}
                title={r}
                hint={r === reason ? 'As it is now' : undefined}
                onClick={() => {
                  popUp.onClose();
                  save(() => setLostReason(dealId, r));
                }}
              />
            ))}
          </div>
        </PopUp>
      )}
    </PopUpButton>
  );
}

function PickTheDate({
  seller,
  parked = false,
  booked,
}: { seller: SellerPerson; parked?: boolean; booked: boolean }) {
  const ask = useSellerSheet();
  const words = booked ? 'Change the date' : 'Pick a date';
  const book =
    seller.job?.kind === 'offer'
      ? { title: 'When do you send the offer?', note: OWN_STEPS.sendOffer }
      : STAGE_ASKS.contacted;
  return (
    <button
      type="button"
      onClick={() =>
        ask(parked ? { seller, step: 'later' } : { seller, step: 'when', book })
      }
      className={buttonStyle(!(booked || parked))}
    >
      <CalendarIcon aria-hidden className="size-[1.125rem]" />
      {parked ? 'Ask another day' : words}
    </button>
  );
}

function Buttons({
  seller,
  status,
  parked,
  closed,
  need,
  booked,
  lostReason,
}: Props) {
  if (need?.kind === 'wrote') {
    return need.by === 'call' ? (
      <>
        <CallButton seller={seller} main />
        <DoneButton seller={seller} />
      </>
    ) : (
      <>
        <MessageLink seller={seller} main />
        <DoneButton seller={seller} />
      </>
    );
  }
  if (parked) {
    return (
      <>
        <BackOnTheBoard seller={seller} />
        <PickTheDate seller={seller} parked booked={booked} />
      </>
    );
  }
  if (closed) {
    return status === 'completed' ? null : (
      <>
        <BackOnTheBoard seller={seller} />
        <ChangeWhy dealId={seller.dealId} reason={lostReason ?? ''} />
      </>
    );
  }
  if (seller.job) {
    return (
      <>
        <DoneButton seller={seller} main />
        {seller.job.kind === 'offer' && (
          <PickTheDate seller={seller} booked={booked} />
        )}
      </>
    );
  }
  return (
    <>
      <PickTheDate seller={seller} booked={booked} />
      <DoneButton seller={seller} />
    </>
  );
}

/**
 * A time they picked. It is only held until one of us says yes: the seller
 * has been told so, and is waiting to hear.
 */
function PickedTime({
  seller,
  call,
}: { seller: SellerPerson; call: PickedCall }) {
  const { busy, save } = useSave();
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(
    call.status === 'confirmed' ? 'yes' : null
  );
  const who = seller.first ?? 'the seller';
  if (answer) {
    return (
      <p className="mt-2 font-medium text-good-ink text-sm">
        {answer === 'yes'
          ? 'You said yes to this time.'
          : `We are asking ${who} to pick another time.`}
      </p>
    );
  }
  const say = (to: 'yes' | 'no') =>
    save(() => answerBookedCall(seller.dealId, call.at, to), {
      say:
        to === 'yes'
          ? `Confirmed. We are telling ${who} now.`
          : `OK. We are asking ${who} to pick another time.`,
      after: () => setAnswer(to),
    });
  return (
    <div className="mt-4 rounded-xl border border-warn-line bg-warn-soft p-4">
      <p className="font-semibold text-base">
        {together(`Can you do ${call.when}?`)}
      </p>
      <p className="mt-0.5 text-sm">
        We are holding it. {seller.first ?? 'The seller'} is waiting for your
        yes.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => say('yes')}
          className={buttonStyle(true)}
        >
          Yes, confirm it
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => say('no')}
          className={buttonStyle(false)}
        >
          I can’t do it
        </button>
      </div>
    </div>
  );
}

/** How far along they are, in one line to read and one tap to change. */
function StageRow({
  seller,
  status,
}: { seller: SellerPerson; status: DealStatus }) {
  const [open, setOpen] = useState(false);
  const stage = useStageMove(seller, status);
  const at = STAGES.findIndex((s) => s.key === stage.status);
  const now = STAGES[at];
  if (!now) {
    return null;
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="group block w-full border-t px-5 pt-3.5 pb-4 text-left outline-offset-[-3px] hover:bg-accent/50 active:bg-accent"
      >
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold text-base">{now.label}</span>
          <span className="whitespace-nowrap text-muted-foreground text-sm">
            {at + 1} of {STAGES.length}
          </span>
          <span className="ml-auto font-semibold text-link text-sm">Move</span>
        </span>
        <span aria-hidden className="mt-2.5 grid grid-cols-6 gap-1.5">
          {STAGES.map((s, i) => (
            <span key={s.key} className="min-w-0">
              <span
                className={cn(
                  'block h-1.5 rounded-full transition-colors duration-300',
                  i <= at ? 'bg-primary' : 'bg-foreground/12'
                )}
              />
              <span
                className={cn(
                  // "Exchanged" is the longest: all six, or none.
                  'mt-1.5 @min-[31rem]/next:block hidden truncate text-xs',
                  i === at
                    ? 'font-semibold text-foreground'
                    : 'text-muted-foreground'
                )}
              >
                {s.label}
              </span>
            </span>
          ))}
        </span>
      </button>
      <MoveSheet
        seller={seller}
        status={stage.status}
        open={open}
        onClose={() => setOpen(false)}
        onMove={stage.move}
      />
    </>
  );
}

export function NextCard(props: Props) {
  const { seller, status, need, next, closed, parked, lostReason, tries } =
    props;
  const { letterFor, picked } = props;
  const lost = closed && status !== 'completed';
  return (
    <Panel
      flush
      className={cn(
        '@container/next',
        need?.kind === 'wrote' && 'border-warn-line'
      )}
    >
      <div data-tour="next" className="p-5">
        <h2 className="font-medium text-muted-foreground text-sm">
          {closed ? 'How it ended' : 'Next'}
        </h2>
        <p
          key={next.line}
          className="mt-0.5 animate-appear font-semibold text-xl leading-snug"
        >
          {lost && lostReason ? lostReason : together(next.line)}
        </p>
        {next.after && (
          <p className="mt-0.5 text-base text-muted-foreground">
            {together(next.after)}
          </p>
        )}
        {status === 'new_lead' && tries > 0 && need?.kind !== 'letgo' && (
          <Tries tries={tries} />
        )}
        {picked && !closed && (
          <PickedTime key={picked.at} seller={seller} call={picked} />
        )}
        {need?.kind === 'letgo' ? (
          <div className="mt-4">
            <SellerButtons seller={seller} kind="letgo" by={null} />
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2 empty:hidden sm:not-empty:grid sm:grid-cols-2">
            <Buttons {...props} />
          </div>
        )}
      </div>
      {letterFor && !closed && (
        <LinkRow
          href={`/quotes/${letterFor}`}
          icon={FileTextIcon}
          title="An offer letter is ready"
        >
          Read it, then send it
        </LinkRow>
      )}
      {!(closed || parked) && <StageRow seller={seller} status={status} />}
    </Panel>
  );
}
