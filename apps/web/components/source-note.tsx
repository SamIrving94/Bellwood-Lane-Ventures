'use client';

/**
 * The small number that points at where a figure comes from. The list is
 * folded shut, and not every browser opens a fold for a link into it.
 */
export function SourceNote({ n }: { n: string }) {
  return (
    <sup className="ml-0.5 font-normal font-sans text-[0.875rem] text-body leading-none">
      <a
        aria-label={`Source ${n}`}
        className="px-1 underline-offset-2 hover:underline"
        href={`#source-${n}`}
        onClick={() =>
          document
            .getElementById(`source-${n}`)
            ?.closest('details')
            ?.setAttribute('open', '')
        }
      >
        {n}
      </a>
    </sup>
  );
}
