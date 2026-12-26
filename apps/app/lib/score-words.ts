/**
 * The scout's scorer writes its own notes: "On market 90+ days (stale)
 * (120d)", "Priced 12% below area, no condition reason — check why (ROI
 * pending appraisal)". This says each one as a person would. The scorer keeps
 * its own words, because old scores are matched on them. Pure, and tested
 * against every note the real scorer can write (__tests__/score-words.test.ts).
 */

/** Why somebody is selling, as the scout sorts it. */
const REASONS: Record<string, string> = {
  probate: 'Inherited home',
  probate_admin: 'Inherited, with no will',
  receivership: 'A receiver is selling it',
  repossession: 'Repossessed',
  distressed_sale: 'Has to sell',
  mortgage_default: 'Behind on the mortgage',
  divorce: 'Separation',
  lease_expiry: 'The lease is running out',
  empty_property: 'Empty home',
  lapsing_consent: 'Planning permission is running out',
  chain_break: 'Their sale fell through',
  downsizing: 'Moving somewhere smaller',
  relocation: 'Moving away',
  unknown: 'We do not know why they are selling',
};

const sentence = (words: string) => words.replace(/^./, (c) => c.toUpperCase());
const small = (words: string) =>
  words.replace(/^[A-Z](?![A-Z])/, (c) => c.toLowerCase());

export const reasonWords = (key: string): string =>
  REASONS[key] ?? sentence(key.replace(/_/g, ' '));

/** Notes that never change. */
const PLAIN: Record<string, string> = {
  'Quick sale': 'Wants a quick sale',
  'Price reduced': 'The price has come down',
  'Stale listing': 'Slow to sell',
  Unmodernised: 'Needs updating',
  'Back on market': 'Back on the market',
  'Cash only': 'Cash buyers only',
  Auction: 'In an auction',
  'Poor EPC': 'Costs a lot to heat',
  'Distressed sale signal': 'Signs they have to sell',
  'Solicitor identified': 'We know the solicitor',
  'Letters of administration (unplanned)': 'There was no will',
  'Commercial premises (not a standard residential deal)':
    'A business property, not a home',
  'Short lease motivates sale (marriage value)':
    'The short lease is a reason to sell',
  'Priced at the area average (comparable confirms the value)':
    'Asking about what homes here sell for',
  'High-value vs area (equity, no discount)':
    'Asking a lot more than homes here sell for',
  'At or above the area average (equity, no discount)':
    'Asking a bit more than homes here sell for',
  'Value present, area comp was fallback data — not scored':
    'Not enough sold homes nearby to compare',
  'Value present, no area comp': 'No sold homes nearby to compare',
  'Rising market': 'Prices here are going up',
  'Stable market': 'Prices here are steady',
  'Declining market': 'Prices here are going down',
  'Market trend unknown': 'Which way prices are going',
  'Large/HMO property — house AVM unreliable, ROI not credited':
    'Too big, or let by the room, for us to trust the value',
  'AVM has 0 comps — ROI credit removed (unreliable)':
    'No sold homes behind the value, so the money does not count yet',
};

const months = (days: number) => {
  const n = Math.round(days / 30.4);
  return n === 1 ? 'a month' : `${n} months`;
};

type Say = (...found: string[]) => string;

/**
 * Notes with something in them that changes. Each has two readings: about
 * one home, and about all the homes that had it.
 */
