import { cn } from '@repo/design-system/lib/utils';
import Link from 'next/link';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * Longer words that come with their own headings, lists and links: a brief,
 * a guide, an answer. One look for all of them, and never wider than an eye
 * can follow.
 */

const LINK = 'font-medium text-link underline underline-offset-4';

const PARTS: Components = {
  // Slanted letters are hard to read.
  em: ({ children }) => <strong>{children}</strong>,
  a: ({ href = '', children }) =>
    href.startsWith('/') ? (
      <Link href={href} className={LINK}>
        {children}
      </Link>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>
        {children}
      </a>
    ),
  table: ({ children }) => (
    <div className="overflow-x-auto [overflow-wrap:normal]">
      <table className="min-w-full">{children}</table>
    </div>
  ),
};

/** A page has one main heading already, so theirs start further down. */
const headings = (Big: 'h2' | 'h3', Small: 'h3' | 'h4'): Components => ({
  h1: ({ children }) => <Big>{children}</Big>,
  h2: ({ children }) => <Big>{children}</Big>,
  h3: ({ children }) => <Small>{children}</Small>,
});
const IN_A_SECTION = { ...PARTS, ...headings('h3', 'h4') };
const THE_WHOLE_PAGE = { ...PARTS, ...headings('h2', 'h3') };

export function Prose({
  wholePage = false,
  className,
  children,
}: {
  /** Straight under the page's name, with no heading of its own before it. */
  wholePage?: boolean;
  className?: string;
  children: string;
}) {
  return (
    <div
      className={cn(
        'max-w-[38rem] space-y-3 text-base leading-relaxed [overflow-wrap:anywhere]',
        '[&>:first-child]:pt-0 [&_:is(h2,h3,h4)]:pt-2 [&_:is(h2,h3,h4)]:font-semibold [&_:is(h2,h3,h4)]:text-lg [&_:is(h2,h3,h4)]:leading-snug',
        // Two sizes only where the words really have two kinds of heading.
        '[&:has(h3):has(h4)_h3]:pt-5 [&:has(h3):has(h4)_h3]:text-xl [&_hr]:my-6',
        '[&:has(h2):has(h3)_h2]:pt-5 [&:has(h2):has(h3)_h2]:text-xl',
        '[&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6',
        '[&_li::marker]:text-muted-foreground [&_strong]:font-semibold',
        '[&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground',
        '[&_td]:border-t [&_td]:py-2 [&_td]:pr-5 [&_td]:align-top [&_th]:py-2 [&_th]:pr-5 [&_th]:text-left [&_th]:align-bottom [&_th]:font-semibold',
        className
      )}
    >
      <ReactMarkdown
        components={wholePage ? THE_WHOLE_PAGE : IN_A_SECTION}
        remarkPlugins={[remarkGfm]}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
