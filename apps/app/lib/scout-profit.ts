import {
  type AcquisitionRoute,
  DEFAULT_DEAL_COSTS,
} from '@repo/valuation/src/deal-model';
import {
  type ConditionLevel,
  appraiseDealFromAvm,
} from '@repo/valuation/src/gdv';
import { aboutPounds, pounds, roughly } from './money';
import { bag, number, text } from './scout-words';

/**
 * What we could make on a scouted home: buy it, do it up, sell it. The sums
 * are the deal model's own (`@repo/valuation`); this only picks where they
 * start and says the answer plainly. Pure, so the page can say it before it
 * is opened and the browser can work it out again as you type. Tested
 * (__tests__/scout-profit.test.ts).
 */

export const CONDITIONS: { value: ConditionLevel; label: string }[] = [
  { value: 'turnkey', label: 'Ready to live in' },
  { value: 'dated', label: 'Dated' },
  { value: 'tired', label: 'Tired' },
  { value: 'unmodernised', label: 'Not touched for decades' },
  { value: 'derelict', label: 'Derelict' },
];

export const ROUTES: { value: AcquisitionRoute; label: string }[] = [
  { value: 'private_treaty', label: 'Direct, or through an agent' },
  { value: 'auction_traditional', label: 'At an auction' },
  {
    value: 'auction_modern',
    label: 'At a modern auction (the buyer pays a fee)',
  },
];

export type Plan = {
  /** What we say it is worth, done up. Pence, like every amount here. */
  figure: number;
  condition: ConditionLevel;
  works: number;
  offer: number | null;
  route: AcquisitionRoute;
  /** How far over our figure it sells once done up, in percent. */
  extra: number;
  /** What we want back on what we put in, in percent. */
  target: number;
  months: number;
};

/** The parts of it a founder sets for every home, in Settings. */
export type Levers = {
  discounts?: Partial<Record<ConditionLevel, number>>;
  target?: number;
};

export type Works = {
  lines: { label: string; pence: number }[];
  /** We did not know its size, so the cost rests on a usual one. */
  sizeGuessed: boolean;
  /** What the photos showed, when somebody could tell from them. */
  seen: string | null;
};

const percent = (part: number) => Math.round(part * 100);

const BASE_LINE = /^Base refurb · \w+ · (£[\d,]+)\/m² × (\d+)m²$/;
const TRADE_WORDS: Record<string, string> = {
  'Damp treatment': 'Treating the damp',
  'Structural works': 'Structural work',
  'Clearance / security': 'Clearing and securing it',
  'Garden clearance': 'Clearing the garden',
};

const workWords = (label: string): string =>
  TRADE_WORDS[label] ??
  label.replace(BASE_LINE, 'All through, $1 a square metre for $2 m²');

export function worksOf(rawPayload: unknown): Works {
  const avm = bag(bag(rawPayload).avmFull);
  const lines = Array.isArray(avm.refurbLines) ? avm.refurbLines.map(bag) : [];
  return {
    lines: lines.map((l) => ({
      label: workWords(text(l.label) ?? 'Other work'),
      pence: number(l.pence) ?? 0,
    })),
    sizeGuessed: avm.refurbAssumedFloorArea === true,
    seen: text(avm.inferredCondition) ? text(avm.conditionRationale) : null,
  };
}

/** The usual cost of doing one up, when nobody has worked it out. */
const USUAL_WORKS = 0.12;
const PLAIN_CONDITION: ConditionLevel = 'tired';

const conditionOf = (v: unknown): ConditionLevel =>
  CONDITIONS.find((c) => c.value === v)?.value ?? PLAIN_CONDITION;

