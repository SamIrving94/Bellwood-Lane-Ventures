'use client';

import {
  postInvestorUpdate,
  registerInvestorInterest,
  removeInvestorInterest,
} from '@/app/actions/deals/investor-interest';
import {
  releaseForResale,
  unreleaseForResale,
} from '@/app/actions/deals/release-for-resale';
import { recordSourcingFee } from '@/app/actions/deals/sourcing-fee';
import { penceFrom, pounds, poundsText } from '@/lib/money';
import type { SourcingFeeStatus } from '@repo/database/generated/client';
import {
  ArrowRightIcon,
  FileTextIcon,
  MegaphoneIcon,
  PlusIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useConfirm } from '../../components/confirm';
import {
  AreaField,
  MoneyField,
  SelectField,
  TextField,
} from '../../components/form';
import {
  FormPopUp,
  PopUpButton,
  type PopUpState,
} from '../../components/form-pop-up';
import { useSave } from '../../components/saving';
import {
  QUIET_BUTTON,
  buttonStyle,
} from '../../components/seller/button-style';

/**
 * Passing a home on. Either we stay in the middle and offer it to our
 * investors at a price (the pack), or we let it go to them for a fee. The
 * seller is never told anything from here.
 */

export type Interest = {
  id: string;
  name: string;
  email: string;
  note: string | null;
  /** They get our news about this home. */
  getsNews: boolean;
  /** They pressed the button on the pack, at this price. */
  fromPackPence: number | null;
};

export type Fee = {
  pence: number | null;
  status: SourcingFeeStatus;
  name: string | null;
  email: string | null;
};

const FEE_WORDS: Record<SourcingFeeStatus, string> = {
  none: 'Not started',
  proposed: 'Asked for',
  agreed: 'Agreed',
  invoiced: 'Invoice sent',
  paid: 'Paid',
};

