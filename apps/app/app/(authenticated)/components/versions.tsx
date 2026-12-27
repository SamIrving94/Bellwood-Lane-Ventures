'use client';

import { shortDay, ukClock } from '@/lib/uk-time';
import { FoldRow } from './fold-row';
import { Panel } from './page-frame';
import { useSave } from './saving';
import { QUIET_BUTTON } from './seller/button-style';

export type Version = {
  version: number;
  description: string | null;
  createdAt: Date;
};

/** Every set of numbers we have used, and a way back to any of them. */
export function Versions({
  versions,
  inUse,
  onRestore,
}: {
  /** Newest first. */
  versions: Version[];
  inUse: number | null;
  onRestore: (version: number) => Promise<unknown>;
}) {
  const { busy, save } = useSave();
  const [last] = versions;
  if (!last) {
    return null;
  }
  return (
    <Panel flush>
      <FoldRow
        title="Numbers we have used before"
        status={`Last changed ${shortDay(last.createdAt)}`}
      >
        <ul className="-mb-3">
          {versions.map((v) => (
            <li
              key={v.version}
              className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-1 border-t py-2.5 first:border-t-0"
            >
              <div className="min-w-[min(100%,9rem)] flex-1 [overflow-wrap:anywhere]">
                <p className="font-medium">
                  {shortDay(v.createdAt)}, {ukClock(v.createdAt)}
                </p>
                <p className="text-muted-foreground text-sm">
                  {v.description ?? 'No note'}
                </p>
              </div>
              {v.version === inUse ? (
                <span className="shrink-0 px-3 font-medium text-good-ink text-sm">
                  In use now
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    save(() => onRestore(v.version), {
                      say: `Back to the numbers from ${shortDay(v.createdAt)}.`,
                    })
                  }
                  className={QUIET_BUTTON}
                >
                  Use these
                </button>
              )}
            </li>
          ))}
        </ul>
      </FoldRow>
    </Panel>
  );
}
