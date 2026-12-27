'use client';

import { editSeller } from '@/app/actions/deals/edit-seller';
import type { SellerField, SellerForm } from '@/lib/seller-form';
import { useEffect } from 'react';
import {
  FormPopUp,
  NOT_YET,
  type PopUpState,
} from '../../components/form-pop-up';
import {
  SellerFields,
  useSellerForm,
} from '../../components/seller/seller-fields';

/** Puts a seller's details right. Only what was changed is sent. */
export function EditSeller({
  dealId,
  first,
  saved,
  start = null,
  ...popUp
}: PopUpState & {
  dealId: string;
  first: string | null;
  saved: SellerForm;
  /** The box they tapped "Add" beside. */
  start?: SellerField | null;
}) {
  const state = useSellerForm(saved);
  const { form, boxes } = state;

  // Straight to the empty box, once the pop-up has slid in and settled.
  useEffect(() => {
    if (!start) {
      return;
    }
    const timer = setTimeout(
      () =>
        boxes.current
          ?.querySelector<HTMLInputElement>(`[name="${start}"]`)
          ?.focus(),
      320
    );
    return () => clearTimeout(timer);
  }, [start, boxes]);

  const save = async () => {
    const changed = (Object.keys(form) as SellerField[]).filter(
      (name) => form[name] !== saved[name]
    );
    if (!state.check(changed)) {
      return NOT_YET;
    }
    await editSeller(
      dealId,
      Object.fromEntries(changed.map((name) => [name, form[name]]))
    );
  };

  return (
    <FormPopUp
      {...popUp}
      title={first ? `${first}’s details` : 'Their details'}
      onSave={save}
    >
      <SellerFields state={state} />
    </FormPopUp>
  );
}
