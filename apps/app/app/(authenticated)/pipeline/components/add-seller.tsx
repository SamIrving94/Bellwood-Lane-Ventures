'use client';

import { type Added, addSeller } from '@/app/actions/deals/add-seller';
import { NO_SELLER, someoneToFind } from '@/lib/seller-form';
import { detailsPath } from '@/lib/seller-people';
import { longAgo } from '@/lib/uk-time';
import { PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  FormPopUp,
  NOT_YET,
  type PopUpState,
} from '../../components/form-pop-up';
import { openPage } from '../../components/layers';
import { BAR_BUTTON } from '../../components/seller/button-style';
import {
  SellerFields,
  useSellerForm,
} from '../../components/seller/seller-fields';
import {
  forgetSeller,
  keepSeller,
  startedSeller,
  wasTyping,
} from './started-seller';

/** Somebody who rang, or was passed on to us: a card made by hand. */

type Same = Extract<Added, { same: unknown }>['same'];

function Form({
  startAgain,
  ...popUp
}: PopUpState & { startAgain: () => void }) {
  const [started] = useState(startedSeller);
  const state = useSellerForm(started?.form ?? NO_SELLER);
  const [same, setSame] = useState<Same | null>(null);
  const { form } = state;
  const { open } = popUp;

  // Kept on the phone as it is typed. Leaving the page says it is not open
  // any more, and a refresh never gets to: that is how the two are told apart.
  const typed = useRef({ form, done: false });
  useEffect(() => {
    typed.current.form = form;
    if (!typed.current.done) {
      keepSeller(form, open);
    }
  }, [form, open]);
  useEffect(() => {
    const kept = typed.current;
    return () => {
      if (!kept.done) {
        keepSeller(kept.form, false);
      }
    };
  }, []);
  const forget = () => {
    typed.current.done = true;
    forgetSeller();
  };

  const save = async () => {
    const problem = (f: typeof form) => {
      const name = someoneToFind(f);
      return name ? { name } : {};
    };
    if (!state.check(undefined, problem)) {
      return NOT_YET;
    }
    const r = await addSeller(form, same !== null);
    if ('same' in r) {
      setSame(r.same);
      return NOT_YET;
    }
    forget();
    // Their page, with "Pick a date" on it: the next thing to do.
    openPage(detailsPath(r.id));
  };

  return (
    <FormPopUp
      {...popUp}
      title="Add a seller"
      hint="Fill in what you know. You can add the rest later."
      yes={same ? 'Add them anyway' : 'Add them'}
      say={`${form.name.trim() || 'The seller'} is on the board.`}
      kept="Kept for later. Tap Add to carry on."
      onSave={save}
    >
      {started && (
        <p className="flex flex-wrap items-center justify-between gap-x-4 rounded-xl bg-muted px-4 py-1.5 text-base">
          You typed this {longAgo(new Date(started.at), new Date())}.
          <button
            type="button"
            onClick={() => {
              forget();
              startAgain();
            }}
            className="min-h-11 font-medium text-link"
          >
            Start again
          </button>
        </p>
      )}
      {same && (
        <div
          role="alert"
          className="rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-base text-warn-ink"
        >
          <p>
            <strong className="font-semibold">{same.name}</strong> has the same
            number or email. They are at {same.stage}.
          </p>
          <Link
            href={detailsPath(same.id)}
            className="mt-1 inline-flex min-h-10 items-center font-semibold underline underline-offset-4"
          >
            Open their card
          </Link>
        </div>
      )}
      <SellerFields state={state} />
    </FormPopUp>
  );
}

export function AddSeller({ start }: { start: boolean }) {
  const [{ open, turn }, setState] = useState({ open: false, turn: 0 });
  const show = () => setState((s) => ({ open: true, turn: s.turn + 1 }));

  // "Add a seller" on Home comes here with ?add=1. A refresh should not open
  // the form a second time, unless it was half typed.
  useEffect(() => {
    if (start) {
      window.history.replaceState(null, '', '/pipeline');
    }
    if (start || wasTyping()) {
      setState({ open: true, turn: 1 });
    }
  }, [start]);

  return (
    <>
      <button
        type="button"
        data-press
        data-tour="add-seller"
        aria-haspopup="dialog"
        onClick={show}
        className={BAR_BUTTON}
      >
        <PlusIcon aria-hidden className="size-5 md:size-[1.125rem]" />
        <span>
          Add<span className="hidden lg:inline"> a seller</span>
        </span>
      </button>
      {turn > 0 && (
        <Form
          key={turn}
          open={open}
          onClose={() => setState((s) => ({ ...s, open: false }))}
          startAgain={show}
        />
      )}
    </>
  );
}
