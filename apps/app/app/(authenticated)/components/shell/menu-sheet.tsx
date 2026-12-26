'use client';

import { useClerk, useUser } from '@repo/auth/client';
import { cn } from '@repo/design-system/lib/utils';
import {
  ChevronDownIcon,
  CompassIcon,
  ExternalLinkIcon,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useState } from 'react';
import { useConfirm } from '../confirm';
import { PopUp } from '../pop-up';
import { QUIET_BUTTON } from '../seller/button-style';
import { useTour } from '../tour/tour-provider';
import { useFrame } from './frame';
import { NAV_GROUPS, type NavGroup, type NavItem, activeUrl } from './nav';
import { ThemePick } from './theme-button';

/**
 * Menu on a phone: what is not already in the tabs under the thumb. It comes
 * up from the same place the thumb is, and goes back down there.
 */

const LINE =
  'flex min-h-14 w-full items-center gap-3.5 rounded-xl px-2 text-left font-semibold text-base active:bg-accent';

function Picture({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-link">
      <Icon aria-hidden className="size-5" />
    </span>
  );
}

function PageRow({
  item,
  here,
  close,
}: {
  item: NavItem;
  here: boolean;
  close: () => void;
}) {
  const className = cn(
    'flex min-h-12 items-center gap-2 rounded-xl px-3 text-base active:bg-accent',
    here && 'bg-accent font-semibold'
  );
  return item.external ? (
    <a href={item.url} target="_blank" rel="noreferrer" className={className}>
      {item.title}
      <ExternalLinkIcon
        aria-label="Opens in a new tab"
        className="size-4 text-muted-foreground"
      />
    </a>
  ) : (
    <Link
      href={item.url}
      aria-current={here ? 'page' : undefined}
      onClick={close}
      className={className}
    >
      {item.title}
    </Link>
  );
}

function Fold({
  group,
  current,
  open,
  onToggle,
  close,
}: {
  group: NavGroup;
  current: string | null;
  open: boolean;
  onToggle: () => void;
  close: () => void;
}) {
  const id = useId();
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className={LINE}
      >
        <Picture icon={group.icon} />
        <span className="min-w-0 flex-1">{group.label}</span>
        <ChevronDownIcon
          aria-hidden
          className={cn(
            'size-5 shrink-0 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180'
          )}
        />
      </button>
      {open && (
        <ul id={id} className="mb-2 animate-appear pl-[3.25rem]">
          {group.items.map((item) => (
            <li key={item.title}>
              <PageRow item={item} here={item.url === current} close={close} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Who is signed in. Clerk's own little menu cannot be pressed over a sheet. */
function Account({ close }: { close: () => void }) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const confirm = useConfirm();
  const name = user?.fullName ?? user?.primaryEmailAddress?.emailAddress;
  return (
    <div className="flex items-center gap-3">
      <p className="min-w-0 flex-1 truncate text-muted-foreground text-sm">
        {name ? `Signed in as ${name}` : 'Signed in'}
      </p>
      <button
        type="button"
        onClick={async () => {
          close();
          const sure = await confirm({
            title: 'Sign out?',
            hint: 'You will need to sign in again to use Kept on this phone.',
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
    </div>
  );
}

function Inside({ close }: { close: () => void }) {
  const tour = useTour();
  const current = activeUrl(usePathname());
  const home = NAV_GROUPS.find((g) => g.items.some((i) => i.url === current));
  const [open, setOpen] = useState<string | null>(home?.label ?? null);
  return (
    <>
      <ul className="-mx-2 -mt-1">
        {NAV_GROUPS.map((group) => (
          <Fold
            key={group.label}
            group={group}
            current={current}
            open={open === group.label}
            onToggle={() =>
              setOpen((now) => (now === group.label ? null : group.label))
            }
            close={close}
          />
        ))}
        <li>
          <button
            type="button"
            data-tour="show-round"
            onClick={() => {
              close();
              tour('this page');
            }}
            className={LINE}
          >
            <Picture icon={CompassIcon} />
            Show me round
          </button>
        </li>
      </ul>
      <div className="flex flex-col gap-3 border-t pt-4">
        <ThemePick />
        <Account close={close} />
      </div>
    </>
  );
}

export function MenuSheet() {
  const { menu, setMenu } = useFrame();
  const close = () => setMenu(false);
  return (
    <PopUp open={menu} onClose={close} title="Menu">
      <Inside close={close} />
    </PopUp>
  );
}
