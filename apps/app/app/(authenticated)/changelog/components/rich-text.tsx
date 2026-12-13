import type { ReactNode } from 'react';

const BOLD_PAIRS = /(\*\*[^*]+\*\*)/g;

/**
 * Changelog copy is written with **bold** keywords (as What's New is).
 * Turn each **pair** into <strong>; anything unpaired stays as typed.
 * No 'use client': works in server and client components alike.
 */
export function Rich({ text }: { text: string }): ReactNode {
  return text
    .split(BOLD_PAIRS)
    .filter(Boolean)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      ) : (
        part
      )
    );
}

/** The same text with the ** marks removed, for labels and titles. */
export const plain = (text: string): string => text.replaceAll('**', '');
