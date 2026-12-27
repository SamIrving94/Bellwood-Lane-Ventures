'use client';

import { switchOnDealEmailLog } from '@/app/actions/deals/switch-on-email-log';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';

const COPY = {
  missing: {
    lead: 'The email log is not switched on yet.',
    button: 'Switch on the email log',
    note: 'It adds one empty table to the database. Nothing else changes.',
  },
  outdated: {
    lead: 'The email log needs a quick update.',
    button: 'Update the email log',
    note: 'It adds one column to the email log. Nothing is taken away.',
  },
} as const;

/**
 * Shown where the email log would be, while its table is missing or older
 * than the code. One tap puts that right (`switchOnDealEmailLog`), so nobody
 * needs a terminal or the database password.
 */
export function SwitchOnEmailLog({
  state = 'missing',
}: { state?: 'missing' | 'outdated' }) {
  const { busy, save } = useSave();
  const copy = COPY[state];
  return (
    <div className="flex flex-col items-start gap-3 text-base">
      <p>
        <strong className="font-semibold">{copy.lead}</strong> {copy.note}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          save(
            async () => {
              const r = await switchOnDealEmailLog();
              return r.ok ? r : { ok: false as const, error: r.message };
            },
            { say: (r) => ('message' in r ? r.message : null) }
          )
        }
        className={`${buttonStyle(true)} flex-none px-4`}
      >
        {busy ? 'Working…' : copy.button}
      </button>
    </div>
  );
}