function AddInterest({ dealId, ...popUp }: PopUpState & { dealId: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  return (
    <FormPopUp
      {...popUp}
      title="Who is interested?"
      yes="Add them"
      say="Added."
      ready={Boolean(name.trim() && email.trim())}
      onSave={() => registerInvestorInterest(dealId, name, email, note)}
    >
      <TextField
        label="Name"
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <TextField
        label="Email"
        type="email"
        autoComplete="off"
        autoCapitalize="none"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <TextField
        label="Note"
        hint="Only we see it. You can leave it empty."
        autoComplete="off"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
    </FormPopUp>
  );
}

const people = (count: number) =>
  count === 1 ? '1 person' : `${count} people`;

function SendNews({
  dealId,
  count,
  ...popUp
}: PopUpState & { dealId: string; count: number }) {
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  return (
    <FormPopUp
      {...popUp}
      title="Send them news"
      hint={`An email to ${people(count)}. The seller does not get it.`}
      yes="Send it"
      say={(r: { notified: number }) => `Sent to ${people(r.notified)}.`}
      ready={Boolean(title.trim())}
      onSave={() => postInvestorUpdate(dealId, title, detail)}
    >
      <TextField
        label="What is the news?"
        hint="One line, like: The survey is booked for next week."
        autoComplete="off"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <AreaField
        label="More about it"
        hint="You can leave this empty."
        value={detail}
        onChange={(e) => setDetail(e.target.value)}
      />
    </FormPopUp>
  );
}

function ChangeFee({
  dealId,
  fee,
  interests,
  ...popUp
}: PopUpState & { dealId: string; fee: Fee; interests: Interest[] }) {
  const [amount, setAmount] = useState(poundsText(fee.pence));
  const [status, setStatus] = useState(fee.status);
  const [name, setName] = useState(fee.name ?? '');
  const [email, setEmail] = useState(fee.email ?? '');
  return (
    <FormPopUp
      {...popUp}
      title="Our fee"
      hint="What an investor pays us to take this home on."
      onSave={() =>
        recordSourcingFee(dealId, {
          feePence: penceFrom(amount),
          status,
          sourcedToName: name || null,
          sourcedToEmail: email || null,
        })
      }
    >
      <MoneyField label="How much?" value={amount} onChange={setAmount} />
      <SelectField
        label="Where is it up to?"
        value={status}
        onChange={(e) => setStatus(e.target.value as SourcingFeeStatus)}
      >
        {Object.entries(FEE_WORDS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      {interests.length > 0 && (
        <div>
          <p className="mb-1.5 font-medium text-sm">Who is taking it?</p>
          <div className="flex flex-wrap gap-2">
            {interests.map((i) => (
              <button
                key={i.id}
                type="button"
                aria-pressed={i.email === email}
                onClick={() => {
                  setName(i.name);
                  setEmail(i.email);
                }}
                className="min-h-11 rounded-full border bg-card px-4 font-medium text-sm hover:bg-accent aria-pressed:border-link aria-pressed:bg-accent"
              >
                {i.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <TextField
        label="Their name"
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <TextField
        label="Their email"
        type="email"
        autoComplete="off"
        autoCapitalize="none"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
    </FormPopUp>
  );
}

function PassItOn({ dealId, ...popUp }: PopUpState & { dealId: string }) {
  const [why, setWhy] = useState('');
  return (
    <FormPopUp
      {...popUp}
      title="Pass this home to investors?"
      hint="We stop buying it ourselves. The card closes, and the home goes on the investors’ list."
      yes="Pass it on"
      say="Passed on. The card is closed."
      ready={Boolean(why.trim())}
      onSave={() => releaseForResale(dealId, why)}
    >
      <TextField
        label="Why are we not buying it?"
        hint="Only we see this. For example: too little profit for us."
        autoComplete="off"
        value={why}
        onChange={(e) => setWhy(e.target.value)}
      />
    </FormPopUp>
  );
}

function InterestRow({ i }: { i: Interest }) {
  const { busy, save } = useSave();
  const confirm = useConfirm();
  const remove = async () => {
    if (
      await confirm({
        title: `Take ${i.name} off?`,
        hint: 'They get no more news about this home.',
        yes: 'Take them off',
        no: 'Keep them',
      })
    ) {
      save(() => removeInvestorInterest(i.id), { say: 'Taken off.' });
    }
  };
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1 text-base leading-snug">
        <p className="font-medium">{i.name}</p>
        <p className="truncate text-muted-foreground text-sm">{i.email}</p>
        {i.fromPackPence !== null && (
          <p className="text-good-ink text-sm">
            Said yes on the pack, at {pounds(i.fromPackPence)}
          </p>
        )}
        {i.note && <p className="text-muted-foreground text-sm">{i.note}</p>}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={remove}
        className={`${QUIET_BUTTON} text-muted-foreground`}
      >
        Take off
      </button>
    </li>
  );
}

function Released({ dealId, why }: { dealId: string; why: string | null }) {
  const { busy, save } = useSave();
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-secondary/70 py-3 pr-3 pl-4">
      <p className="min-w-[min(100%,12rem)] flex-1 text-base leading-snug">
        <span className="font-semibold">On the investors’ list.</span>{' '}
        {why && `We passed because: ${why}`}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          save(() => unreleaseForResale(dealId), {
            say: 'Taken back off the list.',
          })
        }
        className={`${buttonStyle(false)} flex-none px-4`}
      >
        Take it back
      </button>
    </div>
  );
}

export function Investors({
  dealId,
  released,
  why,
  pack,
  interests,
  fee,
}: {
  dealId: string;
  /** Let go to the investors' list. */
  released: boolean;
  why: string | null;
  /** "Out to 4 people, at £210,000". Null when there is none. */
  pack: string | null;
  interests: Interest[];
  fee: Fee;
}) {
  const active = released || pack !== null;
  const news = interests.filter((i) => i.getsNews).length;
  return (
    <>
      {released && <Released dealId={dealId} why={why} />}
      {!released && (
        <p className="mb-4 text-base text-muted-foreground">
          {pack ??
            'Offer this home to our investors at a price, or pass it on to them.'}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {!released && (
          <Link
            href={`/deals/${dealId}/pack`}
            className={`${buttonStyle(false)} flex-none px-4`}
          >
            <FileTextIcon aria-hidden className="size-[1.125rem]" />
            {pack ? 'Open the pack' : 'Make a pack'}
          </Link>
        )}
        {active && (
          <PopUpButton label="Add somebody" icon={PlusIcon}>
            {(popUp) => <AddInterest {...popUp} dealId={dealId} />}
          </PopUpButton>
        )}
        {active && news > 0 && (
          <PopUpButton label="Send them news" icon={MegaphoneIcon}>
            {(popUp) => <SendNews {...popUp} dealId={dealId} count={news} />}
          </PopUpButton>
        )}
        {!released && (
          <PopUpButton label="Pass it on" icon={ArrowRightIcon}>
            {(popUp) => <PassItOn {...popUp} dealId={dealId} />}
          </PopUpButton>
        )}
      </div>
      {active && (
        <>
          {interests.length > 0 && (
            <ul className="mt-5 divide-y border-y">
              {interests.map((i) => (
                <InterestRow key={i.id} i={i} />
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-center gap-3 text-base">
            <p className="min-w-0 flex-1 leading-snug">
              <span className="font-semibold">Our fee:</span>{' '}
              {[
                fee.pence === null ? 'not set' : pounds(fee.pence),
                fee.status !== 'none' && FEE_WORDS[fee.status].toLowerCase(),
                fee.name,
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
            <PopUpButton label="Change" className={QUIET_BUTTON}>
              {(popUp) => (
                <ChangeFee
                  {...popUp}
                  dealId={dealId}
                  fee={fee}
                  interests={interests}
                />
              )}
            </PopUpButton>
          </div>
        </>
      )}
    </>
  );
}
