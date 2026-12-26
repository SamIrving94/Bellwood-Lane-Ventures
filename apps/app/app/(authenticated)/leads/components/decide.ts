import { type TriageStatus, setLeadTriage } from '@/app/actions/leads/triage';
import type { ScoutStatus } from '@/lib/scout-ask';
import { toast } from 'sonner';
import { sayNotSaved, tried } from '../../components/saving';

/**
 * What we are doing with a scouted home: on the shortlist, watching it, or
 * not for us. It shows on the tap, is saved behind it, and can be undone.
 */

/** Null: where the database has it. */
export type Show = (at: ScoutStatus | null) => void;

const SAID: Record<TriageStatus, string> = {
  shortlisted: 'On your shortlist.',
  watching: 'You are watching it.',
  passed: 'Passed.',
  new: 'Back with the new ones.',
};

const SHOW_MS = 8000;
/** One at a time: going down a list quickly must not stack them up. */
const TOAST = 'scout-decision';

export async function decide(
  home: { id: string; status: ScoutStatus },
  to: TriageStatus,
  show: Show,
  onSaved?: () => void,
  onUndone?: () => void
) {
  const undo = async () => {
    const back = home.status as TriageStatus;
    show(back);
    const r = await tried(() => setLeadTriage(home.id, back));
    if (r.ok) {
      onSaved?.();
      onUndone?.();
      toast('Put back as it was.', { id: TOAST });
    } else {
      show(to);
      sayNotSaved(r, undo);
    }
  };
  show(to);
  const r = await tried(() => setLeadTriage(home.id, to));
  if (!r.ok) {
    show(null);
    sayNotSaved(r, () => decide(home, to, show, onSaved, onUndone));
    return;
  }
  onSaved?.();
  toast(SAID[to], {
    id: TOAST,
    duration: SHOW_MS,
    action: { label: 'Undo', onClick: undo },
  });
}
