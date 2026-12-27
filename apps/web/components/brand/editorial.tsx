import { cn } from '@repo/design-system/lib/utils';

/**
 * Kept. editorial labels.
 *
 * Eyebrow is the quiet line over a heading that says what the section is.
 * Since 27 Dec 2026 it is set like a sentence: 16px, a capital only at the
 * start, no rule in front. It was 11px capitals spaced a quarter of an em
 * apart, which is the hardest way there is to read a word, and it stood over
 * every heading on the page. Use it only where the heading does not say what
 * the section is by itself.
 *
 * `wax` is reserved for "the honest version" / promise sections.
 * `SectionNumber` is the faint serif spine (01/02/03); `StatusNote` is a
 * quiet live note, its dot leaf, never wax.
 */

export function Eyebrow({
  children,
  className,
  tone = 'muted',
}: {
  children: React.ReactNode;
  className?: string;
  tone?: 'accent' | 'muted' | 'light' | 'wax';
}) {
  return (
    <p
      className={cn(
        'font-medium text-[1rem] leading-snug first-letter:uppercase',
        {
          accent: 'text-leaf',
          muted: 'text-body',
          light: 'text-leaf-light',
          wax: 'text-wax-dark',
        }[tone],
        className
      )}
    >
      {children}
    </p>
  );
}

/** Large faint serif numeral — the page's organising spine (01 / 02 / 03). */
export function SectionNumber({
  children,
  className,
  tone = 'deep',
}: {
  children: React.ReactNode;
  className?: string;
  tone?: 'deep' | 'light';
}) {
  return (
    <span
      className={cn(
        'block font-light font-serif text-5xl tabular-nums leading-none md:text-6xl',
        tone === 'light' ? 'text-white/25' : 'text-forest/20',
        className
      )}
    >
      {children}
    </span>
  );
}

/** Quiet "live" note — a small leaf dot + serif. No pulse. (Roman, not
 *  italic: the founder review flagged sprinkled italics as a template tell;
 *  italics are reserved for genuine document conventions like the letter's
 *  signature line.) */
export function StatusNote({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 font-serif text-body text-sm',
        className
      )}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-leaf" aria-hidden />
      {children}
    </span>
  );
}
