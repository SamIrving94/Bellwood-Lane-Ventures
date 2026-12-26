'use client';

import { aboutPounds, penceFrom, pounds, poundsText } from '@/lib/money';
import {
  type Answer,
  CONDITIONS,
  type Levers,
  type Plan,
  ROUTES,
  type Works,
  sumsFor,
} from '@/lib/scout-profit';
import { cn } from '@repo/design-system/lib/utils';
import type { AcquisitionRoute } from '@repo/valuation/src/deal-model';
import type { ConditionLevel } from '@repo/valuation/src/gdv';
import { type ComponentProps, useState } from 'react';
import { Facts } from '../../components/facts';
import { MoneyField, SelectField, TextField } from '../../components/form';

/**
 * What we could make: buy it, do it up, sell it. The answer is at the top and
 * changes as you type. Nothing here is saved, it is for trying things out.
 */

const TONES: Record<Answer['tone'], string> = {
  good: 'border-good-line bg-good-soft',
  warn: 'border-warn-line bg-warn-soft',
  bad: 'border-bad-line bg-bad-soft',
  quiet: 'bg-muted/50',
};

/** A small whole number. While the box is empty the last good one stands. */
function NumberField({
  value,
  onNumber,
  ...box
}: Omit<ComponentProps<typeof TextField>, 'value' | 'onChange'> & {
  value: number;
  onNumber: (n: number) => void;
}) {
  const [text, setText] = useState(String(value));
  return (
    <TextField
      {...box}
      inputMode="numeric"
      value={text}
      onChange={(e) => {
        const typed = e.target.value;
        setText(typed);
        const n = Number(typed.replace('%', ''));
        if (typed.trim() && Number.isFinite(n) && n >= 0) {
          onNumber(n);
        }
      }}
      onBlur={() => setText(String(value))}
    />
  );
}

/** The same for money: an empty box is no offer, or no work to do. */
function PoundsField({
  start,
  onPence,
  ...box
}: Omit<ComponentProps<typeof MoneyField>, 'value' | 'onChange'> & {
  start: number | null;
  onPence: (pence: number | null) => void;
}) {
  const [text, setText] = useState(poundsText(start));
  return (
    <MoneyField
      {...box}
      value={text}
      onChange={(typed) => {
        setText(typed);
        const pence = penceFrom(typed);
        if (pence !== null || !typed.trim()) {
          onPence(pence);
        }
      }}
    />
  );
}

export function Profit({
  start,
  levers,
  works,
}: { start: Plan; levers: Levers; works: Works }) {
  const [plan, setPlan] = useState(start);
  const put = (part: Partial<Plan>) => setPlan((p) => ({ ...p, ...part }));
  const { answer, asItStands, doneUp, most, allIn, backOnLoan } = sumsFor(
    plan,
    levers
  );

  return (
    <div className="@container flex flex-col gap-5">
      <div
        role="status"
        className={cn('rounded-xl border px-4 py-3', TONES[answer.tone])}
      >
        <p className="font-semibold text-base">{answer.title}</p>
        <p className="mt-0.5 text-sm tabular-nums">{answer.words}</p>
      </div>

      <div className="grid @min-[30rem]:grid-cols-2 gap-4">
        <PoundsField
          label="We buy it for"
          start={start.offer}
          onPence={(offer) => put({ offer })}
        />
        <PoundsField
          label="Doing it up costs"
          start={start.works}
          onPence={(pence) => put({ works: pence ?? 0 })}
        />
        <SelectField
          label="The state it is in"
          hint={works.seen ? `From the photo: ${works.seen}` : undefined}
          value={plan.condition}
          onChange={(e) => put({ condition: e.target.value as ConditionLevel })}
        >
          {CONDITIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="How we buy it"
          value={plan.route}
          onChange={(e) => put({ route: e.target.value as AcquisitionRoute })}
        >
          {ROUTES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </SelectField>
        <NumberField
          label="We want back, %"
          value={plan.target}
          onNumber={(target) => put({ target })}
        />
        <NumberField
          label="Months we own it"
          hint="For the cost of a loan."
          value={plan.months}
          onNumber={(months) => put({ months })}
        />
        <NumberField
          label="Extra it sells for, %"
          hint="Over our figure, if the work makes it better than most."
          value={plan.extra}
          onNumber={(extra) => put({ extra })}
        />
      </div>

      <Facts
        facts={[
          {
            label: 'Worth as it stands',
            value: aboutPounds(asItStands),
          },
          { label: 'Sells for, done up', value: aboutPounds(doneUp) },
          {
            label: 'The most to pay',
            value: most ? pounds(most) : 'No price works',
            note: most
              ? `To get ${plan.target}% back. Walk away above this.`
              : undefined,
          },
          ...(allIn === null
            ? []
            : [
                {
                  label: 'It takes, all in',
                  value: aboutPounds(allIn),
                  note: 'With tax, legal costs and selling it.',
                },
              ]),
          ...(backOnLoan === null
            ? []
            : [
                {
                  label: 'If we borrow',
                  value: `${backOnLoan}% back`,
                  note: `On our own money. A loan for 80% of the price, for ${plan.months} months.`,
                },
              ]),
        ]}
      />

      {works.lines.length > 0 && (
        <div>
          <h4 className="font-semibold text-base">
            Where the cost of the work comes from
          </h4>
          <Facts
            className="mt-2"
            facts={works.lines.map((l) => ({
              label: l.label,
              value: aboutPounds(l.pence),
            }))}
          />
          {works.sizeGuessed && (
            <p className="mt-2 text-sm text-warn-ink">
              We do not know its size, so this uses a usual one. A bigger home
              costs more to do up.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
