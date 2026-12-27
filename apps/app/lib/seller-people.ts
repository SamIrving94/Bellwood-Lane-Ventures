import { tidyName } from '@repo/database/person-name';
import { withFirstZero } from '@repo/database/phone';
import { ADDRESS_NOT_GIVEN } from '@repo/database/pipeline';
import { outwardCode } from '@repo/push/message';
import type { NeedCard, NeedKind, WroteBy } from './needs-you';

/**
 * One seller in the shape the cards, the buttons and the "How did it go?"
 * sheet share. No reads here, so it is safe in the browser; seller-cards.ts
 * fills it in.
 */

/** What to call a card: their name, or the address when there is no name. */
export const cardName = (
  card: Pick<NeedCard, 'sellerName' | 'address'>
): string =>
  tidyName(card.sellerName ?? '') ||
  (card.address === ADDRESS_NOT_GIVEN ? 'Name not known' : card.address);

/**
 * "9 Mill Lane, CT1 9ZZ", or just the postcode when there is no address or
 * the address is already standing in for a missing name.
 */
export function wholePlace(
  card: Pick<NeedCard, 'sellerName' | 'address' | 'postcode'>
): string | null {
  const address =
    card.sellerName?.trim() && card.address !== ADDRESS_NOT_GIVEN
      ? card.address
      : null;
  const postcode = outwardCode(card.postcode) ? card.postcode : null;
  return [address, postcode].filter(Boolean).join(', ') || null;
}

/** A step that ends in more than a talk. */
export type SellerJob =
  | {
      kind: 'viewed';
      /** When we saw their home, as ISO text. */
      at: string;
      /** They have no offer from us yet, so this is when we say. */
      offer: boolean;
    }
  | { kind: 'offer' };

export type SellerPerson = {
  dealId: string;
  /** The heading (cardName). */
  name: string;
  /** Their first name, for "How did it go with Fiona?". */
  first: string | null;
  /** "CR2". */
  place: string | null;
  /** "9 Mill Lane, CR2 9ZZ". */
  where: string | null;
  phone: string | null;
  email: string | null;
  /** wa.me with the founders' own draft. Null without a usable number. */
  whatsapp: string | null;
  /** A later day already in the diary, offered first in the sheet. */
  keep: { at: string; label: string } | null;
  /** They wrote and nobody has answered: "No reply needed" is offered. */
  waiting: boolean;
  /** "They said STOP to texts yesterday." Then: a call or an email, only. */
  stopped: string | null;
  /** Tries so far, while nobody has spoken to them. */
  tries: number | null;
  /** A call or a visit is agreed for later today. */
  laterToday: boolean;
  job: SellerJob | null;
};

export type SellerCardData = SellerPerson & {
  kind: NeedKind;
  /** Top right: "9:12am", "2pm", "3 days late". */
  when: string;
  /** True when `when` is bad news and should look like it. */
  late: boolean;
  line: string;
  /** A second, quieter line. */
  small: string | null;
  /** Who they are, in a line. Null when `line` already says it. */
  about: string | null;
  /** How they got in touch, for the icon. */
  by: WroteBy | null;
};

/** Everything said with one seller, and the box to answer in. */
export const threadPath = (dealId: string) => `/inbox/seller/${dealId}`;

/** Everything we know about them, and the deal. The other half of a seller. */
export const detailsPath = (dealId: string) => `/deals/${dealId}`;

const SELLER_PAGE = /^\/(inbox\/seller|deals)\/([^/]+)$/;
/** Under /deals, but not a seller. */
const NOT_A_SELLER = new Set(['email-log', 'offer-config']);

export type SellerTab = 'messages' | 'details';

/** Whose page this is, and which half of it. Null on every other page. */
export function sellerAt(
  pathname: string
): { dealId: string; tab: SellerTab } | null {
  const [, half, dealId] = SELLER_PAGE.exec(pathname) ?? [];
  if (!dealId || NOT_A_SELLER.has(dealId)) {
    return null;
  }
  return { dealId, tab: half === 'deals' ? 'details' : 'messages' };
}

/** How it was said, over a message. */
export const VIA_WORD = {
  text: 'Text',
  email: 'Email',
  page: 'Tracking page',
  note: 'Note',
} as const;

const TEL_JUNK = /[^\d+]/g;

/** What a tel: link dials. Null when it is not a phone number at all. */
export function dialable(phone: string | null): string | null {
  const digits = withFirstZero(phone ?? '').replace(TEL_JUNK, '');
  return digits.length >= 6 ? digits : null;
}

const UK_PHONE = /^0\d{9,10}$/;
const PHONE_ABROAD = /^(?:\+|00)\d{8,15}$/;

/**
 * For a form: the digits of a whole number, or null for half of one. Only the
 * digits are kept, so a search or a text from them finds the person.
 */
export function wholePhone(typed: string): string | null {
  const digits = dialable(typed) ?? '';
  return UK_PHONE.test(digits) || PHONE_ABROAD.test(digits) ? digits : null;
}

/** London and the other 02 numbers, then the big cities, then the rest. */
const UK_NUMBERS: [RegExp, string][] = [
  [/^(?:\+44|0)(2\d)(\d{4})(\d{4})$/, '0$1 $2 $3'],
  [/^(?:\+44|0)(11\d|1\d1)(\d{3})(\d{4})$/, '0$1 $2 $3'],
  [/^(?:\+44|0)(\d{4})(\d{6})$/, '0$1 $2'],
];

/** "+447700900123" as people read it out: "07700 900123". */
export function readablePhone(phone: string): string {
  const digits = withFirstZero(phone).replace(TEL_JUNK, '');
  const [shape, spaced] = UK_NUMBERS.find(([s]) => s.test(digits)) ?? [];
  return shape && spaced ? digits.replace(shape, spaced) : phone;
}

/** Someone who texted from a number that is on no card. */
export type UnknownCardData = {
  threadId: string;
  phone: string;
  when: string;
  late: boolean;
  line: string;
};
