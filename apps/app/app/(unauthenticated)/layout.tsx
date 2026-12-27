import { env } from '@/env';
import type { ReactNode } from 'react';
import { Wordmark } from '../(authenticated)/components/wordmark';

type AuthLayoutProps = {
  readonly children: ReactNode;
};

/**
 * The frame around sign-in and sign-up. It is the first Kept screen an
 * invited outsider sees (the ads freelancer signs up here), so it carries
 * the brand and nothing we cannot stand behind.
 *
 * The form hangs from a line near the top, not from the middle: it changes
 * height at every step, and in the middle the logo would jump each time.
 */
const AuthLayout = ({ children }: AuthLayoutProps) => (
  <div className="grid min-h-svh lg:grid-cols-[minmax(22rem,2fr)_3fr]">
    <div className="hidden flex-col justify-between bg-sidebar p-12 text-sidebar-foreground lg:flex">
      <Wordmark className="h-8 self-start" />
      <div>
        <p className="max-w-[14ch] font-serif text-4xl">
          Every seller, and what to do next.
        </p>
        <p className="mt-5 max-w-xs text-sidebar-foreground/75 text-sm">
          For the Kept team and the people we invite.
        </p>
      </div>
    </div>
    <main className="flex flex-col items-center px-6 pt-[max(3rem,12svh)] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-[24rem]">
        <Wordmark className="mb-9 h-8 lg:hidden" />
        {children}
      </div>
      <p className="mt-auto pt-10 text-muted-foreground text-sm">
        <a
          href={new URL('/legal/privacy', env.NEXT_PUBLIC_WEB_URL).toString()}
          className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
        >
          How we handle personal data
        </a>
      </p>
    </main>
  </div>
);

export default AuthLayout;
