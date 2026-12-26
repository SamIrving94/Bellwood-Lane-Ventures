'use client';

import { editSeller } from '@/app/actions/deals/edit-seller';
import {
  HOME_TYPES,
  type SellerField,
  type SellerForm,
  WHY_SELLING,
  checkSeller,
} from '@/lib/seller-form';
import { useEffect, useRef, useState } from 'react';
import {
  AreaField,
  MoneyField,
  SelectField,
  TextField,
} from '../../components/form';
import {
  FormPopUp,
  NOT_YET,
  type PopUpState,
} from '../../components/form-pop-up';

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
  const [form, setForm] = useState(saved);
  const [wrong, setWrong] = useState<Partial<Record<SellerField, string>>>({});
  const boxes = useRef<HTMLDivElement>(null);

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
  }, [start]);

  const box = (name: SellerField) => ({
    name,
    value: form[name],
    error: wrong[name],
    onChange: (e: { target: { value: string } }) => put(name, e.target.value),
  });
  const put = (name: SellerField, value: string) => {
    setForm((f) => ({ ...f, [name]: value }));
    setWrong((w) => ({ ...w, [name]: undefined }));
  };

  const save = async () => {
    const changed = (Object.keys(form) as SellerField[]).filter(
      (name) => form[name] !== saved[name]
    );
    const all = checkSeller(form).wrong;
    const bad = Object.fromEntries(
      changed.flatMap((name) => (all[name] ? [[name, all[name]]] : []))
    );
    setWrong(bad);
    if (Object.keys(bad).length > 0) {
      boxes.current
        ?.querySelector<HTMLInputElement>(`[name="${Object.keys(bad)[0]}"]`)
        ?.focus();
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
      <div ref={boxes} className="flex flex-col gap-4">
        <TextField label="Name" autoComplete="off" {...box('name')} />
        <TextField
          label="Phone"
          type="tel"
          autoComplete="off"
          {...box('phone')}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="off"
          autoCapitalize="none"
          {...box('email')}
        />
        <TextField label="Address" autoComplete="off" {...box('address')} />
        <TextField
          label="Postcode"
          autoComplete="off"
          autoCapitalize="characters"
          className="max-w-48"
          {...box('postcode')}
        />
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
          <SelectField label="Kind of home" {...box('propertyType')}>
            <option value="">Not known</option>
            {HOME_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Bedrooms"
            inputMode="numeric"
            autoComplete="off"
            {...box('bedrooms')}
          />
        </div>
        <SelectField label="Why they are selling" {...box('sellerType')}>
          {WHY_SELLING.map((w) => (
            <option key={w.value} value={w.value}>
              {w.label}
            </option>
          ))}
        </SelectField>
        <MoneyField
          label="What they hope to get"
          name="asking"
          value={form.asking}
          error={wrong.asking}
          onChange={(text) => put('asking', text)}
        />
        <AreaField label="Notes" hint="Only we see these." {...box('notes')} />
      </div>
    </FormPopUp>
  );
}
