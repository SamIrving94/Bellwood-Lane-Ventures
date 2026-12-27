'use client';

import { saveAndActivateConfig } from '@/app/actions/scorer-config/manage';
import { reasonWords } from '@/lib/score-words';
import type { ScorerConfig } from '@repo/scouting/src/scorer-config';
import { NumbersForm } from '../../components/numbers-form';

const LEVELS = [
  { key: 'strong', label: 'Strong' },
  { key: 'viable', label: 'Viable' },
  { key: 'thin', label: 'Thin' },
] as const;

export function ScoreNumbers({
  now,
  first,
}: { now: ScorerConfig; first: ScorerConfig }) {
  const reasons = Object.keys(now.leadTypeScores).sort(
    (a, b) => (now.leadTypeScores[b] ?? 0) - (now.leadTypeScores[a] ?? 0)
  );
  return (
    <NumbersForm
      why
      say="Saved. The next scout uses them."
      groups={[
        {
          title: 'What the score comes to',
          about:
            'Every home gets a score out of 100. These are the lowest scores for each word. Anything under Thin is Weak.',
          rows: LEVELS.map(({ key, label }) => ({
            key: `level.${key}`,
            label,
            unit: 'or more',
            now: now.verdictThresholds[key],
            first: first.verdictThresholds[key],
            max: 100,
          })),
          status: `Strong is ${now.verdictThresholds.strong} or more`,
        },
        {
          title: 'Points for why they are selling',
          about:
            'More points for the reasons that turn into real sellers for you. All together, a seller’s side of the score can reach 40.',
          rows: reasons.map((key) => ({
            key: `reason.${key}`,
            label: reasonWords(key),
            unit: 'points',
            now: now.leadTypeScores[key] ?? 0,
            first: first.leadTypeScores[key] ?? 0,
            max: 40,
          })),
        },
      ]}
      onSave={(numbers, changes) =>
        saveAndActivateConfig(
          {
            // The rest of what is in use goes back as it is, so a number
            // that is not on this page is never quietly put back.
            ...now,
            verdictThresholds: {
              strong: numbers['level.strong'],
              viable: numbers['level.viable'],
              thin: numbers['level.thin'],
            },
            leadTypeScores: Object.fromEntries(
              reasons.map((key) => [key, numbers[`reason.${key}`]])
            ),
          },
          changes
        )
      }
    />
  );
}
