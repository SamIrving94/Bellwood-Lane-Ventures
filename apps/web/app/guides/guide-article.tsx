import { Button } from '@/components/brand';
import { isHiddenPath } from '@/lib/public-sections';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';

/**
 * The body of one guide, as a reader sees it. Shared by the live page
 * (/guides/[slug]) and the founder preview (/guides/preview/[id]) so the
 * preview can never drift from what actually goes out.
 */

export type GuideSource = {
  title: string;
  url: string;
  source: string;
  publishedAt?: string;
};

export type GuideArticleData = {
  h1: string;
  hook: string | null;
  bodyMarkdown: string;
  ctaLine: string;
  ctaHref: string;
  sources: unknown;
};

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/**
 * Markdown from the drafter, rendered with a deliberately narrow element
 * set: headings, paragraphs, lists, links, emphasis. No raw HTML passes
 * through (react-markdown's default), so a model cannot inject markup even
 * if it tried.
 *
 * `date` is the date shown under "Guides": the publish date when live, and
 * today in a preview (the date it would carry if published now).
 */
export function GuideArticle({
  guide,
  date,
}: {
  guide: GuideArticleData;
  date: Date;
}) {
  const sources = (
    Array.isArray(guide.sources) ? guide.sources : []
  ) as GuideSource[];

  return (
    <article className="max-w-[44rem]">
      <p className="t-small">
        <Link className="link" href="/guides">
          Guides
        </Link>
        {` · ${dateFmt.format(date)}`}
      </p>
      <h1 className="t-display mt-3">{guide.h1}</h1>
      {guide.hook && <p className="t-lead mt-5 text-forest">{guide.hook}</p>}

      <div className="prose-kept mt-8 text-[1.125rem]">
        <ReactMarkdown
          allowedElements={[
            'p',
            'h2',
            'h3',
            'ul',
            'ol',
            'li',
            'a',
            'strong',
            'em',
            'blockquote',
          ]}
          components={{
            a: ({ href, children }) => {
              const external = !!href && /^https?:\/\//i.test(href);
              return (
                <a
                  href={href}
                  {...(external ? { rel: 'noreferrer', target: '_blank' } : {})}
                >
                  {children}
                </a>
              );
            },
          }}
          unwrapDisallowed
        >
          {guide.bodyMarkdown}
        </ReactMarkdown>
      </div>

      {/* A guide written before a section was hidden may still point
          into it; drop the box rather than CTA to a 404. */}
      {!isHiddenPath(guide.ctaHref) && (
        <section className="mt-12 rounded-[4px] border border-hair bg-white p-6 sm:p-8">
          <h2 className="t-sub text-forest">{guide.ctaLine}</h2>
          <Button className="mt-5 max-sm:w-full" href={guide.ctaHref}>
            Read more
          </Button>
        </section>
      )}

      {sources.length > 0 && (
        <section className="mt-12 border-hair border-t pt-6">
          <h2 className="font-semibold text-[1rem] text-forest">Sources</h2>
          <ul className="t-small mt-2 space-y-2">
            {sources.map((s) => (
              <li key={s.url}>
                <a
                  className="link"
                  href={s.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  {s.title}
                </a>
                , {s.source}
                {s.publishedAt && !Number.isNaN(Date.parse(s.publishedAt))
                  ? `, ${dateFmt.format(new Date(s.publishedAt))}`
                  : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="t-small mt-8">
        This guide is an honest steer, not advice. Kept is not FCA authorised.
        For money worries, StepChange and Citizens Advice are free and
        independent.
      </p>
    </article>
  );
}
