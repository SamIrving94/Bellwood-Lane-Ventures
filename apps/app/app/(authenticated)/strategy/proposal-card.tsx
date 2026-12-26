'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

type Props = {
  title: string;
  date: string;
  reviewer: string;
  markdown: string;
  /** The newest for_review proposal starts expanded. */
  defaultOpen?: boolean;
};

export function ProposalCard({
  title,
  date,
  reviewer,
  markdown,
  defaultOpen = false,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-lg border border-warn-line bg-warn-soft">
      <div className="flex flex-wrap items-center justify-between gap-2 p-4">
        <div>
          <p className="font-semibold">{title}</p>
          <p className="text-muted-foreground text-xs">
            Raised {new Date(date).toLocaleDateString('en-GB')} · needs{' '}
            <span className="font-medium text-foreground">{reviewer}</span> to
            review
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpen((v) => !v)}>
          {open ? 'Collapse' : 'Read proposal'}
        </Button>
      </div>
      {open && (
        <div className="border-warn-line border-t p-6 sm:p-8">
          {/* Same reading styles as the live decision stack. */}
          <article className="prose prose-li:my-1 prose-h2:mt-10 max-w-[68ch] prose-h2:border-b prose-h2:pb-1 prose-headings:font-bold prose-strong:text-foreground text-[1.05rem] leading-8">
            <Markdown remarkPlugins={[remarkGfm]}>{markdown}</Markdown>
          </article>
        </div>
      )}
    </div>
  );
}
