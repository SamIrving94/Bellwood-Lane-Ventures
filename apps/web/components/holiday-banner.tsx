'use client';

import { noPostHogPageView } from '@/components/cookie-consent';
import { HOLIDAY_BANNER, isHolidayNoticeOn } from '@/lib/holiday';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

/**
 * "Keys under the mat": the Christmas-break notice at the top of every
 * public page (Sam, 18 Dec 2026). Words and dates live in lib/holiday.ts.
 *
 * Client-side on purpose: most public pages are static, so a server check
 * would freeze at build time and the banner would outstay the break. Here
 * the visitor's clock decides, and it vanishes on its own when we are back.
 * Not shown on private token pages or the hidden /journey frames (the same
 * list that keeps PostHog off them).
 */
export function HolidayBanner() {
  const pathname = usePathname() ?? '/';
  const [on, setOn] = useState(false);

  useEffect(() => {
    setOn(isHolidayNoticeOn());
  }, []);

  if (!on || noPostHogPageView(pathname)) {
    return null;
  }

  return (
    <aside
      aria-label="Holiday opening times"
      className="border-hair border-b bg-forest text-cream"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-6 py-3 md:px-10">
        <WreathHouse className="h-11 w-11 shrink-0" />
        <p className="text-[14px] leading-snug md:text-[15px]">
          <span className="font-semibold font-serif text-[16px] md:text-[17px]">
            {HOLIDAY_BANNER.heading}.
          </span>{' '}
          <span className="text-cream/85">{HOLIDAY_BANNER.body}</span>
        </p>
      </div>
    </aside>
  );
}

/** A small house with a wreath on the door. Decorative. */
function WreathHouse({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* roof */}
      <path d="M6 22 L24 7 L42 22" fill="#f7f3ea" />
      <path
        d="M6 22 L24 7 L42 22"
        fill="none"
        stroke="#f7f3ea"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* chimney with a puff of smoke */}
      <rect x="31" y="9" width="4" height="8" fill="#f7f3ea" />
      <circle cx="34" cy="5.5" r="1.6" fill="#f7f3ea" opacity="0.55" />
      <circle cx="37" cy="3" r="1.2" fill="#f7f3ea" opacity="0.35" />
      {/* walls */}
      <rect x="10" y="21" width="28" height="21" fill="#ede7d8" />
      {/* lit window */}
      <rect x="13.5" y="25" width="7" height="6" rx="0.5" fill="#f2c46b" />
      {/* door */}
      <rect x="25" y="27" width="9" height="15" rx="0.8" fill="#1f332b" />
      {/* wreath on the door */}
      <circle
        cx="29.5"
        cy="32"
        r="3"
        fill="none"
        stroke="#2e7d5b"
        strokeWidth="2"
      />
      <circle cx="27.6" cy="30.3" r="0.6" fill="#c33f35" />
      <circle cx="31.6" cy="30.6" r="0.6" fill="#c33f35" />
      <circle cx="29.5" cy="34.9" r="0.6" fill="#c33f35" />
      {/* bow */}
      <path d="M28.3 35.6 L29.5 34.7 L30.7 35.6 Z" fill="#c33f35" />
      {/* mat with a key */}
      <rect x="23" y="42" width="13" height="2.5" rx="0.6" fill="#c33f35" />
      <circle cx="27" cy="41.2" r="0.9" fill="#f2c46b" />
      <rect x="27.6" y="40.9" width="3" height="0.7" fill="#f2c46b" />
    </svg>
  );
}
