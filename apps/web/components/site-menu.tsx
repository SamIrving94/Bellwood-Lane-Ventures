'use client';

import { SITE_MAP } from '@/lib/site-map';
import { brand } from '@repo/brand';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';

/**
 * The menu on a phone or tablet: every page, in the footer's own groups. A
 * `<details>`, so it opens before the page's code has loaded; the code only
 * adds closing it (Escape, a tap outside, choosing a page).
 */
export function SiteMenu() {
  const box = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  const close = useCallback(() => box.current?.removeAttribute('open'), []);

  // Closes on arrival, and listens afresh on each page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the page is the point.
  useEffect(() => {
    close();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && box.current?.open) {
        close();
        box.current.querySelector('summary')?.focus();
      }
    };
    const onPress = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) {
        close();
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPress);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPress);
    };
  }, [pathname, close]);

  return (
    <details className="group lg:hidden" ref={box}>
      <summary className="-mr-2 flex min-h-11 cursor-pointer select-none list-none items-center gap-2.5 px-2 font-semibold text-[1rem] text-forest [&::-webkit-details-marker]:hidden">
        Menu
        <svg
          aria-hidden="true"
          className="h-4 w-5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2"
          viewBox="0 0 20 16"
        >
          <path
            className="origin-center transition-transform duration-200 group-open:translate-y-[5px] group-open:rotate-45"
            d="M2 3h16"
          />
          <path
            className="group-open:-translate-y-[5px] group-open:-rotate-45 origin-center transition-transform duration-200"
            d="M2 13h16"
          />
        </svg>
      </summary>
      <nav
        aria-label="Main"
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-hair border-y bg-cream shadow-[0_24px_40px_-24px_rgba(31,51,43,0.5)] motion-safe:animate-step"
      >
        <div className="rail grid gap-x-10 pt-3 pb-8 sm:grid-cols-3">
          {SITE_MAP.map((group) => (
            <div className="pt-4" key={group.title}>
              <p className="t-small">{group.title}</p>
              <ul className="mt-1">
                {group.links.map((link) => (
                  <li className="border-hair border-b" key={link.href}>
                    <Link
                      className="flex min-h-12 items-center py-2 text-[1.0625rem] text-forest hover:text-leaf"
                      href={link.href}
                      onClick={close}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="t-body pt-6 sm:col-span-3">
            Email us:{' '}
            <a className="link" href={`mailto:${brand.email}`}>
              {brand.email}
            </a>
          </p>
        </div>
      </nav>
    </details>
  );
}
