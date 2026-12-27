'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import { cn } from '@repo/design-system/lib/utils';
import { MoonIcon, SunIcon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { MENU, MENU_ITEM, backToButton } from '../menu-style';

/**
 * Light or dark: a small button on the rail, a row in the phone's Menu, and a
 * line in Settings, which is where people look for it first.
 */

const CHOICES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Same as this device', short: 'Same as phone' },
];

/** It lives on the forest rail, so it takes the rail's colours. */
export function ThemeButton() {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Light or dark"
        className="flex size-11 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      >
        <SunIcon className="size-5 dark:hidden" />
        <MoonIcon className="hidden size-5 dark:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="top"
        onCloseAutoFocus={backToButton}
        className={MENU}
      >
        <DropdownMenuRadioGroup
          value={theme ?? 'system'}
          onValueChange={setTheme}
        >
          {CHOICES.map((c) => (
            <DropdownMenuRadioItem
              key={c.value}
              value={c.value}
              className={cn(MENU_ITEM, 'pl-9')}
            >
              {c.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The server cannot know, so for a moment none of the three is picked. */
const never = () => () => undefined;
const useKnown = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false
  );

/** All three side by side. */
export function ThemePick() {
  const { theme = 'system', setTheme } = useTheme();
  const known = useKnown();
  return (
    // Large text has no room for three beside each other.
    <fieldset className="grid @max-[11rem]:grid-cols-1 grid-cols-3 rounded-xl bg-secondary p-1">
      <legend className="sr-only">Light or dark</legend>
      {CHOICES.map((c) => (
        <label
          key={c.value}
          className="flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-1 text-center font-medium text-muted-foreground text-sm leading-tight has-checked:bg-card has-checked:font-semibold has-checked:text-foreground has-checked:shadow-xs has-focus-visible:outline-2 has-focus-visible:outline-ring"
        >
          <input
            type="radio"
            name="theme"
            value={c.value}
            checked={known && theme === c.value}
            onChange={() => setTheme(c.value)}
            className="sr-only"
          />
          {c.short ? (
            <>
              <span className="md:hidden">{c.short}</span>
              <span className="max-md:hidden">{c.label}</span>
            </>
          ) : (
            c.label
          )}
        </label>
      ))}
    </fieldset>
  );
}

export function ThemeRow() {
  return (
    <div className="flex flex-col gap-3 border-t px-5 pt-4 pb-5 md:flex-row md:items-center md:justify-between md:gap-6 md:py-3">
      <p
        aria-hidden
        className="flex items-center gap-4 font-semibold text-base leading-snug"
      >
        <SunIcon className="size-5 shrink-0 text-muted-foreground dark:hidden" />
        <MoonIcon className="hidden size-5 shrink-0 text-muted-foreground dark:block" />
        Light or dark
      </p>
      <div className="@container md:w-96">
        <ThemePick />
      </div>
    </div>
  );
}
