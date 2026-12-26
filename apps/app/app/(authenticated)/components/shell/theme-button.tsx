'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import { MoonIcon, SunIcon } from 'lucide-react';
import { useTheme } from 'next-themes';

/** Light or dark: a small button on the rail, and a row in the phone's Menu. */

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
        className="min-w-[min(13rem,80vw)]"
      >
        <DropdownMenuRadioGroup
          value={theme ?? 'system'}
          onValueChange={setTheme}
        >
          {CHOICES.map((c) => (
            <DropdownMenuRadioItem
              key={c.value}
              value={c.value}
              className="min-h-10"
            >
              {c.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** All three side by side. */
export function ThemePick() {
  const { theme = 'system', setTheme } = useTheme();
  return (
    <fieldset className="grid grid-cols-3 rounded-xl bg-secondary p-1">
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
            checked={theme === c.value}
            onChange={() => setTheme(c.value)}
            className="sr-only"
          />
          {c.short ?? c.label}
        </label>
      ))}
    </fieldset>
  );
}
