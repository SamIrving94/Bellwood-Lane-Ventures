import { ADDRESS_NOT_GIVEN } from '@repo/database/pipeline';
import {
  type CanonicalPropertyType,
  canonicalPropertyType,
} from '@repo/property-data/src/property-type';
import { penceFrom, poundsText } from './money';
import { REASONS } from './seller-facts';
import { dialable, readablePhone } from './seller-people';

/**
 * The form that changes who a seller is and what their home is like. The
 * same checks run in the browser, beside the box that is wrong, and again on
 * the server. Pure, and tested (__tests__/seller-form.test.ts).
 */

export type SellerForm = {
  name: string;
  phone: string;
  email: string;
  address: string;
  postcode: string;
  /** '' while nobody knows. */
  propertyType: string;
  bedrooms: string;
  sellerType: string;
  asking: string;
  notes: string;
};

export type SellerField = keyof SellerForm;

export const HOME_TYPES: { value: CanonicalPropertyType; label: string }[] = [
  { value: 'terraced', label: 'Terraced house' },
  { value: 'semi-detached', label: 'Semi-detached house' },
  { value: 'detached', label: 'Detached house' },
  { value: 'bungalow', label: 'Bungalow' },
  { value: 'flat', label: 'Flat' },
];

/** What is stored when the kind of home is not known (@repo/database). */
export const HOME_NOT_KNOWN = 'unknown';

export const WHY_SELLING = [
  { value: 'standard', label: 'Not known' },
  ...Object.entries(REASONS).map(([value, label]) => ({ value, label })),
];

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const SPACES = /\s+/g;
/** A whole postcode, or only its first half: "CT1 2AB", "CT1". */
const POSTCODE = /^([A-Z]{1,2}\d[A-Z\d]?)(?: ?(\d[A-Z]{2}))?$/;
const MOST_BEDROOMS = 20;
/** The largest whole number the column can hold, in pence. */
const MOST_PENCE = 2_000_000_000;

/** "ct12ab" as it is written on a letter: "CT1 2AB". Null when it is not one. */
export function tidyPostcode(text: string): string | null {
  const [, out, inward] =
    POSTCODE.exec(text.toUpperCase().replace(SPACES, ' ').trim()) ??
    POSTCODE.exec(text.toUpperCase().replace(SPACES, '')) ??
    [];
  return out ? [out, inward].filter(Boolean).join(' ') : null;
}

export type SellerDetails = {
  sellerName: string | null;
  sellerPhone: string | null;
  sellerEmail: string | null;
  address: string;
  postcode: string;
  propertyType: string;
  bedrooms: number | null;
  sellerType: string;
  askingPricePence: number | null;
  notes: string;
};

export type Checked = {
  data: SellerDetails;
  /** What is wrong, by box, in words to go under it. */
  wrong: Partial<Record<SellerField, string>>;
};

const UK_PHONE = /^0\d{9,10}$/;
const PHONE_ABROAD = /^(?:\+|00)\d{8,15}$/;

/** The digits alone, so a search or a text from them finds the card. */
const wholePhone = (text: string): string | null => {
  const digits = dialable(text) ?? '';
  return UK_PHONE.test(digits) || PHONE_ABROAD.test(digits) ? digits : null;
};

export function checkSeller(form: SellerForm): Checked {
  const wrong: Checked['wrong'] = {};
  const tidy = (text: string, most: number) =>
    text.replace(SPACES, ' ').trim().slice(0, most);

  const phone = wholePhone(form.phone);
  if (form.phone.trim() && !phone) {
    wrong.phone = 'That is not a whole phone number.';
  }
  const email = form.email.trim().toLowerCase().slice(0, 200);
  if (email && !EMAIL.test(email)) {
    wrong.email = 'That email is not quite right.';
  }
  const postcode = tidyPostcode(form.postcode);
  if (form.postcode.trim() && !postcode) {
    wrong.postcode = 'That is not a UK postcode.';
  }
  const beds = form.bedrooms.trim();
  const bedrooms = beds ? Number(beds) : null;
  if (
    bedrooms !== null &&
    !(Number.isInteger(bedrooms) && bedrooms >= 0 && bedrooms <= MOST_BEDROOMS)
  ) {
    wrong.bedrooms = 'A whole number, please.';
  }
  const asking = penceFrom(form.asking);
  if (form.asking.trim() && (asking === null || asking > MOST_PENCE)) {
    wrong.asking = 'That is not an amount of money.';
  }

  return {
    wrong,
    data: {
      sellerName: tidy(form.name, 120) || null,
      sellerPhone: phone,
      sellerEmail: email || null,
      address: tidy(form.address, 300) || ADDRESS_NOT_GIVEN,
      postcode: postcode ?? '',
      propertyType: canonicalPropertyType(form.propertyType) ?? HOME_NOT_KNOWN,
      bedrooms,
      sellerType: form.sellerType in REASONS ? form.sellerType : 'standard',
      askingPricePence: asking,
      notes: form.notes.trim().slice(0, 10_000),
    },
  };
}

/** An empty form: a new seller. */
export const NO_SELLER: SellerForm = {
  name: '',
  phone: '',
  email: '',
  address: '',
  postcode: '',
  propertyType: '',
  bedrooms: '',
  sellerType: 'standard',
  asking: '',
  notes: '',
};

/** A new card needs something to know it by. Null when it has that. */
export const someoneToFind = (form: SellerForm): string | null =>
  [form.name, form.phone, form.email, form.address].some((t) => t.trim())
    ? null
    : 'A name, a number or an address, please.';

/** What is in the boxes when the form opens. */
export const sellerForm = (
  deal: Omit<SellerDetails, 'notes'>,
  /** Our own part of the notes (card-notes.ts). */
  notes: string
): SellerForm => ({
  name: deal.sellerName ?? '',
  phone: deal.sellerPhone ? readablePhone(deal.sellerPhone) : '',
  email: deal.sellerEmail ?? '',
  address: deal.address === ADDRESS_NOT_GIVEN ? '' : deal.address,
  postcode: deal.postcode,
  propertyType: canonicalPropertyType(deal.propertyType) ?? '',
  bedrooms: deal.bedrooms === null ? '' : String(deal.bedrooms),
  sellerType: deal.sellerType,
  asking: poundsText(deal.askingPricePence),
  notes,
});

const NAMES: Partial<Record<keyof SellerDetails, string>> = {
  sellerName: 'name',
  sellerPhone: 'phone',
  sellerEmail: 'email',
  address: 'address',
  postcode: 'postcode',
  propertyType: 'kind of home',
  bedrooms: 'bedrooms',
  sellerType: 'reason for selling',
  askingPricePence: 'hoped-for price',
  notes: 'notes',
};

/**
 * "Changed their phone and address." for the card's log. Which things, never
 * what they are: the log is read by the AI summary, and contact details do
 * not go there.
 */
export function changedLine(changed: (keyof SellerDetails)[]): string | null {
  const names = changed.flatMap((key) => NAMES[key] ?? []);
  if (names.length === 0) {
    return null;
  }
  const last = names.at(-1);
  return `Changed their ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ` : ''}${last}.`;
}
