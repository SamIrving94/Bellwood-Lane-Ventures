import { cn } from '@repo/design-system/lib/utils';
import Link from 'next/link';

/**
 * Kept. action — leaf-green pill (KEPT.md: leaf is interactive ONLY).
 *  - primary   : solid leaf pill, white text, arrow nudges on hover
 *  - secondary : outlined leaf pill — the considered second action
 *  - accent    : solid WAX pill — reserved. Only on forest poster/finale
 *                grounds (the two-accent rule; see the Buttons design card).
 *  - ghost     : leaf text link, underline on hover, → nudge
 *
 * Pure CSS hover (server-safe). Renders an <a>/<Link> when `href` is set,
 * otherwise a <button>. Geometry + weights follow the Kept. Buttons card.
 */

type Variant = 'primary' | 'secondary' | 'accent' | 'ghost';

type CommonProps = {
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
  /** Show the trailing arrow. Default true. */
  arrow?: boolean;
};

const SHELL =
  'group inline-flex max-w-full items-center justify-center gap-2.5 text-center text-[1.0625rem] font-semibold leading-tight transition-[background-color,border-color,color,transform] duration-150 motion-safe:active:scale-[0.98]';

const VARIANTS: Record<Variant, string> = {
  primary:
    'min-h-13 rounded-full bg-leaf px-7 py-3 text-white hover:bg-leaf-dark',
  secondary:
    'min-h-13 rounded-full border-[1.5px] border-leaf bg-transparent px-7 py-3 text-leaf hover:bg-leaf/5',
  accent: 'min-h-13 rounded-full bg-wax px-7 py-3 text-white hover:bg-wax/90',
  ghost: 'text-leaf underline-offset-[6px] decoration-leaf/50 hover:underline',
};

function Arrow() {
  return (
    <span
      aria-hidden
      className="transition-transform duration-200 group-hover:translate-x-1"
    >
      →
    </span>
  );
}

export function Button({
  href,
  children,
  variant = 'primary',
  className,
  arrow = true,
  ...rest
}: CommonProps & {
  href?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const classes = cn(SHELL, VARIANTS[variant], className);
  const inner = (
    <>
      {children}
      {arrow ? <Arrow /> : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={classes}>
        {inner}
      </Link>
    );
  }
  return (
    <button className={classes} {...rest}>
      {inner}
    </button>
  );
}
