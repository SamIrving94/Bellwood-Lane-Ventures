import type { ReactNode } from 'react';

const BOLD_PAIRS = /(\*\*[^*]+\*\*)/g;

/** Changes are written with **bold** key words, as What's New is. */
export function Rich({ text }: { text: string }): ReactNode {
  return text
    .split(BOLD_PAIRS)
    .filter(Boolean)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
        // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one sentence never change places
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      ) : (
        part
      )
    );
}

/** The same words without the marks, for a title. */
export const plain = (text: string): string => text.replaceAll('**', '');
