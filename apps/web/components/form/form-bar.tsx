'use client';

import { cn } from '@repo/design-system/lib/utils';
import { useEffect, useState } from 'react';

/**
 * A way back to the form from anywhere on a long page, on a phone. It stays
 * out of the way while the form or the end of the page is on screen: the old
 * bar was always there, and sat on top of the boxes people were typing in.
 */
export function FormBar({ label }: { label: string }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const inView = new Set<Element>();
    // The first report can come before there is anything to be past.
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          inView.add(e.target);
        } else {
          inView.delete(e.target);
        }
      }
      const form = document.getElementById('offer');
      const past = (form?.getBoundingClientRect().bottom ?? 1) < 0;
      setShown(past && inView.size === 0);
    });
    for (const el of document.querySelectorAll('#offer, [data-form-bar-off]')) {
      seen.observe(el);
    }
    return () => seen.disconnect();
  }, []);

  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-0 z-[32] border-hair border-t bg-cream px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[transform,visibility] duration-200 md:hidden',
        shown ? 'visible translate-y-0' : 'invisible translate-y-full'
      )}
    >
      <a
        className="flex min-h-12 items-center justify-center rounded-full bg-leaf px-6 py-2 text-center font-semibold text-[1.0625rem] text-white leading-tight"
        href="#offer"
        onClick={(e) => {
          // By hand: following the link adds a stop to the phone's Back.
          e.preventDefault();
          const form = document.getElementById('offer');
          form?.scrollIntoView({ block: 'start' });
          form?.querySelector('h2')?.focus({ preventScroll: true });
        }}
      >
        {label}
      </a>
    </div>
  );
}
