'use client';

import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useState,
} from 'react';
import { PopUp } from './pop-up';
import { buttonStyle } from './seller/button-style';

/**
 * "Are you sure?", in the app's own words and looks. Only for things that
 * cannot be taken back: anything else is done at once, with Undo.
 */

type Question = {
  title: string;
  hint?: ReactNode;
  /** What the button does, as a verb: "Clear them". */
  yes: string;
  /** The way out. */
  no?: string;
};

const ConfirmContext = createContext<(q: Question) => Promise<boolean>>(() =>
  Promise.resolve(false)
);

/** `if (await confirm({ … }))`. Closing it any other way is a no. */
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState<{
    question: Question;
    answer: (yes: boolean) => void;
  } | null>(null);

  const confirm = useCallback(
    (question: Question) =>
      new Promise<boolean>((answer) => {
        setAsked({ question, answer });
        setOpen(true);
      }),
    []
  );
  const reply = (yes: boolean) => {
    asked?.answer(yes);
    setOpen(false);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {asked && (
        <PopUp
          question
          open={open}
          onClose={() => reply(false)}
          title={asked.question.title}
          hint={asked.question.hint}
          footer={
            <>
              <button
                type="button"
                onClick={() => reply(true)}
                className={buttonStyle(true)}
              >
                {asked.question.yes}
              </button>
              <button
                type="button"
                onClick={() => reply(false)}
                className={buttonStyle(false)}
              >
                {asked.question.no ?? 'Leave it'}
              </button>
            </>
          }
        />
      )}
    </ConfirmContext.Provider>
  );
}
