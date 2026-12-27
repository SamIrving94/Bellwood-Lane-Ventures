import type { ReactNode } from 'react';

/** The plain page round everything about a call. Big words, one column. */
export function CallFrame({
  title,
  children,
}: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-cream px-5 py-10 text-[17px] text-stone-700 leading-relaxed sm:py-16">
      <div className="mx-auto max-w-xl">
        <p className="font-serif text-[22px] text-leaf">Kept</p>
        <h1 className="mt-6 font-semibold font-serif text-[34px] text-forest leading-tight">
          {title}
        </h1>
        {children}
      </div>
    </main>
  );
}

const EMAIL = 'sam@wearekept.co.uk';

export function AskUs({ children }: { children?: ReactNode }) {
  return (
    <p className="mt-4">
      {children}{' '}
      <a href={`mailto:${EMAIL}`} className="text-leaf underline">
        {EMAIL}
      </a>
    </p>
  );
}

export const MAIN_BUTTON =
  'min-h-14 w-full rounded-full bg-leaf px-6 py-3 font-semibold text-[17px] text-white transition hover:bg-leaf-dark disabled:opacity-60 sm:w-auto';
export const QUIET_BUTTON =
  'min-h-14 w-full rounded-full border border-stone-300 bg-white px-6 py-3 font-semibold text-[17px] text-forest transition hover:border-leaf disabled:opacity-60 sm:w-auto';
