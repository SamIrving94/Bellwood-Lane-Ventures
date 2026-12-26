'use client';

import { generateDealOffer } from '@/app/actions/deals/generate-offer';
import { recordDealEconomics } from '@/app/actions/deals/record-economics';
import { penceFrom, pounds, poundsOr, poundsText } from '@/lib/money';
import { isOfferSent } from '@/lib/offer-label';
import { ukDay } from '@/lib/uk-time';
import { cn } from '@repo/design-system/lib/utils';
import {
  CalculatorIcon,
  Loader2Icon,
  PencilIcon,
  StarIcon,
} from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { MoneyField, TextField } from '../../components/form';
import {
  FormPopUp,
  PopUpButton,
  type PopUpState,
} from '../../components/form-pop-up';
import { PopUp } from '../../components/pop-up';
import { RateForm, VIEWS } from '../../components/rate-form';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';

/**
 * What the home might be worth, what we would pay, and, once it is ours,
 * what we made. A figure Kept worked out is an estimate until a person has
 * sent it, and it says so every time (Sam, 20 Dec 2026).
 */

export type MoneyFacts = {
  dealId: string;
  status: string;
  askingPence: number | null;
  offerPence: number | null;
  worthPence: number | null;
  /** How far under what it is worth, in percent. */
  underPercent: number | null;
  verdict: string | null;
  figure: {
    id: string;
    /** 0 is safe, 100 is not. */
    risk: number;
    when: string;
    market: string | null;
  } | null;
  lastRating: { rating: number; notes: string | null } | null;
  /** From "Agreed" on, or when something is filled in already. */
  showActuals: boolean;
  actuals: Actuals;
};

export type Actuals = {
  acquisitionPricePence: number | null;
  acquiredAt: Date | null;
  refurbCostPence: number | null;
  legalFeesPence: number | null;
  otherCostsPence: number | null;
  exitPricePence: number | null;
  exitedAt: Date | null;
};

const VIEW_WORD = new Map(VIEWS.map((v) => [v.value, v.label]));

function Figure({
  label,
  value,
  hint,
  strong = false,
}: { label: string; value: ReactNode; hint?: string; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd
        className={cn(
          'tabular-nums leading-snug',
          strong ? 'font-semibold text-2xl' : 'font-medium text-base'
        )}
      >
        {value}
      </dd>
      {hint && <dd className="text-muted-foreground text-sm">{hint}</dd>}
    </div>
  );
}

function WorkItOut({ dealId, again }: { dealId: string; again: boolean }) {
  const { busy, save } = useSave();
  const say = (r: Awaited<ReturnType<typeof generateDealOffer>>) => {
    const figure = `Kept’s figure is ${pounds(r.offerPence)}. Nothing was sent.`;
    if (r.assumedPropertyType) {
      return `${figure} The kind of home is not known, so it was worked out as ${r.assumedPropertyType}. Put that right, then try again.`;
    }
    return r.requiresReview
      ? `${figure} It is a long way under what the home is worth, so check it first.`
      : figure;
  };
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => save(() => generateDealOffer(dealId), { say })}
      className={`${buttonStyle(!again)} flex-none px-4`}
    >
      {busy ? (
        <Loader2Icon aria-hidden className="size-[1.125rem] animate-spin" />
      ) : (
        <CalculatorIcon aria-hidden className="size-[1.125rem]" />
      )}
      {busy
        ? 'Looking at sold prices…'
        : again
          ? 'Work it out again'
          : 'Work out a figure'}
    </button>
  );
}

const day = (d: Date | null) => (d ? ukDay(new Date(d)) : '');

/** Profit, and what it is as a share of what we put in. */
function profitFrom(a: {
  paid: number | null;
  sold: number | null;
  costs: number;
}) {
  if (a.paid === null) {
    return { putIn: null, profit: null };
  }
  const putIn = a.paid + a.costs;
  return { putIn, profit: a.sold === null ? null : a.sold - putIn };
}

function Profit({ putIn, profit }: { putIn: number; profit: number | null }) {
  if (profit === null) {
    return <>We have put in {pounds(putIn)}.</>;
  }
  const share = putIn > 0 ? ` (${Math.round((profit / putIn) * 100)}%)` : '';
  return (
    <>
      We put in {pounds(putIn)} and{' '}
      <span
        className={cn(
          'font-semibold',
          profit < 0 ? 'text-bad-ink' : 'text-good-ink'
        )}
      >
        {profit < 0 ? 'lost' : 'made'} {pounds(Math.abs(profit))}
        {share}
      </span>
      .
    </>
  );
}

