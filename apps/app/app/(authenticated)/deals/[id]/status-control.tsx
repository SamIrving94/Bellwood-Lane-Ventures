'use client';

import { STAGES, stageLabel } from '@/lib/pipeline-stages';
import type { DealStatus } from '@repo/database/generated/client';
import {
  type SheetSeller,
  useSellerSheet,
} from '../../components/seller/seller-sheet';
import { useStageMove } from '../../components/seller/use-stage-move';

/**
 * Move a card to ANY stage, including the ends the board cannot reach.
 * Moving asks for the date that stage needs; closing asks why.
 */

const CLOSE = 'close';

const LOST: DealStatus[] = ['rejected', 'withdrawn'];

export function DealStatusControl({
  seller,
  status,
}: {
  seller: SheetSeller;
  status: DealStatus;
}) {
  const { isPending, move } = useStageMove(seller);
  const ask = useSellerSheet();

  const handleChange = (next: string) => {
    if (next === CLOSE) {
      ask({ seller, step: 'why' });
      return;
    }
    if (
      next === 'completed' &&
      !window.confirm('Is this sale completed? It will leave the pipeline.')
    ) {
      return;
    }
    move(next as DealStatus);
  };

  return (
    <select
      value={status}
      disabled={isPending}
      onChange={(e) => handleChange(e.target.value)}
      className="min-h-9 rounded-full border bg-background px-3 text-sm disabled:opacity-50"
      aria-label="Stage"
    >
      <optgroup label="Pipeline">
        {STAGES.map((s) => (
          <option key={s.key} value={s.key}>
            {s.label}
          </option>
        ))}
      </optgroup>
      <optgroup label="Finish">
        <option value="completed">✓ Completed</option>
        {LOST.includes(status) ? (
          <option value={status}>{stageLabel(status)}</option>
        ) : (
          <option value={CLOSE}>✕ Close it, and say why</option>
        )}
      </optgroup>
    </select>
  );
}
