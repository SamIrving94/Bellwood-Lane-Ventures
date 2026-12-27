'use client';

import { NO_SELLER, type SellerForm } from '@/lib/seller-form';
import { phoneStore } from '../../components/phone-store';

/**
 * A new seller, half typed. They are typed in while they are still on the
 * line, so a refresh or a closed app must not lose them. It goes once they
 * are saved, and after a day whatever happens: it is a name and a number.
 */

type Started = {
  form: SellerForm;
  at: number;
  /** The form was on screen when the page went. */
  open: boolean;
};

const MINUTE = 60 * 1000;
const KEEP_MS = 24 * 60 * MINUTE;
const STILL_AT_IT_MS = 15 * MINUTE;
const ONE = 'new';

const store = phoneStore<Started>('kept.new-seller', (s) =>
  Date.now() - s.at < KEEP_MS ? s : null
);

const isEmpty = (form: SellerForm) =>
  Object.entries(NO_SELLER).every(
    ([name, empty]) => form[name as keyof SellerForm].trim() === empty
  );

export const startedSeller = (): Started | undefined => store.get(ONE);

export const keepSeller = (form: SellerForm, open: boolean) =>
  store.set(ONE, isEmpty(form) ? null : { form, at: Date.now(), open });

export const forgetSeller = () => store.set(ONE, null);

/** The page went from under them a moment ago, so the form comes back up. */
export const wasTyping = (): boolean => {
  const started = startedSeller();
  return Boolean(started?.open && Date.now() - started.at < STILL_AT_IT_MS);
};
