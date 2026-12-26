import { setLeadTriage } from '@/app/actions/leads/triage';
import type { ScoutStatus } from '@/lib/scout-ask';
import { decider } from '../../components/decide';

/** Shortlist, Watch, Pass, or put back with the new ones. */
export const decide = decider<ScoutStatus>(
  // The Pipeline is not a choice here: it is a move of its own (convert.ts).
  async (id, to) => to !== 'converted' && setLeadTriage(id, to),
  {
    shortlisted: 'On your shortlist.',
    watching: 'You are watching it.',
    passed: 'Passed.',
    new: 'Back with the new ones.',
    converted: 'In the Pipeline.',
  }
);
