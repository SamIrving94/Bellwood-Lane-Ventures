'use client';

import { type Who, whoIs } from '@/lib/who';
import { useClerk, useUser } from '@repo/auth/client';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import { cn } from '@repo/design-system/lib/utils';
import { LogOutIcon, UserRoundIcon } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { useConfirm } from '../confirm';
import { MENU, MENU_ITEM, backToButton } from '../menu-style';
import { QUIET_BUTTON } from '../seller/button-style';

export const ACCOUNT_PAGE = '/settings/account';

/** One tap, so it asks: getting back in takes a password. */
export function SignOutButton({ before }: { before?: () => void }) {
  const { signOut } = useClerk();
  const confirm = useConfirm();
  return (
    <button
      type="button"
      onClick={async () => {
        before?.();
        const sure = await confirm({
          title: 'Sign out?',
          hint: 'You will need to sign in again to use Kept here.',
          yes: 'Sign out',
          no: 'Stay signed in',
        });
        if (sure) {
          signOut({ redirectUrl: '/sign-in' });
        }
      }}
      className={`${QUIET_BUTTON} -mr-2`}
    >
      Sign out
    </button>
  );
}

/** Their own picture, or the first letter of their name. */
export function Face({
  who: { name, picture },
  className,
}: { who: Who; className: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold',
        className
      )}
    >
      {picture && !broken ? (
        // biome-ignore lint/nursery/noImgElement: small, and from Clerk
        <img
          src={picture}
          alt=""
          onError={() => setBroken(true)}
          className="size-full object-cover"
        />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </span>
  );
}

/**
 * Who is signed in, and what they can do about it. Clerk has a button like
 * this one, but its words are small and it cannot be read on the forest rail.
 */
export function AccountMenu({
  start,
  page,
  side,
  className,
  children,
}: {
  /** What the server knew, so the name is there before Clerk is. */
  start: Who;
  /** Where "Your account" is. Without one it opens over the page. */
  page?: string;
  side: 'top' | 'bottom';
  className: string;
  children: (who: Who) => ReactNode;
}) {
  const { user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const who = user ? whoIs(user) : start;
  const yours = (
    <>
      <UserRoundIcon aria-hidden className="size-[1.125rem]" />
      Your account
    </>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={className}>
        {children(who)}
        <span className="sr-only">, your account</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={side === 'top' ? 'start' : 'end'}
        side={side}
        onCloseAutoFocus={backToButton}
        className={MENU}
      >
        <DropdownMenuLabel className="px-3 pb-2 font-normal text-muted-foreground text-sm">
          {who.email}
        </DropdownMenuLabel>
        {page ? (
          <DropdownMenuItem asChild className={MENU_ITEM}>
            <Link href={page}>{yours}</Link>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            onSelect={() => openUserProfile()}
            className={MENU_ITEM}
          >
            {yours}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() => signOut({ redirectUrl: '/sign-in' })}
          className={MENU_ITEM}
        >
          <LogOutIcon aria-hidden className="size-[1.125rem]" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** In the bar over the marketing report, which is all a marketer has. */
export function BarAccount({ start }: { start: Who }) {
  return (
    <AccountMenu
      start={start}
      side="bottom"
      className="-mr-2 flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl px-2 font-medium text-sm hover:bg-accent"
    >
      {(who) => (
        <>
          <span className="truncate max-sm:sr-only">{who.name}</span>
          <Face
            who={who}
            className="size-8 bg-primary text-primary-foreground text-sm"
          />
        </>
      )}
    </AccountMenu>
  );
}
