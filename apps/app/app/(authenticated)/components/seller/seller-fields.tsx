'use client';

import {
  HOME_TYPES,
  type SellerField,
  type SellerForm,
  WHY_SELLING,
  checkSeller,
} from '@/lib/seller-form';
import { type RefObject, useRef, useState } from 'react';
import { AreaField, MoneyField, SelectField, TextField } from '../form';

/**
 * The boxes for who a seller is and what their home is like. The same ones
 * put a card right and make a new one.
 */

type Wrong = Partial<Record<SellerField, string>>;

export type SellerFormState = {
  form: SellerForm;
  wrong: Wrong;
  boxes: RefObject<HTMLDivElement | null>;
  put: (name: SellerField, value: string) => void;
  /** Says what is wrong beside each box. False when anything is. */
  check: (only?: SellerField[], also?: (form: SellerForm) => Wrong) => boolean;
};

export function useSellerForm(saved: SellerForm): SellerFormState {
  const [form, setForm] = useState(saved);
  const [wrong, setWrong] = useState<Wrong>({});
  const boxes = useRef<HTMLDivElement>(null);
  return {
    form,
    wrong,
    boxes,
    put: (name, value) => {
      setForm((f) => ({ ...f, [name]: value }));
      setWrong((w) => ({ ...w, [name]: undefined }));
    },
    check: (only, also) => {
      const all = { ...checkSeller(form).wrong, ...also?.(form) };
      const bad = Object.entries(all).filter(
        ([name, words]) =>
          words && (only?.includes(name as SellerField) ?? true)
      );
      setWrong(Object.fromEntries(bad));
      if (bad.length > 0) {
        boxes.current
          ?.querySelector<HTMLInputElement>(`[name="${bad[0][0]}"]`)
          ?.focus();
      }
      return bad.length === 0;
    },
  };
}

export function SellerFields({ state }: { state: SellerFormState }) {
  const { form, wrong, boxes, put } = state;
  const box = (name: SellerField) => ({
    name,
    value: form[name],
    error: wrong[name],
    onChange: (e: { target: { value: string } }) => put(name, e.target.value),
  });
  return (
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
        className="max-w-[12rem]"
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
  );
}
