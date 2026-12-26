import { pounds } from './money';
import { bag, number, text } from './scout-words';
import { calmAddress } from './words';

/**
 * A grant of probate the app has read, in plain words. It is stored as loose
 * JSON (`DocumentExtract.extractJson`), so every part is read as if it may be
 * missing. Pure, and tested (__tests__/grant-words.test.ts).
 */

export type Line = {
  label?: string;
  value: string;
  more?: string;
  /** Where it says so: `Page 2: “MARGARET ELLIS of 4 Orchard Way”`. */
  from?: string;
};

const DAY = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

const KINDS: Record<string, string> = {
  probate: 'A grant of probate',
  letters_of_administration: 'Letters of administration',
};

/** Below this the reader is not sure of itself, and we say so. */
const SURE = 0.6;

const from = (part: unknown): string | undefined => {
  const { pageIndex, excerpt } = bag(bag(part).citation);
  const words = text(excerpt);
  return words ? `Page ${(number(pageIndex) ?? 0) + 1}: “${words}”` : undefined;
};

const day = (iso: string): string => {
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? iso : DAY.format(at);
};

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const person = (e: unknown): Line | null => {
  const name = text(bag(e).name);
  const address = text(bag(e).address);
  return name
    ? {
        value: name,
        more: address ? calmAddress(address) : undefined,
        from: from(e),
      }
    : null;
};

const home = (p: unknown): Line | null => {
  const address = text(bag(p).address);
  const postcode = text(bag(p).postcode);
  if (!address) {
    return null;
  }
  const whole =
    postcode && !address.includes(postcode)
      ? `${address}, ${postcode}`
      : address;
  return { value: calmAddress(whole), from: from(p) };
};

const found = <T>(v: T | null): v is T => v !== null;

export type Grant = {
  /** "A grant of probate". Null when it is some other paper. */
  kind: string | null;
  sure: boolean;
  estate: Line[];
  people: Line[];
  homes: Line[];
  /** What you would look for on a grant and it does not say. */
  missing: string[];
};

export function readGrant(json: unknown): Grant {
  const g = bag(json);
  const fact = (
    label: string,
    key: string,
    say: (value: string) => string = (v) => v
  ): Line | null => {
    const value = text(bag(g[key]).value);
    return value ? { label, value: say(value), from: from(g[key]) } : null;
  };
  const money = (label: string, key: string): Line | null => {
    const pence = number(bag(g[key]).value);
    return pence === null
      ? null
      : { label, value: pounds(pence), from: from(g[key]) };
  };
  const tax = bag(g.ihtPaidIndicator).value;

  const solicitor = fact('Solicitor', 'solicitorFirm');
  const people = list(g.executors).map(person).filter(found);
  const homes = list(g.propertyAddresses).map(home).filter(found);
  return {
    kind: KINDS[text(g.grantType) ?? ''] ?? null,
    sure: (number(g.confidence) ?? 0) >= SURE,
    estate: [
      fact('Who died', 'deceasedName'),
      fact('Died', 'dateOfDeath', day),
      fact('Granted', 'dateOfGrant', day),
      solicitor,
      money('Worth, before debts', 'totalEstateGrossPence'),
      money('Worth, after debts', 'totalEstateNetPence'),
      typeof tax === 'boolean'
        ? {
            label: 'Inheritance tax',
            value: tax ? 'Paid' : 'Not paid',
            from: from(g.ihtPaidIndicator),
          }
        : null,
    ].filter(found),
    people,
    homes,
    missing: [
      people.length === 0 && 'who can sell',
      homes.length === 0 && 'an address',
      !solicitor && 'a solicitor',
    ].filter((m) => m !== false),
  };
}

export type StoredPaper = {
  filename: string;
  deceasedName: string | null;
  primaryAddress: string | null;
  errorReason: string | null;
};

/** What to call it: whose estate it is, or the file's own name. */
export const paperTitle = (p: StoredPaper): string =>
  p.deceasedName?.trim() ? `Estate of ${p.deceasedName.trim()}` : p.filename;

/** Nothing on it could be used: a broken read, or some other paper. */
export const isUnread = (p: StoredPaper): boolean =>
  Boolean(p.errorReason) || !(p.deceasedName || p.primaryAddress);
