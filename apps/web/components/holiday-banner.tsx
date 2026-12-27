'use client';

import { noPostHogPageView } from '@/components/cookie-consent';
import { HOLIDAY_BACK_ON, HOLIDAY_BANNER } from '@/lib/holiday';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { CSSProperties } from 'react';

/**
 * "Keys under the mat": the Christmas-break notice at the top of every
 * public page (Sam, 18 Dec 2026), plus a light snowfall over the rest of the
 * page (Sam, 19 Dec: "bigger, and some nice animation on the rest of the
 * site"). Words and dates live in lib/holiday.ts.
 *
 * It is in the page from the start, so nothing jumps down when it arrives.
 * Most pages are built once and served for days, so the line of script in
 * front of it asks the visitor's own clock, before anything is drawn, and
 * hides it once we are back. The layout leaves it out of any page built
 * after that; only the layout asks, so the two can never disagree.
 *
 * Not shown on private token pages or the hidden /journey frames (the same
 * list that keeps PostHog off them).
 *
 * Motion is CSS only, never blocks a click (pointer-events: none), and is
 * switched off for anyone who asks their device for reduced motion.
 */
export function HolidayBanner() {
  const pathname = usePathname() ?? '/';
  if (noPostHogPageView(pathname)) {
    return null;
  }

  return (
    <>
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: our own fixed text, no input.
        dangerouslySetInnerHTML={{
          __html: `if(Date.now()>=Date.parse('${HOLIDAY_BACK_ON}T00:00:00Z'))document.documentElement.classList.add('kept-we-are-back')`,
        }}
      />
      <style>{HOLIDAY_CSS}</style>
      <aside
        aria-label="Holiday opening times"
        className="on-dark kept-holiday relative overflow-hidden bg-forest text-cream"
      >
        <Snow count={26} tone="light" />
        <div className="rail relative flex items-start gap-4 py-3.5 sm:items-center md:gap-7 md:py-6">
          <WreathHouse className="h-11 w-11 shrink-0 md:h-20 md:w-20" />
          <div className="flex-1">
            <p className="font-bold font-serif text-[1.25rem] leading-tight md:text-[1.75rem]">
              {HOLIDAY_BANNER.heading}
              <span className="text-wax-light">.</span>
            </p>
            <p className="mt-1 max-w-[62ch] text-[1rem] text-cream leading-[1.45] md:mt-1.5 md:text-[1.0625rem]">
              {HOLIDAY_BANNER.body}
            </p>
          </div>
          <Link
            className="hidden min-h-12 shrink-0 items-center rounded-full bg-cream px-6 font-semibold text-[1rem] text-forest transition-colors hover:bg-soft lg:inline-flex"
            href="/sell#offer"
          >
            Leave us a note
          </Link>
        </div>
      </aside>
      {/* The rest of the page: a few soft flakes, behind the words. In front
          of them they landed on what people were reading. */}
      <div aria-hidden="true" className="kept-snow-page kept-holiday">
        <Snow count={22} tone="soft" />
      </div>
    </>
  );
}

/**
 * Flakes at fixed, made-up positions (no randomness, so every visit and
 * every render looks the same). Each gets its own size, speed and delay.
 */
function Snow({ count, tone }: { count: number; tone: 'light' | 'soft' }) {
  const flakes = Array.from({ length: count }, (_, i) => {
    const left = (i * 37 + 11) % 100;
    const size = 3 + ((i * 7) % 5);
    const duration = 9 + ((i * 5) % 9);
    const delay = -((i * 13) % 17);
    const drift = (i % 2 === 0 ? 1 : -1) * (10 + ((i * 3) % 20));
    return { left, size, duration, delay, drift, key: i };
  });
  return (
    <div aria-hidden="true" className="kept-snow">
      {flakes.map((f) => (
        <span
          key={f.key}
          className={`kept-flake kept-flake-${tone}`}
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              '--kept-drift': `${f.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** A house with a wreath on the door, a lit window and a smoking chimney. */
function WreathHouse({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* roof */}
      <path
        d="M6 22 L24 7 L42 22"
        fill="#f7f3ea"
        stroke="#f7f3ea"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* chimney with rising smoke */}
      <rect x="31" y="9" width="4" height="8" fill="#f7f3ea" />
      <circle className="kept-smoke" cx="33" cy="7" r="1.6" fill="#f7f3ea" />
      <circle
        className="kept-smoke kept-smoke-2"
        cx="33"
        cy="7"
        r="1.3"
        fill="#f7f3ea"
      />
      {/* walls */}
      <rect x="10" y="21" width="28" height="21" fill="#ede7d8" />
      {/* lit window, gently glowing */}
      <rect
        className="kept-glow"
        x="13.5"
        y="25"
        width="7"
        height="6"
        rx="0.5"
        fill="#f2c46b"
      />
      <path d="M17 25 V31 M13.5 28 H20.5" stroke="#ede7d8" strokeWidth="0.6" />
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
      <path d="M28.3 35.6 L29.5 34.7 L30.7 35.6 Z" fill="#c33f35" />
      {/* mat with a key */}
      <rect x="23" y="42" width="13" height="2.5" rx="0.6" fill="#c33f35" />
      <circle cx="27" cy="41.2" r="0.9" fill="#f2c46b" />
      <rect x="27.6" y="40.9" width="3" height="0.7" fill="#f2c46b" />
    </svg>
  );
}

const HOLIDAY_CSS = `
.kept-we-are-back .kept-holiday { display: none; }
html:not(.kept-we-are-back) .kept-usual { display: none; }
.kept-snow { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.kept-snow-page { position: fixed; inset: 0; z-index: -1; pointer-events: none; }
.kept-flake {
  position: absolute; top: -12px; border-radius: 9999px;
  animation-name: kept-fall; animation-timing-function: linear;
  animation-iteration-count: infinite;
}
.kept-flake-light { background: rgba(247, 243, 234, 0.75); }
.kept-flake-soft { background: rgba(170, 190, 178, 0.55); filter: blur(0.5px); }
.kept-snow-page .kept-flake { top: -16px; }
@keyframes kept-fall {
  0% { transform: translate3d(0, 0, 0); opacity: 0; }
  10% { opacity: 1; }
  90% { opacity: 1; }
  100% { transform: translate3d(var(--kept-drift), 100vh, 0); opacity: 0; }
}
aside .kept-flake { animation-name: kept-fall-banner; }
@keyframes kept-fall-banner {
  0% { transform: translate3d(0, 0, 0); opacity: 0; }
  15% { opacity: 1; }
  100% { transform: translate3d(var(--kept-drift), 240px, 0); opacity: 0; }
}
.kept-smoke { animation: kept-smoke 4s ease-out infinite; transform-box: fill-box; transform-origin: center; }
.kept-smoke-2 { animation-delay: -2s; }
@keyframes kept-smoke {
  0% { transform: translate(0, 0) scale(0.6); opacity: 0.7; }
  100% { transform: translate(4px, -9px) scale(1.4); opacity: 0; }
}
.kept-glow { animation: kept-glow 3.5s ease-in-out infinite; }
@keyframes kept-glow { 0%, 100% { opacity: 1; } 50% { opacity: 0.7; } }
@media (prefers-reduced-motion: reduce) {
  .kept-snow-page { display: none; }
  .kept-flake, .kept-smoke, .kept-glow { animation: none; }
  aside .kept-flake { display: none; }
}
`;
