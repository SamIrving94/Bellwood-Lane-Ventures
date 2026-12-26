import type { FeedbackInsights, InsightTheme } from './feedback/insight-schema';
import { signalWords } from './score-words';

/**
 * How close the scout's score comes to what the two of you thought of the
 * same home. It adds up ratings you have already given; nothing here changes
 * a score. Pure, and tested (__tests__/score-check.test.ts).
 */

export type Rating = {
  /** One to five stars. */
  rating: number;
  overrides: unknown;
};

/** What the scout had said when the home was rated. */
type AtTheTime = {
  scorerScore?: number;
  scoreFactors?: { label: string }[];
};

type Notes = {
  _context?: AtTheTime | null;
  _insights?: FeedbackInsights;
};

/** A signal the scout scores on, and what you thought of homes that had it. */
export type Signal = {
  /** One of the scorer's own notes about it. `signalWords` says it plainly. */
  label: string;
  homes: number;
  stars: number;
  liked: number;
  disliked: number;
  /** The scout makes too much of it, or too little, or has it about right. */
  weight: 'too much' | 'too little' | 'right';
};

export type Taste = {
  theme: InsightTheme;
  liked: number;
  disliked: number;
  /** Something you said about it, in your own words. */
  quote: string | null;
};

export type ScoreCheck = {
  /** Homes with both your stars and the scout's score. */
  rated: number;
  agreed: number;
  tooLow: number;
  tooHigh: number;
  signals: Signal[];
  tastes: Taste[];
  never: { rule: string; times: number }[];
};

/** Within this many points out of 100, we call it the same view. */
const CLOSE = 15;
/** Fewer homes than this could be chance. */
const ENOUGH = 3;

const outOf100 = (stars: number) => ((stars - 1) / 4) * 100;

const weigh = (stars: number): Signal['weight'] => {
  if (stars <= 2.5) {
    return 'too much';
  }
  return stars >= 4 ? 'too little' : 'right';
};

/** Adds to the count kept under a key. */
const bump = <K>(counts: Map<K, number>, key: K) =>
  counts.set(key, (counts.get(key) ?? 0) + 1);

function readSignals(ratings: { rating: number; then: AtTheTime }[]): Signal[] {
  // By what the note is about. "On market 90+ days (120d)" and the same with
  // 121 are one signal: kept apart, neither ever reached three homes.
  const about = new Map<string, { label: string; stars: number[] }>();
  for (const { rating, then } of ratings) {
    for (const { label } of then.scoreFactors ?? []) {
      const key = signalWords(label);
      const seen = about.get(key) ?? { label, stars: [] };
      seen.stars.push(rating);
      about.set(key, seen);
    }
  }
  return [...about.values()]
    .filter(({ stars }) => stars.length >= ENOUGH)
    .map(({ label, stars }) => {
      const average = stars.reduce((a, b) => a + b, 0) / stars.length;
      return {
        label,
        homes: stars.length,
        stars: average,
        liked: stars.filter((s) => s >= 4).length,
        disliked: stars.filter((s) => s <= 2).length,
        weight: weigh(average),
      };
    })
    .sort((a, b) => b.homes - a.homes);
}

function readTastes(notes: FeedbackInsights[]): Taste[] {
  const tastes = new Map<InsightTheme, Taste>();
  const add = (
    { theme, quote }: { theme: InsightTheme; quote?: string | null },
    how: 'liked' | 'disliked'
  ) => {
    const t = tastes.get(theme) ?? {
      theme,
      liked: 0,
      disliked: 0,
      quote: null,
    };
    t[how] += 1;
    t.quote ??= quote || null;
    tastes.set(theme, t);
  };
  for (const note of notes) {
    for (const like of note.likes ?? []) {
      add(like, 'liked');
    }
    for (const dislike of note.dislikes ?? []) {
      add(dislike, 'disliked');
    }
  }
  return [...tastes.values()].sort(
    (a, b) => b.liked + b.disliked - (a.liked + a.disliked)
  );
}

export function checkScores(feedback: Rating[]): ScoreCheck {
  const notes = feedback.map((f) => (f.overrides ?? {}) as Notes);
  const rated = feedback.flatMap((f, i) => {
    const then = notes[i]?._context;
    return then?.scorerScore || Array.isArray(then?.scoreFactors)
      ? [{ rating: f.rating, then }]
      : [];
  });

  let agreed = 0;
  let tooLow = 0;
  let tooHigh = 0;
  for (const { rating, then } of rated) {
    const gap = outOf100(rating) - (then.scorerScore ?? 0);
    if (Math.abs(gap) < CLOSE) {
      agreed += 1;
    } else if (gap > 0) {
      tooLow += 1;
    } else {
      tooHigh += 1;
    }
  }

  const insights = notes.flatMap((n) => (n._insights ? [n._insights] : []));
  const never = new Map<string, number>();
  for (const rule of insights.flatMap((n) => n.dealbreakers ?? [])) {
    bump(never, rule.trim().toLowerCase());
  }
  return {
    rated: rated.length,
    agreed,
    tooLow,
    tooHigh,
    signals: readSignals(rated),
    tastes: readTastes(insights),
    never: [...never]
      .map(([rule, times]) => ({ rule, times }))
      .sort((a, b) => b.times - a.times),
  };
}
