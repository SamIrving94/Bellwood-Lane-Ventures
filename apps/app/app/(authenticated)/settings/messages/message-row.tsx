'use client';

import { cn } from '@repo/design-system/lib/utils';
import { type ReactNode, useState } from 'react';
import { FoldRow } from '../../components/fold-row';
import { AreaField } from '../../components/form';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { BUBBLE, OURS } from '../../components/thread/bubble';

/**
 * One message we send: closed, it reads as it goes out. Open, the words can
 * be changed, with what the seller would get shown as they are typed.
 */
export function MessageRow({
  title,
  hint,
  words,
  none = 'Not used',
  most = 400,
  example,
  first,
  onSave,
  children,
}: {
  title: string;
  /** When it goes, and what it has to have in it. */
  hint: ReactNode;
  words: string;
  /** How it stands when there are no words. */
  none?: string;
  most?: number;
  /** What a made-up seller would get. */
  example: (words: string) => string;
  /** The words we started with, to go back to. */
  first?: string;
  /** Saves the words. Throws, or answers "no", when they break a rule. */
  onSave: (words: string) => Promise<unknown>;
  children?: ReactNode;
}) {
  const [text, setText] = useState(words);
  const [saved, setSaved] = useState(words);
  const { busy, save } = useSave();
  const changed = text.trim() !== saved.trim();

  return (
    <FoldRow
      title={title}
      look={changed}
      status={
        changed ? (
          'Not saved yet'
        ) : (
          <span className="line-clamp-1">
            {saved.trim() ? example(saved) : none}
          </span>
        )
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save(() => onSave(text), {
            say: 'Saved. It goes out like that from now on.',
            after: () => setSaved(text),
          });
        }}
      >
        <AreaField
          label="The words"
          hint={hint}
          maxLength={most}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {text.trim() && (
          <div>
            <p className="mb-1.5 font-medium text-sm">What Jo would get</p>
            <p
              className={cn(
                BUBBLE,
                OURS.said,
                'ml-auto w-fit whitespace-pre-wrap [overflow-wrap:anywhere]'
              )}
            >
              {example(text)}
            </p>
          </div>
        )}
        {changed && (
          <div className="flex animate-appear flex-wrap gap-2">
            <button type="submit" disabled={busy} className={buttonStyle(true)}>
              {busy ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setText(saved)}
              className={buttonStyle(false)}
            >
              Leave it as it was
            </button>
          </div>
        )}
        {!changed && first && first.trim() !== saved.trim() && (
          <button
            type="button"
            onClick={() => setText(first)}
            className="min-h-11 self-start rounded-lg px-2 font-semibold text-link text-sm"
          >
            Use the words we started with
          </button>
        )}
      </form>
      {children}
    </FoldRow>
  );
}
