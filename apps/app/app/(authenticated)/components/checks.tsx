import { CheckIcon, XIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Is it working? Each part, and how to mend one that is not. */
export function Checks({
  checks,
}: { checks: { ok: boolean; title: string; fix?: ReactNode }[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {checks.map((c) => {
        const Icon = c.ok ? CheckIcon : XIcon;
        return (
          <li key={c.title} className="flex gap-3">
            <Icon
              aria-label={c.ok ? 'Working' : 'Not working'}
              className={`mt-0.5 size-5 shrink-0 ${c.ok ? 'text-good-ink' : 'text-bad-ink'}`}
            />
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <p className={c.ok ? undefined : 'font-semibold'}>{c.title}</p>
              {!c.ok && c.fix && (
                <p className="text-muted-foreground text-sm">{c.fix}</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