const PATTERNS: [note: RegExp, one: Say, all: Say][] = [
  [
    /^On market (\d+)\+ days.*?(?: \((\d+)d\))?$/,
    (_, days) =>
      days
        ? `On the market for ${months(Number(days))}`
        : 'A long time on the market',
    (least) => `On the market for over ${months(Number(least))}`,
  ],
  [
    /^Freshly listed(?: \(\d+d\))?$/,
    () => 'Just come on the market',
    () => 'Just come on the market',
  ],
  [
    /^Accelerating price drops(?: \((\d+) drops?\))?$/,
    (n) =>
      Number(n) > 1
        ? `The price keeps coming down: ${n} times so far`
        : 'The price is coming down fast',
    () => 'The price keeps coming down',
  ],
  [
    /^Listing text: (.+)$/,
    (what) => `The advert says so: ${small(what)}`,
    () => 'Something in the advert’s words',
  ],
  [
    /^Ripe for modernisation — (.+)$/,
    (why) => `Ready to be done up: ${small(why)}`,
    () => 'Ready to be done up',
  ],
  [
    /^Acquisition cap/,
    () => 'That side of the score is full',
    () => 'That side of the score is full',
  ],
  [
    /^Far below area \((\d+)%\) — may not be comparable stock$/,
    (n) =>
      `Asking ${n}% less than homes here sell for. It may be a different kind of home`,
    () => 'Asking far less than homes here sell for',
  ],
  [
    /^Discounted (\d+)% vs area, condition explains it$/,
    (n) =>
      `Asking ${n}% less than homes here sell for, because of its condition`,
    () => 'A lower price, because of its condition',
  ],
  [
    /^Priced (\d+)% below area, no condition reason — check why$/,
    (n) => `Asking ${n}% less than homes here sell for. Find out why`,
    () => 'A lower price, and nothing to say why',
  ],
  [
    /^(?:≥|<)?(\d+)(?:–\d+)?% below market(?: \((-?\d+)% BMV\))?$/,
    (_, n) => (n ? `${n}% under what it is worth` : 'Under what it is worth'),
    (least) => `Over ${least}% under what it is worth`,
  ],
  [
    /^At\/just below market(?: \((-?\d+)% BMV\))?$/,
    () => 'About what it is worth',
    () => 'About what it is worth',
  ],
  [
    /^Cash ROI [^(]*\((-?\d+)%\)$/,
    (n) => `It could make us ${n}% on our cash`,
    () => 'What it could make us',
  ],
  [
    /^Cash ROI (-?\d+)% — below hurdle$/,
    (n) => `It would only make us ${n}% on our cash`,
    () => 'Too little in it for us',
  ],
  [
    /^Cash ROI -?\d+% — loss, no credit$/,
    () => 'It would lose us money',
    () => 'It would lose us money',
  ],
  [
    /^Asking (\d+)% ABOVE market — no BMV$/,
    (n) => `Asking ${n}% more than it is worth`,
    () => 'Asking more than it is worth',
  ],
  [
    /^AVM confidence \w+ — ROI credit/,
    () => 'We are not sure of the value, so the money counts for less',
    () => 'We are not sure of the value',
  ],
  [
    /^(?:Poor|Below-par) EPC \((\w)\)$/,
    (band) => `Costs a lot to heat (energy rating ${band})`,
    () => 'Costs a lot to heat',
  ],
  [
    /^Good EPC \((\w)\)$/,
    (band) => `Cheap to heat (energy rating ${band})`,
    () => 'Cheap to heat',
  ],
  [
    /^(Very short|Short|Long) lease \((\d+)y\)$/,
    (how, years) => `${how} lease: ${years} years left`,
    (how) => `${how} lease`,
  ],
  [
    /^(\d+) planning refusals nearby$/,
    (n) => `Planning was refused nearby ${n} times`,
    () => 'Planning was refused nearby',
  ],
];

/** The scorer adds this to anything it guessed before a valuation. */
const GUESS = / \(ROI pending appraisal\)$/;

function say(note: string, which: 1 | 2): string {
  const label = note.replace(GUESS, '');
  const plain = PLAIN[label];
  if (plain) {
    return plain;
  }
  for (const pattern of PATTERNS) {
    const found = pattern[0].exec(label);
    if (found) {
      return pattern[which](...found.slice(1));
    }
  }
  // "Lease Expiry" is how it writes a kind of seller.
  return REASONS[label.toLowerCase().replace(/\s+/g, '_')] ?? label;
}

/** About one home: "On the market for 4 months". */
export const noteWords = (note: string): string => say(note, 1);

/** About every home that had it: "On the market for over 3 months". */
export const signalWords = (note: string): string => say(note, 2);
