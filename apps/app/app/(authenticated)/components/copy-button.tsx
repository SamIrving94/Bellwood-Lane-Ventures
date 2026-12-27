'use client';

import { CheckIcon, CopyIcon } from 'lucide-react';
import { useState } from 'react';
import { tell } from './notice';
import { QUIET_BUTTON } from './seller/button-style';

const COPIED_MS = 2000;

/** Puts something on the clipboard, to paste wherever you are. */
export function CopyButton({
  text,
  label = 'Copy link',
  className = QUIET_BUTTON,
}: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), COPIED_MS);
      },
      // The phone said no, so show it to copy by hand.
      () => tell(text, { as: 'stays' })
    );
  return (
    <button type="button" onClick={copy} className={className}>
      {copied ? (
        <CheckIcon aria-hidden className="size-4" />
      ) : (
        <CopyIcon aria-hidden className="size-4" />
      )}
      <span aria-live="polite">{copied ? 'Copied' : label}</span>
    </button>
  );
}
