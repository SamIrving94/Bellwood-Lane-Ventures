import { LogoLockup } from '@/components/brand';
import { brand } from '@repo/brand';
import type { ReactNode } from 'react';

/** The plain page round everything about a call. Big words, one column. */
export function CallFrame({
  title,
  children,
}: { title: string; children: ReactNode }) {
  return (
    <>
      <header className="border-hair border-b bg-cream">
        <div className="mx-auto flex min-h-16 max-w-[46rem] items-center px-5">
          <LogoLockup href="/sell" />
        </div>
      </header>
      <main
        className="t-body mx-auto max-w-[46rem] px-5 pt-8 pb-16 md:pt-12"
        id="main"
      >
        <h1 className="t-title text-forest">{title}</h1>
        {children}
      </main>
    </>
  );
}

const EMAIL = brand.email;

export function AskUs({ children }: { children?: ReactNode }) {
  return (
    <p className="mt-4">
      {children}{' '}
      <a href={`mailto:${EMAIL}`} className="link">
        {EMAIL}
      </a>
    </p>
  );
}

export const MAIN_BUTTON =
  'min-h-14 w-full rounded-full bg-leaf px-6 py-3 font-semibold text-[17px] text-white transition hover:bg-leaf-dark disabled:opacity-60 sm:w-auto';
export const QUIET_BUTTON =
  'min-h-14 w-full rounded-full border border-stone-300 bg-white px-6 py-3 font-semibold text-[17px] text-forest transition hover:border-leaf disabled:opacity-60 sm:w-auto';
