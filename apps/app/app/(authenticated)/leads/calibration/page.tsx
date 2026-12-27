import { THEME_LABELS } from '@/lib/feedback/insight-schema';
import {
  type ScoreCheck,
  type Signal,
  type Taste,
  checkScores,
} from '@/lib/score-check';
import { signalWords } from '@/lib/score-words';
import { together } from '@/lib/words';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { cn } from '@repo/design-system/lib/utils';
import { buildScorerSuggestions, mergeScorerConfig } from '@repo/scouting';
import { GaugeIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LinkRow } from '../../components/link-row';
import { Page, Panel, Section } from '../../components/page-frame';
import { buttonStyle } from '../../components/seller/button-style';
import { Suggestions } from './suggestions';

export const metadata: Metadata = {
  title: 'How good are the scores? — Kept',
  description: 'What you thought of each home, beside what the scout said',
};

export const dynamic = 'force-dynamic';

const DAYS = 90;
const DAY_MS = 86_400_000;

const homes = (n: number) => together(`${n} ${n === 1 ? 'home' : 'homes'}`);
const times = (n: number) => {
  if (n < 3) {
    return ['never', 'once', 'twice'][n];
  }
  return together(`${n} times`);
};

/** What the sums behind the suggestions call each view. */
const BIAS = {
  'too much': 'over-weighted',
  'too little': 'under-weighted',
  right: 'aligned',
} as const;

const CalibrationPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const [feedback, inUse] = await Promise.all([
    database.founderFeedback.findMany({
      where: {
        targetType: 'scout_lead',
        createdAt: { gte: new Date(Date.now() - DAYS * DAY_MS) },
      },
      orderBy: { createdAt: 'desc' },
      select: { rating: true, overrides: true },
    }),
    database.evalConfig.findFirst({
      where: { evalType: 'lead_scoring', activatedAt: { not: null } },
      orderBy: { version: 'desc' },
      select: { config: true },
    }),
  ]);
  const check = checkScores(feedback);
  const suggestions = buildScorerSuggestions(
    check.signals.map((s) => ({
      label: s.label,
      appearances: s.homes,
      avgRating: s.stars,
      bias: BIAS[s.weight],
    })),
    mergeScorerConfig(inUse?.config ?? null)
  );
  const byLabel = new Map(check.signals.map((s) => [s.label, s]));

  return (
    <Page
      title="How good are the scores?"
      intro={`What you thought of each home, beside what the scout said. From your stars in the last ${DAYS} days.`}
      back={{ title: 'Scout', url: '/leads' }}
      width="text"
      className="gap-8"
    >
      {check.rated === 0 ? <NoneYet /> : <Agreement check={check} />}

      {suggestions.length > 0 && (
        <Section
          title="Worth changing"
          intro="Small changes your stars point to. Nothing changes until you tap."
        >
          <Suggestions
            suggestions={suggestions.map((suggestion) => {
              // The note it came from is in its title, in quotes.
              const label = suggestion.title.split('"')[1] ?? '';
              const signal = byLabel.get(label);
              return {
                name: signalWords(label),
                because: signal
                  ? `You gave homes like that ${signal.stars.toFixed(1)} stars, over ${homes(signal.homes)}.`
                  : '',
                suggestion,
              };
            })}
          />
        </Section>
      )}

      {check.signals.length > 0 && (
        <Section
          title="What the scout looks for"
          intro="And what you thought of the homes that had it. The ones it finds most often come first."
        >
          <Panel flush>
            <ul>
              {check.signals.map((s) => (
                <SignalRow key={s.label} signal={s} />
              ))}
            </ul>
          </Panel>
        </Section>
      )}

      {check.tastes.length > 0 && (
        <Section
          title="What you like and do not like"
          intro="Picked out of your notes on homes."
        >
          <Panel flush>
            <ul>
              {check.tastes.map((t) => (
                <TasteRow key={t.theme} taste={t} />
              ))}
            </ul>
          </Panel>
        </Section>
      )}

      {check.never.length > 0 && (
        <Section title="What you never buy">
          <Panel>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {check.never.map(({ rule, times: said }) => (
                <li key={rule}>
                  {rule.replace(/^./, (c) => c.toUpperCase())}
                  {said > 1 && (
                    <span className="text-muted-foreground">
                      {' '}
                      (you said this {times(said)})
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Panel>
        </Section>
      )}

      <Panel flush>
        <LinkRow
          href="/leads/scorer-config"
          icon={GaugeIcon}
          title="How a home is scored"
        >
          Change what counts for how much
        </LinkRow>
      </Panel>
    </Page>
  );
};

function NoneYet() {
  return (
    <Panel className="flex flex-col items-start gap-4">
      <div>
        <p className="font-semibold text-base">Nothing to compare yet.</p>
        <p className="text-muted-foreground">
          Open a home on Scout and give it stars. After a few, this page shows
          how often the two of you agree with the scout.
        </p>
      </div>
      <Link href="/leads" className={`${buttonStyle(true)} px-5`}>
        Go to Scout
      </Link>
    </Panel>
  );
}

function Agreement({ check }: { check: ScoreCheck }) {
  const parts = [
    { name: 'It scored too low', n: check.tooLow, look: 'bg-info' },
    { name: 'You agreed', n: check.agreed, look: 'bg-good' },
    { name: 'It scored too high', n: check.tooHigh, look: 'bg-warn' },
  ];
  return (
    <Panel>
      <p className="font-semibold text-xl leading-snug">
        You agreed on {check.agreed} of {homes(check.rated)}.
      </p>
      <div aria-hidden className="mt-4 flex h-3 gap-0.5">
        {parts
          .filter((p) => p.n > 0)
          .map((p) => (
            <span
              key={p.name}
              className={cn('min-w-1.5 rounded-full', p.look)}
              style={{ flexGrow: p.n }}
            />
          ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center gap-2">
            <span
              aria-hidden
              className={cn('size-2.5 shrink-0 rounded-full', p.look)}
            />
            {p.name} <strong className="font-semibold">{p.n}</strong>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const WEIGHT: Record<Signal['weight'], { words: string; look: string }> = {
  'too much': { words: 'Counts for too much', look: 'text-warn-ink' },
  'too little': { words: 'Could count for more', look: 'text-info-ink' },
  right: { words: 'About right', look: 'text-muted-foreground' },
};

function SignalRow({ signal: s }: { signal: Signal }) {
  const { words, look } = WEIGHT[s.weight];
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 border-t px-5 py-3.5 first:border-t-0">
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-medium">{signalWords(s.label)}</p>
        <p className="text-muted-foreground text-sm">
          {s.stars.toFixed(1)} stars, over {homes(s.homes)}
        </p>
      </div>
      <p className={cn('font-medium text-sm', look)}>{words}</p>
    </li>
  );
}

function TasteRow({ taste: t }: { taste: Taste }) {
  return (
    <li className="border-t px-5 py-3.5 first:border-t-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="font-medium">{THEME_LABELS[t.theme] ?? t.theme}</p>
        <p className="text-sm">
          <span className={t.liked ? 'text-good-ink' : 'text-muted-foreground'}>
            Liked {times(t.liked)}
          </span>
          <span className="text-muted-foreground">, </span>
          <span
            className={t.disliked ? 'text-bad-ink' : 'text-muted-foreground'}
          >
            disliked {times(t.disliked)}
          </span>
        </p>
      </div>
      {t.quote && (
        <p className="mt-0.5 text-muted-foreground text-sm">“{t.quote}”</p>
      )}
    </li>
  );
}

export default CalibrationPage;
