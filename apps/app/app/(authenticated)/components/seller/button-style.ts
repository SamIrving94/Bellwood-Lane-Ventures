/**
 * How the big buttons look. In a file of its own, with no 'use client', so
 * a page built on the server can use it too. `flex-auto`: the longer word
 * gets the wider button, so three in a row fit the smallest phone.
 */

const BASE =
  'inline-flex min-h-12 flex-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2 font-semibold text-[15px] transition active:scale-[0.98] disabled:opacity-50';
const MAIN =
  'border-primary bg-primary text-primary-foreground hover:bg-primary/90';
const PLAIN = 'bg-background text-foreground hover:bg-accent';

export const buttonStyle = (main: boolean) => `${BASE} ${main ? MAIN : PLAIN}`;
