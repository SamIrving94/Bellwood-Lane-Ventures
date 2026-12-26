'use client';

import { type Added, addSeller } from '@/app/actions/deals/add-seller';
import { NO_SELLER, someoneToFind } from '@/lib/seller-form';
import { detailsPath } from '@/lib/seller-people';
import { PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  FormPopUp,
  NOT_YET,
  type PopUpState,
} from '../../components/form-pop-up';
import {
  SellerFields,
  useSellerForm,
} from '../../components/seller/seller-fields';

/** Somebody who rang, or was passed on to us: a card made by hand. */

type Same = Extract<Added, { same: unknown }>['same'];

function Form(popUp: PopUpState) {
  const router = useRouter();
  const state = useSellerForm(NO_SELLER);
  const [same, setSame] = useState<Same | null>(null);
  const { form } = state;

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
    // Their page, with "Pick a date" on it: the next thing to do.
    router.push(detailsPath(r.id));
  };

  return (
    <FormPopUp
      {...popUp}
      title="Add a seller"
      hint="Fill in what you know. You can add the rest later."
      yes={same ? 'Add them anyway' : 'Add them'}
      say={`${form.name.trim() || 'The seller'} is on the board.`}
      onSave={save}
    >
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
  const [{ open, turn }, setState] = useState({ open: start, turn: 1 });

  // "Add a seller" on Home comes here with ?add=1. A refresh should not open
  // the form a second time.
  useEffect(() => {
    if (start) {
      window.history.replaceState(null, '', '/pipeline');
    }
  }, [start]);

  return (
    <>
      <button
        type="button"
        data-press
        aria-haspopup="dialog"
        onClick={() => setState((s) => ({ open: true, turn: s.turn + 1 }))}
        className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 font-semibold text-base text-link hover:bg-accent md:min-h-10 md:border md:border-primary md:bg-primary md:text-primary-foreground md:text-sm md:hover:bg-primary/90"
      >
        <PlusIcon aria-hidden className="size-5 md:size-[1.125rem]" />
        <span>
          Add<span className="hidden lg:inline"> a seller</span>
        </span>
      </button>
      <Form
        key={turn}
        open={open}
        onClose={() => setState((s) => ({ ...s, open: false }))}
      />
    </>
  );
}