function ActualsForm({
  dealId,
  saved,
  ...popUp
}: PopUpState & { dealId: string; saved: Actuals }) {
  const [f, setF] = useState({
    paid: poundsText(saved.acquisitionPricePence),
    paidOn: day(saved.acquiredAt),
    works: poundsText(saved.refurbCostPence),
    legal: poundsText(saved.legalFeesPence),
    other: poundsText(saved.otherCostsPence),
    sold: poundsText(saved.exitPricePence),
    soldOn: day(saved.exitedAt),
  });
  const put = (key: keyof typeof f) => (text: string) =>
    setF((was) => ({ ...was, [key]: text }));
  const { putIn, profit } = profitFrom({
    paid: penceFrom(f.paid),
    sold: penceFrom(f.sold),
    costs: [f.works, f.legal, f.other].reduce(
      (sum, text) => sum + (penceFrom(text) ?? 0),
      0
    ),
  });
  return (
    <FormPopUp
      {...popUp}
      title="What we paid and made"
      hint="Fill in what you know. You can come back to the rest."
      onSave={() =>
        recordDealEconomics(dealId, {
          acquisitionPricePence: penceFrom(f.paid),
          acquiredAt: f.paidOn || null,
          refurbCostPence: penceFrom(f.works),
          legalFeesPence: penceFrom(f.legal),
          otherCostsPence: penceFrom(f.other),
          exitPricePence: penceFrom(f.sold),
          exitedAt: f.soldOn || null,
        })
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <MoneyField label="We paid" value={f.paid} onChange={put('paid')} />
        <TextField
          label="On"
          type="date"
          value={f.paidOn}
          onChange={(e) => put('paidOn')(e.target.value)}
        />
      </div>
      <MoneyField
        label="Building work"
        value={f.works}
        onChange={put('works')}
      />
      <MoneyField
        label="Legal and stamp duty"
        value={f.legal}
        onChange={put('legal')}
      />
      <MoneyField
        label="Everything else"
        hint="Loans, bills, insurance."
        value={f.other}
        onChange={put('other')}
      />
      <div className="grid grid-cols-2 gap-3">
        <MoneyField label="Sold for" value={f.sold} onChange={put('sold')} />
        <TextField
          label="On"
          type="date"
          value={f.soldOn}
          onChange={(e) => put('soldOn')(e.target.value)}
        />
      </div>
      {putIn !== null && (
        <p className="rounded-xl bg-secondary/70 px-4 py-3 text-base">
          <Profit putIn={putIn} profit={profit} />
        </p>
      )}
    </FormPopUp>
  );
}

function ActualsBlock({
  dealId,
  actuals,
}: { dealId: string; actuals: Actuals }) {
  const { putIn, profit } = profitFrom({
    paid: actuals.acquisitionPricePence,
    sold: actuals.exitPricePence,
    costs:
      (actuals.refurbCostPence ?? 0) +
      (actuals.legalFeesPence ?? 0) +
      (actuals.otherCostsPence ?? 0),
  });
  return (
    <div className="mt-5 border-t pt-5">
      <h3 className="font-semibold text-base">What we paid and made</h3>
      <p className="mt-1 mb-3 text-base">
        {putIn === null ? (
          <span className="text-muted-foreground">Nothing filled in yet.</span>
        ) : (
          <Profit putIn={putIn} profit={profit} />
        )}
      </p>
      <PopUpButton
        label={putIn === null ? 'Fill it in' : 'Change it'}
        icon={PencilIcon}
      >
        {(popUp) => <ActualsForm {...popUp} dealId={dealId} saved={actuals} />}
      </PopUpButton>
    </div>
  );
}

export function Money(m: MoneyFacts) {
  const sent = isOfferSent(m.status);
  const has = m.offerPence !== null || m.worthPence !== null;
  const under =
    m.underPercent === null ? undefined : Math.round(m.underPercent);
  return (
    <>
      {has ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
          <Figure
            strong
            label={sent ? 'Our offer' : 'What we might pay'}
            value={poundsOr(m.offerPence)}
            hint={sent ? undefined : 'Kept’s guess. Not sent.'}
          />
          <Figure
            strong
            label="Worth about"
            value={poundsOr(m.worthPence)}
            hint={
              under && m.offerPence !== null
                ? under > 0
                  ? `We would be ${under}% under`
                  : `We would be ${-under}% over`
                : undefined
            }
          />
          <Figure
            label="They hope for"
            value={poundsOr(m.askingPence, 'Not said')}
          />
          {m.verdict && (
            <Figure
              label="Kept’s view"
              value={VIEW_WORD.get(m.verdict) ?? m.verdict}
            />
          )}
          {m.figure && (
            <Figure label="Risk" value={`${m.figure.risk} out of 100`} />
          )}
          {m.figure && <Figure label="Worked out" value={m.figure.when} />}
        </dl>
      ) : (
        <p className="text-base text-muted-foreground">
          Kept can work out what this home is worth from homes sold nearby. It
          is only for us. Nothing is sent to anyone.
        </p>
      )}
      {m.figure?.market && (
        <p className="mt-4 text-base text-muted-foreground">
          {m.figure.market}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <WorkItOut dealId={m.dealId} again={has} />
        {m.figure && (
          <PopUpButton label="Is it right?" icon={StarIcon}>
            {(popUp) => (
              <PopUp
                {...popUp}
                title="Is this figure right?"
                hint="Put it right here, and Kept learns from it."
              >
                <RateForm
                  targetType="avm_result"
                  targetId={m.figure?.id ?? ''}
                  question="How close is it?"
                  last={m.lastRating}
                  onSaved={popUp.onClose}
                  corrections={[
                    {
                      key: 'estimatedMarketValuePence',
                      label: 'Worth about',
                      type: 'money',
                      now: m.worthPence,
                    },
                    {
                      key: 'ourOfferPence',
                      label: sent ? 'Our offer' : 'What we might pay',
                      type: 'money',
                      now: m.offerPence,
                    },
                    {
                      key: 'verdict',
                      label: 'The view',
                      type: 'choice',
                      now: m.verdict,
                      choices: VIEWS,
                    },
                  ]}
                />
              </PopUp>
            )}
          </PopUpButton>
        )}
        <Link
          href="/deals/offer-config"
          className="flex min-h-11 items-center px-2 font-semibold text-[15px] text-link"
        >
          How Kept works it out
        </Link>
      </div>
      {m.showActuals && <ActualsBlock dealId={m.dealId} actuals={m.actuals} />}
    </>
  );
}
