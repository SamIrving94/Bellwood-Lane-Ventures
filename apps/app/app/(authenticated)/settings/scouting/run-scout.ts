'use client';

import { longJob } from '../../components/long-job';
import { tell } from '../../components/notice';

/** Sending the scout out. It is away for up to five minutes. */
const scout = longJob<{ found: number; missed: boolean }>(
  '/api/scout-run',
  'We lost touch with the scout. It may still be looking, so check the Scout page in five minutes.'
);

export const useScoutOut = scout.useOut;

const foundWords = (found: number) =>
  found === 0
    ? 'The scout is back. Nothing new this time.'
    : `The scout is back with ${found} new ${found === 1 ? 'home' : 'homes'}.`;

export async function sendScout(show: () => void, onBack: () => void) {
  const answer = await scout.send();
  if (!answer) {
    return;
  }
  tell(foundWords(answer.found), {
    as: 'news',
    hint: answer.missed
      ? 'Some of the places it asks did not answer.'
      : undefined,
    action: answer.found ? { label: 'See them', onClick: show } : undefined,
  });
  onBack();
}
