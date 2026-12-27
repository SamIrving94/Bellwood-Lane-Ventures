/**
 * How one message looks. Shared by the messages the server has and the ones
 * still on their way, so nothing moves when one becomes the other.
 */

export const BUBBLE =
  'max-w-[86%] rounded-[1.25rem] border px-4 py-2.5 text-base md:max-w-[75%]';

export const OURS = {
  said: 'rounded-br-md border-transparent bg-good-tint text-foreground',
  note: 'rounded-br-md border-warn-line bg-warn-soft text-foreground',
  aside: 'rounded-br-md border-dashed bg-transparent',
} as const;

export const THEIRS = {
  said: 'rounded-bl-md bg-card',
  aside: 'rounded-bl-md border-dashed bg-transparent',
} as const;

/** The line over each day's messages. */
export const DayLine = ({ children }: { children: string }) => (
  <h2 className="mx-auto mb-3 w-fit rounded-full bg-secondary/70 px-3 py-1 font-medium text-muted-foreground text-xs">
    {children}
  </h2>
);
