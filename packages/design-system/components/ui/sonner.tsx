'use client';

import { useTheme } from 'next-themes';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

/**
 * The short word after a tap: "Fiona is booked for tomorrow, 10am. Undo".
 * Ours from the ground up (`unstyled`): the library's own look has a 24px
 * button in a different typeface. Dark on a light page, so it is seen, and
 * the button is big enough for a thumb.
 */
const Toaster = (props: ToasterProps) => {
  const { theme = 'system' } = useTheme();
  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      icons={{ success: null, info: null, error: null, warning: null }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-(--width) items-center gap-2 rounded-2xl bg-foreground py-1 pr-1.5 pl-4 font-sans text-[15px] text-background shadow-lg dark:border dark:bg-popover dark:text-popover-foreground',
          content: 'min-w-0 flex-1 py-2.5 [overflow-wrap:anywhere]',
          title: 'font-medium leading-snug',
          description: 'mt-0.5 text-sm leading-snug opacity-80',
          actionButton:
            'min-h-11 shrink-0 rounded-xl px-3.5 font-semibold text-(--toast-action) hover:bg-background/10 dark:hover:bg-foreground/10',
          cancelButton:
            'min-h-11 shrink-0 rounded-xl px-3.5 font-medium opacity-80 hover:opacity-100',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
