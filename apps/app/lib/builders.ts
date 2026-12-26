import { wholePhone } from './seller-people';
import { isEmail, oneSpaced } from './words';

/**
 * Builders and retired contractors who view homes for us and do the work.
 * Pure, tested (__tests__/builders.test.ts).
 */

export type BuilderForm = {
  name: string;
  email: string;
  phone: string;
  background: string;
  /** As typed: "SE15, SE22, BR1". */
  areas: string;
  notes: string;
};

export type Builder = BuilderForm & {
  id: string;
  /** Taking work now. */
  working: boolean;
  viewings: number;
  jobs: number;
};

export const NO_BUILDER: BuilderForm = {
  name: '',
  email: '',
  phone: '',
  background: '',
  areas: '',
  notes: '',
};

export type BuilderWrong = Partial<Record<keyof BuilderForm, string>>;

/** "SE15", "SE15 4AA", or "SE" for all of it. */
const AREA = /^([A-Z]{1,2}(?:\d[A-Z\d]?)?)(?:\d[A-Z]{2})?$/;

/** What was typed, as first halves of postcodes, and any that are not one. */
export function readAreas(typed: string): { areas: string[]; wrong: string[] } {
  const areas = new Set<string>();
  const wrong: string[] = [];
  // A whole postcode has a space in it, so its second half is joined on first.
  const words = typed
    .toUpperCase()
    .replace(/(\d[A-Z]?) +(\d[A-Z]{2})\b/g, '$1$2');
  for (const word of words.split(/[\s,;/]+/).filter(Boolean)) {
    const area = AREA.exec(word)?.[1];
    if (area) {
      areas.add(area);
    } else {
      wrong.push(word);
    }
  }
  return { areas: [...areas], wrong };
}

/** Do they work there? `outward` is the first half of the home's postcode. */
export const covers = (areas: string[], outward: string): boolean =>
  areas.some(
    (area) => area === outward || outward.replace(/\d.*$/, '') === area
  );

export function checkBuilder(form: BuilderForm): BuilderWrong {
  const wrong: BuilderWrong = {};
  if (!form.name.trim()) {
    wrong.name = 'Who are they?';
  }
  // The form for each viewing goes there.
  if (!isEmail(form.email)) {
    wrong.email = form.email.trim()
      ? 'That does not look like an email address.'
      : 'We need this to send them the form for each viewing.';
  }
  if (form.phone.trim() && !wholePhone(form.phone)) {
    wrong.phone = 'That is not a whole phone number.';
  }
  const [notArea] = readAreas(form.areas).wrong;
  if (notArea) {
    wrong.areas = `“${notArea.toLowerCase()}” is not the start of a postcode. Try SE15, or SE for all of it.`;
  }
  return wrong;
}

/** As it is stored. */
export function builderRow(form: BuilderForm) {
  const words = (text: string) => text.trim() || null;
  return {
    name: oneSpaced(form.name),
    email: form.email.trim().toLowerCase(),
    phone: wholePhone(form.phone),
    background: words(form.background),
    postcodeAreas: readAreas(form.areas).areas,
    notes: words(form.notes),
  };
}

const count = (n: number, one: string, many = `${one}s`): string =>
  `${n} ${n === 1 ? one : many}`;

/** "9 viewings, 2 jobs", or null for somebody new. */
export function builderDone(b: Pick<Builder, 'viewings' | 'jobs'>) {
  const done = [
    b.viewings > 0 && count(b.viewings, 'viewing'),
    b.jobs > 0 && count(b.jobs, 'job'),
  ].filter(Boolean);
  return done.length > 0 ? done.join(', ') : null;
}

/** "3 taking work, covering 6 areas." */
export function builderSum(builders: Builder[]): string | null {
  const working = builders.filter((b) => b.working);
  const areas = new Set(working.flatMap((b) => readAreas(b.areas).areas));
  if (builders.length === 0) {
    return null;
  }
  if (working.length === 0) {
    return 'Nobody is taking work just now.';
  }
  return areas.size > 0
    ? `${working.length} taking work, covering ${count(areas.size, 'area')}.`
    : `${working.length} taking work.`;
}
