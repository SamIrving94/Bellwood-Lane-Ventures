'use client';

import { useInternalSwitch } from '@repo/analytics/posthog/client';
import { isInternalVisitor } from '@repo/analytics/posthog/internal';
import { useEffect, useState } from 'react';

/** The on/off switch for /internal. See packages/analytics/posthog/internal.ts. */
export function InternalSwitch() {
  const flip = useInternalSwitch();
  // null until mounted: the server cannot read this browser's storage.
  const [on, setOn] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    setOn(isInternalVisitor());
  }, []);

  if (on === null) {
    return <div className="mt-8 h-44" aria-hidden />;
  }

  const toggle = () => {
    const next = !on;
    if (flip(next)) {
      setOn(next);
      setBlocked(false);
    } else {
      setBlocked(true);
    }
  };

  return (
    <div className="mt-8 rounded-2xl border border-hair bg-white p-6">
      <output className="block font-semibold text-forest">
        {on
          ? 'This browser is not counted.'
          : 'This browser is counted like any visitor.'}
      </output>
      <p className="mt-2 text-[15px] text-stone-600">
        {on
          ? 'Your visits are marked as ours and left out of the numbers.'
          : 'Visits and forms from here count as if a customer made them.'}
      </p>
      <button
        type="button"
        onClick={toggle}
        className="mt-5 rounded-full bg-leaf px-5 py-2.5 font-semibold text-[14px] text-white transition hover:bg-leaf-dark"
      >
        {on ? 'Count this browser again' : 'Don’t count this browser'}
      </button>
      {blocked && (
        <p className="mt-3 text-[14px] text-red-700">
          This browser won’t save settings (a private window, perhaps), so the
          switch didn’t hold. Try a normal window.
        </p>
      )}
    </div>
  );
}
