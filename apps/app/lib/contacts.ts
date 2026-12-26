import { dialable, readablePhone } from './seller-people';

/**
 * People we work with who are not sellers: estate agents, solicitors and
 * investors. Pure, tested (__tests__/contacts.test.ts).
 */

export const CONTACT_TYPES = [
  { value: 'estate_agent', one: 'Estate agent', many: 'Estate agents' },
  { value: 'solicitor', one: 'Solicitor', many: 'Solicitors' },
  { value: 'investor', one: 'Investor', many: 'Investors' },
  { value: 'sourcer', one: 'Property finder', many: 'Property finders' },
  { value: 'vendor', one: 'Seller', many: 'Sellers' },
] as const;

export const contactType = (value: string): string =>
  CONTACT_TYPES.find((t) => t.value === value)?.one ?? value.replace(/_/g, ' ');

/** Put on by the weekly search for agents, until somebody rings them. */
const NOT_YET = 'status:not_yet_contacted';

export const notContacted = (tags: string[]): boolean => tags.includes(NOT_YET);

export type ContactForm = {
  type: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  location: string;
  notes: string;
  /** We have been in touch. */
  contacted: boolean;
};

export type Contact = ContactForm & { id: string };

export const NO_CONTACT: ContactForm = {
  type: 'estate_agent',
  name: '',
  company: '',
  phone: '',
  email: '',
  location: '',
  notes: '',
  contacted: true,
};

export type ContactWrong = Partial<Record<keyof ContactForm, string>>;

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

export function checkContact(form: ContactForm): ContactWrong {
  const wrong: ContactWrong = {};
  if (!(form.name.trim() || form.company.trim())) {
    wrong.name = 'Who are they? A name or a firm will do.';
  }
  if (form.phone.trim() && !dialable(form.phone)) {
    wrong.phone = 'That does not look like a phone number.';
  }
  if (form.email.trim() && !EMAIL.test(form.email.trim())) {
    wrong.email = 'That does not look like an email address.';
  }
  return wrong;
}

/** As it is stored. An empty box is nothing, not an empty word. */
export function contactRow(form: ContactForm, tags: string[]) {
  const words = (text: string) => text.trim() || null;
  return {
    type: form.type,
    name: form.name.trim() || form.company.trim(),
    company: words(form.company),
    phone: form.phone.trim() ? dialable(form.phone) : null,
    email: words(form.email)?.toLowerCase() ?? null,
    location: words(form.location),
    notes: words(form.notes),
    tags: [
      ...tags.filter((t) => t !== NOT_YET),
      ...(form.contacted ? [] : [NOT_YET]),
    ],
  };
}

/** The line under a name: "Estate agent, Blackheath". */
export const contactLine = (c: Contact): string =>
  [
    c.company && c.company !== c.name ? c.company : null,
    contactType(c.type),
    c.location,
  ]
    .filter(Boolean)
    .join(', ');

/** Every word typed is somewhere in who they are, in any order. */
export function isContact(c: Contact, typed: string): boolean {
  const all = [
    c.name,
    c.company,
    c.email,
    c.location,
    c.notes,
    contactType(c.type),
    c.phone,
    c.phone && readablePhone(c.phone),
  ]
    .join(' ')
    .toLowerCase();
  return typed
    .toLowerCase()
    .split(/\s+/)
    .every((word) => all.includes(word));
}
