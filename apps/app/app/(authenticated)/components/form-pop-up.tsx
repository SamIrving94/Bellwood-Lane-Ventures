'use client';

import type { LucideIcon } from 'lucide-react';
import { type ReactNode, useId, useRef, useState } from 'react';
import { useConfirm } from './confirm';
import { tell } from './notice';
import { PopUp } from './pop-up';
import { type NotSaved, type SavedWords, saySaved, tried } from './saving';
import { buttonStyle } from './seller/button-style';

/**
 * A short form over the page, and the button that opens it. It stays open
 * until the save is done, so nothing typed is lost when the internet drops,
 * and what went wrong is said beside the button. It asks before it throws
 * away something you have changed, unless that is kept (`kept`).
 */

export type PopUpState = { open: boolean; onClose: () => void };

/** For an `onSave` that found something wrong and has said so by the box. */
export const NOT_YET = Symbol('not yet');

export function FormPopUp<T>({
  open,
  onClose,
  title,
  hint,
  yes = 'Save',
  say = 'Saved.',
  ready = true,
  kept,
  onSave,
  children,
}: PopUpState & {
  title: string;
  hint?: ReactNode;
  /** What the button does: "Book it". */
  yes?: string;
  say?: SavedWords<T>;
  /** False while there is nothing to save yet. */
  ready?: boolean;
  /** What was typed waits on the phone, so closing says this and asks nothing. */
  kept?: string;
  onSave: () => Promise<T | typeof NOT_YET>;
  children: ReactNode;
}) {
  const id = useId();
  const confirm = useConfirm();
  const changed = useRef(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<NotSaved | null>(null);

  const submit = async () => {
    if (busy || !ready) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const r = await tried(onSave);
    setBusy(false);
    if (!r.ok) {
      setProblem(r);
    } else if (r.answer !== NOT_YET) {
      onClose();
      saySaved(say, r.answer as T);
    }
  };

  const leave = async () => {
    if (kept) {
      onClose();
      if (changed.current) {
        tell(kept);
      }
      return;
    }
    if (
      !changed.current ||
      (await confirm({
        title: 'Close without saving?',
        hint: 'What you changed here will be lost.',
        yes: 'Close it',
        no: 'Keep going',
      }))
    ) {
      onClose();
    }
  };

  return (
    <PopUp
      open={open}
      onClose={leave}
      title={title}
      hint={hint}
      footer={
        <div className="flex flex-1 flex-col gap-3">
          {problem && (
            <p
              role="alert"
              className="flex items-center gap-3 font-medium text-bad-ink text-base"
            >
              <span className="flex-1">{problem.error}</span>
              {problem.stale && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="min-h-11 rounded-lg px-2 font-semibold text-link"
                >
                  Reload
                </button>
              )}
            </p>
          )}
          <button
            type="submit"
            form={id}
            disabled={!ready}
            aria-busy={busy}
            className={buttonStyle(true)}
          >
            {busy ? 'Saving…' : yes}
          </button>
        </div>
      }
    >
      <form
        id={id}
        noValidate
        onInput={() => {
          changed.current = true;
        }}
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          submit();
        }}
        className="flex flex-col gap-4"
      >
        {children}
      </form>
    </PopUp>
  );
}

/** A button, and what it opens. That starts fresh every time. */
export function PopUpButton({
  label,
  icon: Icon,
  main = false,
  className,
  children,
}: {
  label: ReactNode;
  icon?: LucideIcon;
  main?: boolean;
  /** Instead of the big button: a quiet link, say. */
  className?: string;
  children: (popUp: PopUpState) => ReactNode;
}) {
  const [{ open, turn }, setState] = useState({ open: false, turn: 0 });
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setState((s) => ({ open: true, turn: s.turn + 1 }))}
        className={className ?? `${buttonStyle(main)} flex-none px-4`}
      >
        {Icon && <Icon aria-hidden className="size-[1.125rem] shrink-0" />}
        {label}
      </button>
      {turn > 0 && (
        <Fresh key={turn}>
          {children({
            open,
            onClose: () => setState((s) => ({ ...s, open: false })),
          })}
        </Fresh>
      )}
    </>
  );
}

const Fresh = ({ children }: { children: ReactNode }) => children;
