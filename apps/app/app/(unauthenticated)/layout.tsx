import { env } from '@/env';
import { ModeToggle } from '@repo/design-system/components/mode-toggle';
import Link from 'next/link';
import type { ReactNode } from 'react';

type AuthLayoutProps = {
  readonly children: ReactNode;
};

/**
 * The frame around sign-in and sign-up. It is the first Kept screen an
 * invited outsider sees (the ads freelancer signs up here), so it carries
 * the brand and nothing we cannot stand behind: until Dec 2026 it still
 * showed the template's "Acme Inc", an invented testimonial, and a link to
 * a Terms of Service page that does not exist.
 */
const AuthLayout = ({ children }: AuthLayoutProps) => (
  <div className="container relative grid h-dvh flex-col items-center justify-center lg:max-w-none lg:grid-cols-2 lg:px-0">
    <div className="relative hidden h-full flex-col bg-forest p-10 text-cream lg:flex">
      {/* kept. wordmark: lowercase, the full stop is the logo (wax). */}
      <div className="font-semibold text-2xl tracking-tight">
        kept<span className="text-wax">.</span>
      </div>
      <div className="absolute top-4 right-4">
        <ModeToggle />
      </div>
      <p className="mt-auto max-w-sm text-cream/80 text-sm">
        A private workspace for the Kept team and the people we invite.
      </p>
    </div>
    <div className="lg:p-8">
      <div className="mx-auto flex w-full max-w-[400px] flex-col justify-center space-y-6">
        {/* The panel with the wordmark is hidden on a phone. */}
        <div className="text-center font-semibold text-2xl tracking-tight lg:hidden">
          kept<span className="text-wax">.</span>
        </div>
        {children}
        <p className="px-8 text-center text-muted-foreground text-sm">
          How we handle personal data:{' '}
          <Link
            href={new URL('/legal/privacy', env.NEXT_PUBLIC_WEB_URL).toString()}
            className="underline underline-offset-4 hover:text-primary"
          >
            Privacy notice
          </Link>
          .
        </p>
      </div>
    </div>
  </div>
);

export default AuthLayout;
