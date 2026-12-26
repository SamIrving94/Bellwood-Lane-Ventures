'use client';

import { saveAndActivateOfferConfig } from '@/app/actions/offer-config/manage';
import { REASONS } from '@/lib/seller-facts';
import type { OfferConfig } from '@repo/valuation';
import { NumbersForm } from '../../components/numbers-form';

/** 0.2 is stored, 20 is shown. One decimal place, so 12.5% stays 12.5%. */
const percent = (share: number) => Math.round(share * 1000) / 10;
const share = (shown: number | undefined) =>
  shown === undefined ? undefined : Math.round(shown * 10) / 1000;

type SellerType = keyof OfferConfig['sellerTypeMargin'];

const reason = (type: SellerType) =>
  type === 'standard' ? 'Any other reason' : (REASONS[type] ?? type);

export function OfferNumbers({
  now,
  first,
}: { now: OfferConfig; first: OfferConfig }) {
  const types = (Object.keys(now.sellerTypeMargin) as SellerType[]).sort(
    (a, b) => now.sellerTypeMargin[b] - now.sellerTypeMargin[a]
  );
  return (
    <NumbersForm
      why
      say="Saved. The next offer uses them."
      groups={[
        {
          title: 'How far under its value we start',
          about:
            'By why they are selling. After this, more comes off for risk, like a short lease or a flood.',
          rows: types.map((type) => ({
            key: type,
            label: reason(type),
            unit: '%',
            now: percent(now.sellerTypeMargin[type]),
            first: percent(first.sellerTypeMargin[type]),
            max: 60,
          })),
        },
        {
          title: 'Lines an offer never crosses',
          about: 'Each one is a share of what the home is worth.',
          status: `Between ${percent(now.floorFraction)}% and ${percent(now.ceilingFraction)}% of its value`,
          rows: [
            {
              key: 'floor',
              label: 'Lowest offer',
              hint: 'Anything under this waits for one of you to check it.',
              unit: '%',
              now: percent(now.floorFraction),
              first: percent(first.floorFraction),
              max: 100,
            },
            {
              key: 'ceiling',
              label: 'Highest offer',
              unit: '%',
              now: percent(now.ceilingFraction),
              first: percent(first.ceilingFraction),
              max: 100,
            },
            {
              key: 'risk',
              label: 'Most we take off for risk',
              unit: '%',
              now: percent(now.totalDiscountCap),
              first: percent(first.totalDiscountCap),
              max: 100,
            },
            {
              key: 'least',
              label: 'Least we stay under its value',
              hint: 'Even for the very best homes.',
              unit: '%',
              now: percent(now.minEffectiveMargin),
              first: percent(first.minEffectiveMargin),
              max: 60,
            },
            {
              key: 'days',
              label: 'How long an offer stands',
              unit: 'days',
              now: now.offerValidityDays,
              first: first.offerValidityDays,
              min: 1,
              max: 90,
            },
          ],
        },
        {
          title: 'When to check a value twice',
          about:
            'A value comes with a range: the lowest and the highest it could be. When the gap is wider than this, we ask one of you to look at the sold homes before any offer.',
          rows: [
            {
              key: 'range',
              label: 'A quick valuation',
              hint: 'The gap, as a share of the value.',
              unit: '%',
              now: percent(now.maxIntervalWidthRatio),
              first: percent(first.maxIntervalWidthRatio),
              max: 100,
            },
            {
              key: 'deepRange',
              label: 'A deep valuation',
              hint: 'The AI’s own range is wider, so this is too.',
              unit: '%',
              now: percent(now.maxDeepIntervalWidthRatio),
              first: percent(first.maxDeepIntervalWidthRatio),
              max: 100,
            },
          ],
        },
      ]}
      onSave={(n, changes) =>
        saveAndActivateOfferConfig(
          {
            // What is not on this page goes back as it is.
            ...now,
            sellerTypeMargin: Object.fromEntries(
              types.map((type) => [type, share(n[type])])
            ),
            floorFraction: share(n.floor),
            ceilingFraction: share(n.ceiling),
            totalDiscountCap: share(n.risk),
            minEffectiveMargin: share(n.least),
            offerValidityDays: n.days,
            maxIntervalWidthRatio: share(n.range),
            maxDeepIntervalWidthRatio: share(n.deepRange),
          },
          changes
        )
      }
    />
  );
}
