'use client';

import { saveValuationConfig } from '@/app/actions/valuation-config/save';
import { CONDITIONS } from '@/lib/scout-profit';
import type { ValuationConfig } from '@repo/valuation';
import { NumbersForm } from '../../components/numbers-form';

/** What the AI says when it has looked at the photos. */
const LOOKS: Record<string, string> = {
  pristine: 'Like new',
  fair: 'Fair',
  tired: 'Tired',
  distressed: 'In a bad way',
  derelict: 'Derelict',
};

const PROBLEMS: Record<string, string> = {
  no_kitchen: 'No kitchen',
  no_bathroom: 'No bathroom',
  roof_damage: 'Damaged roof',
  damp_visible: 'Damp',
  structural_concern: 'Cracks or movement',
  fire_damage: 'Fire damage',
  boarded_windows: 'Boarded-up windows',
  broken_windows: 'Broken windows',
  squatting_signs: 'Clearing it, and making it safe',
  overgrown_garden: 'Overgrown garden',
};

const percent = (share: number) => Math.round(share * 100);
const pounds = (pence: number | undefined) => Math.round((pence ?? 0) / 100);

/** The ones we have words for, in the order above. */
const pick = (
  names: Record<string, string>,
  numbers: Record<string, number>
): [key: string, label: string][] =>
  Object.entries(names).filter(([key]) => key in numbers);

export function ValueNumbers({
  now,
  first,
}: { now: ValuationConfig; first: ValuationConfig }) {
  const looks = pick(LOOKS, now.refurbPerSqm);
  const problems = pick(PROBLEMS, now.refurbFlagCosts);
  return (
    <NumbersForm
      say="Saved. The next valuation uses them."
      groups={[
        {
          title: 'What comes off for its condition',
          about:
            'How much less it is worth today than the same home in normal condition.',
          rows: CONDITIONS.map(({ value, label }) => ({
            key: `off.${value}`,
            label,
            unit: '%',
            now: percent(now.conditionDiscounts[value]),
            first: percent(first.conditionDiscounts[value]),
            max: 60,
          })),
        },
        {
          title: 'What the work costs',
          about:
            'For each square metre, by how it looks in the photos. We times this by the size of the home.',
          rows: looks.map(([key, label]) => ({
            key: `work.${key}`,
            label,
            unit: '£ a m²',
            now: pounds(now.refurbPerSqm[key]),
            first: pounds(first.refurbPerSqm[key]),
            max: 5000,
          })),
        },
        {
          title: 'Extra for each problem',
          about: 'Added on top when the photos show one of these.',
          rows: problems.map(([key, label]) => ({
            key: `problem.${key}`,
            label,
            unit: '£',
            now: pounds(now.refurbFlagCosts[key]),
            first: pounds(first.refurbFlagCosts[key]),
            max: 100_000,
          })),
        },
        {
          title: 'The profit we want',
          about: 'This decides the most we can pay.',
          status: `${percent(now.targetCashRoi)}% on the cash we put in`,
          rows: [
            {
              key: 'profit',
              label: 'On the cash we put in',
              unit: '%',
              now: percent(now.targetCashRoi),
              first: percent(first.targetCashRoi),
              max: 100,
            },
            {
              key: 'size',
              label: 'Size, when we do not know it',
              hint: 'Used when it has no energy certificate.',
              unit: 'm²',
              now: now.defaultFloorAreaSqm,
              first: first.defaultFloorAreaSqm,
              min: 10,
              max: 1000,
            },
          ],
        },
      ]}
      onSave={(n) =>
        saveValuationConfig({
          conditionDiscounts: Object.fromEntries(
            CONDITIONS.map(({ value }) => [
              value,
              (n[`off.${value}`] ?? 0) / 100,
            ])
          ),
          // What we have no words for goes back as it is.
          refurbPerSqm: {
            ...now.refurbPerSqm,
            ...Object.fromEntries(
              looks.map(([key]) => [key, (n[`work.${key}`] ?? 0) * 100])
            ),
          },
          refurbFlagCosts: {
            ...now.refurbFlagCosts,
            ...Object.fromEntries(
              problems.map(([key]) => [key, (n[`problem.${key}`] ?? 0) * 100])
            ),
          },
          defaultFloorAreaSqm: n.size,
          targetCashRoi: (n.profit ?? 0) / 100,
        })
      }
    />
  );
}
