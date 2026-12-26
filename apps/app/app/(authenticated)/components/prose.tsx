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
  // A page has one main heading already.
  h1: ({ children }) => <h3>{children}</h3>,
  h2: ({ children }) => <h3>{children}</h3>,
  h3: ({ children }) => <h3>{children}</h3>,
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

export function Prose({
  className,
  children,
}: { className?: string; children: string }) {
  return (
    <div
      className={cn(
        'max-w-[38rem] space-y-3 text-base leading-relaxed [overflow-wrap:anywhere]',
        '[&_h3]:pt-2 [&_h3]:font-semibold [&_h3]:text-lg [&_h3]:leading-snug first:[&_h3]:pt-0',
        '[&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6',
        '[&_li::marker]:text-muted-foreground [&_strong]:font-semibold',
        '[&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground',
        '[&_td]:border-t [&_td]:py-2 [&_td]:pr-5 [&_td]:align-top [&_th]:py-2 [&_th]:pr-5 [&_th]:text-left [&_th]:align-bottom [&_th]:font-semibold',
        className
      )}
    >
      <ReactMarkdown components={PARTS} remarkPlugins={[remarkGfm]}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