/** Where the sums start: what the valuation found, else the usual. */
export function startingPlan(
  rawPayload: unknown,
  figure: number,
  levers: Levers = {}
): Plan {
  const raw = bag(rawPayload);
  const avm = bag(raw.avmFull);
  const asking = number(bag(raw.propertyData).pricePence);
  return {
    figure,
    condition: conditionOf(avm.inferredCondition),
    works: roughly(number(avm.refurbEstimatePence) ?? figure * USUAL_WORKS),
    // Never more than we say it is worth: that would open on a loss that
    // nobody was about to make.
    offer:
      roughly(number(avm.finalOfferPence) ?? 0) ||
      (asking ? Math.min(asking, roughly(figure)) : null),
    route: 'private_treaty',
    extra: 0,
    target: percent(levers.target ?? DEFAULT_DEAL_COSTS.targetCashRoi),
    months: DEFAULT_DEAL_COSTS.finance.holdMonths,
  };
}

export type Answer = {
  tone: 'good' | 'warn' | 'bad' | 'quiet';
  title: string;
  words: string;
};

export type Sums = {
  asItStands: number;
  doneUp: number;
  /** The most we could pay and still make what we want. Null: no price works. */
  most: number | null;
  /** Everything it would take, bought and done up and sold. */
  allIn: number | null;
  /** The profit, in pence, and as a share of what we put in. */
  profit: number | null;
  back: number | null;
  /** The same share when we borrow to buy it. */
  backOnLoan: number | null;
  answer: Answer;
};

function answerFor(plan: Plan, sums: Omit<Sums, 'answer'>): Answer {
  const { profit, back, most } = sums;
  const worksAt = most
    ? ` It works at ${pounds(most)} or less.`
    : ' With this much work it does not add up at any price.';
  if (profit === null || back === null) {
    return {
      tone: 'quiet',
      title: 'Put in an offer to see what we would make',
      words: most
        ? `We could pay up to ${pounds(most)} and still get ${plan.target}% back.`
        : 'With this much work it does not add up at any price.',
    };
  }
  const made = `We would make ${aboutPounds(profit)}, which is ${back}% on top of what we put in.`;
  if (back >= plan.target) {
    return { tone: 'good', title: 'It adds up', words: made };
  }
  if (profit > 0) {
    return {
      tone: 'warn',
      title: 'Not enough in it',
      words: `${made} We want ${plan.target}%.${worksAt}`,
    };
  }
  return {
    tone: 'bad',
    title: 'We would lose money',
    words: `We would be ${aboutPounds(-profit)} down.${worksAt}`,
  };
}

export function sumsFor(plan: Plan, levers: Levers = {}): Sums {
  const { gdv, appraisal, maxOfferPence } = appraiseDealFromAvm({
    avmPointEstimatePence: plan.figure,
    conditionLevel: plan.condition,
    conditionDiscounts: levers.discounts,
    premiumUpliftFraction: plan.extra / 100,
    refurbPence: plan.works,
    route: plan.route,
    offerPence: plan.offer || undefined,
    targetRoi: plan.target / 100,
    config: {
      ...DEFAULT_DEAL_COSTS,
      finance: {
        ...DEFAULT_DEAL_COSTS.finance,
        holdMonths: Math.max(1, plan.months),
      },
    },
  });
  const sums = {
    asItStands: gdv.asIsValuePence,
    doneUp: gdv.gdvPence,
    // Down, never up: it has to still be true at the price we say.
    most:
      roughly(maxOfferPence, Math.floor) > 0
        ? roughly(maxOfferPence, Math.floor)
        : null,
    allIn: appraisal?.cash.totalOutlayPence ?? null,
    profit: appraisal?.cash.profitPence ?? null,
    back: appraisal ? percent(appraisal.cash.roi) : null,
    backOnLoan: appraisal ? percent(appraisal.financed.roi) : null,
  };
  return { ...sums, answer: answerFor(plan, sums) };
}

/** The same, in one line, for while it is folded away. */
export function profitLine({ profit, answer }: Sums): string {
  if (profit === null) {
    return 'Put in an offer to see';
  }
  return profit > 0
    ? `${answer.title}. ${aboutPounds(profit)} at our offer`
    : `${aboutPounds(-profit)} down at our offer`;
}
