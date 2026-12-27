/**
 * WHAT TO CALL SOMEBODY
 * ---------------------
 * People type their name how they like: "Mr John Smith", "margaret", "J
 * SMITH". Until 26 Dec 2026 we took the first word, so John got "Hi Mr, it's
 * Kept here." One rule now, for the app, the alerts, the texts and the
 * emails. Pure, and safe in the browser.
 */

const TITLES = new Map([
  ['mr', 'Mr'],
  ['mrs', 'Mrs'],
  ['ms', 'Ms'],
  ['miss', 'Miss'],
  ['mx', 'Mx'],
  ['dr', 'Dr'],
  ['prof', 'Prof'],
  ['professor', 'Professor'],
  ['rev', 'Rev'],
  ['revd', 'Rev'],
  ['sir', 'Sir'],
  ['lady', 'Lady'],
  ['lord', 'Lord'],
  ['dame', 'Dame'],
]);

/** A firm, a family, or somebody who has died: nobody to say "Hi" to. */
const NOT_ONE_PERSON =
  /\b(ltd|limited|llp|plc|solicitors?|lettings?|properties|estates?|executors?|exors?|trustees?|family|occupiers?|owners?|unknown|none|n\/a)\b/i;

/** "van der Berg" keeps its small letters. */
const SMALL = new Set([
  'van',
  'von',
  'der',
  'den',
  'de',
  'da',
  'di',
  'la',
  'le',
]);

const GAPS = /\s+/;
/** "Mr/Mrs Smith" is two words, however it was typed. */
const JOINS = /[\s/]+/;
const EDGES = /^[^\p{L}\d@]+|[^\p{L}\d@]+$/gu;
const NOT_A_NAME = /[@\d]/;
const HAS_VOWEL = /[aeiouyà-ÿ]/i;
const FIRST_LETTERS = /(^|[-'’])\p{L}/gu;
const SCOTTISH = /^Mc(\p{L})/u;
const INITIAL = /^\p{L} /u;

const titleOf = (word: string): string | null =>
  TITLES.get(word.replace(EDGES, '').toLowerCase()) ?? null;

const isShouted = (text: string) =>
  text === text.toUpperCase() && text !== text.toLowerCase();

/** "margaret" and "MARGARET" → "Margaret". "DeShawn" and "JJ" stay. */
function proper(word: string, allShouted: boolean): string {
  const shouted = isShouted(word) && (allShouted || word.length > 2);
  const plain = shouted ? HAS_VOWEL.test(word) : word === word.toLowerCase();
  return plain
    ? word
        .toLowerCase()
        .replace(FIRST_LETTERS, (letter) => letter.toUpperCase())
        .replace(SCOTTISH, (_, letter: string) => `Mc${letter.toUpperCase()}`)
    : word;
}

/**
 * What a friendly person would call them. "Mr John Smith" → "John", "mr
 * smith" → "Mr Smith", "J Smith" → "J Smith". Null when it is not somebody's
 * name: an email address, a number, a firm.
 */
export function firstName(full: string | null | undefined): string | null {
  if (!full || NOT_ONE_PERSON.test(full)) {
    return null;
  }
  const shouted = isShouted(full);
  const titles: string[] = [];
  const names: string[] = [];
  let initial: string | null = null;
  for (const typed of full.trim().split(JOINS)) {
    const word = typed.replace(EDGES, '');
    const title = names.length === 0 ? titleOf(word) : null;
    if (title) {
      titles.push(title);
    } else if (word.length > 1 && !(titles.length > 0 && word === 'and')) {
      names.push(word);
    } else if (word && names.length === 0) {
      initial ??= word.toUpperCase();
    }
  }
  const [name, ...others] = names;
  if (!name || NOT_A_NAME.test(name)) {
    return null;
  }
  const said = proper(name, shouted);
  if (others.length > 0) {
    return said;
  }
  // One word is left, and a title or an initial before it: their surname.
  const before = titles.length > 0 ? titles.join(' & ') : initial;
  return before ? `${before} ${said}` : said;
}

/**
 * The name for after "Hi". The same, but nobody writes "Hi J Smith", so that
 * is null and the message says "Hi," instead.
 */
export function greetingName(full: string | null | undefined): string | null {
  const name = firstName(full);
  return name && !INITIAL.test(name) ? name : null;
}

/**
 * A whole name as it should look in a list. "MARGARET SMITH" → "Margaret
 * Smith". A name somebody typed with care is left exactly as it is.
 */
export function tidyName(full: string): string {
  const name = full.trim();
  if (NOT_A_NAME.test(name)) {
    return name;
  }
  const shouted = isShouted(name);
  const small = name === name.toLowerCase();
  return name
    .split(GAPS)
    .map((word, i) => {
      if (i > 0 && !small && SMALL.has(word)) {
        return word;
      }
      const title = i === 0 ? titleOf(word) : null;
      return title ?? proper(word, shouted);
    })
    .join(' ');
}
