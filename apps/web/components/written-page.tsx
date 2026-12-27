import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import type { ReactNode } from 'react';

export type WrittenSection = { id: string; title: string; body: ReactNode };

/**
 * A long page of plain writing (the privacy notice, our regulatory status):
 * one narrow column to read, and on a computer a list of what is in it that
 * stays beside it.
 */
export function WrittenPage({
  title,
  intro,
  stamp,
  sections,
  children,
}: {
  title: string;
  intro: string;
  stamp: string;
  sections: readonly WrittenSection[];
  children?: ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <main className="rail pt-8 pb-20 md:pt-14 md:pb-28" id="main">
        <h1 className="t-display max-w-[16ch]">{title}</h1>
        <p className="t-lead mt-5 max-w-[62ch]">{intro}</p>
        <p className="t-small mt-4">{stamp}</p>

        <div className="mt-12 grid items-start gap-x-16 border-hair border-t pt-10 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <nav
            aria-label="On this page"
            className="hidden lg:sticky lg:top-28 lg:block"
          >
            <p className="font-semibold text-[1rem] text-forest">
              On this page
            </p>
            <ul className="mt-2">
              {sections.map((s) => (
                <li key={s.id}>
                  <a
                    className="block py-1.5 text-[1rem] text-body leading-snug underline-offset-4 hover:text-leaf hover:underline"
                    href={`#${s.id}`}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="max-w-[44rem] space-y-12">
            {sections.map((s) => (
              <section id={s.id} key={s.id}>
                <h2 className="t-title text-[1.625rem]! text-forest leading-[1.25]!">
                  {s.title}
                </h2>
                <div className="prose-kept mt-4">{s.body}</div>
              </section>
            ))}
            {children}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
