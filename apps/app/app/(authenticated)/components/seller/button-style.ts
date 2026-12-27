/**
 * How the big buttons look. In a file of its own, with no 'use client', so
 * a page built on the server can use it too. Buttons in a row are the same
 * width, until a long word needs more room than the others. Put them in a
 * `flex flex-wrap gap-2`: with large text they need a second line.
 */

const BASE =
  'inline-flex min-h-12 min-w-fit max-w-full flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 text-center font-semibold text-sm leading-tight transition active:scale-[0.98] disabled:opacity-50';
const MAIN =
  'border-primary bg-primary text-primary-foreground hover:bg-primary/90';
const PLAIN = 'bg-background text-foreground hover:bg-accent';

export const buttonStyle = (main: boolean) => `${BASE} ${main ? MAIN : PLAIN}`;

/** The quiet button beside a line of text: "Change", "Add". */
export const QUIET_BUTTON =
  'inline-flex min-h-11 max-w-full shrink-0 items-center gap-1.5 rounded-lg px-2 font-semibold text-sm text-link hover:bg-accent disabled:opacity-50';

/**
 * The same button where it stands on the edge its page or card starts or
 * ends on. Its shape hangs over that edge, so that its words line up.
 */
export const EDGE_BUTTON = `${QUIET_BUTTON} -mx-2`;

/** The one thing to do on a page, at the end of its bar. */
export const BAR_BUTTON =
  'inline-flex min-h-11 min-w-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 @max-[12rem]/bar:whitespace-normal @max-[17rem]/bar:px-1 font-semibold text-base @max-[12rem]/bar:text-sm @max-[12rem]/bar:leading-tight text-link hover:bg-accent disabled:opacity-60 md:min-h-10 md:border md:border-primary md:bg-primary md:text-primary-foreground md:text-sm md:hover:bg-primary/90';
