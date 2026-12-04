/**
 * Quote check: did the model copy its evidence from the text, or make it up?
 *
 * Every scout model read returns a short quote as its evidence. A model can
 * return a quote that reads well and is not in the source at all. This is
 * the code check that catches it: the quote must appear in the text the
 * model was given, word for word.
 *
 * It is deliberately forgiving about things that are not invention:
 * letter case, runs of whitespace, curly versus straight quote marks, and
 * quote marks or full stops the model wrapped around its answer. It also
 * accepts a quote the model shortened with an ellipsis, as long as every
 * part appears in the source, in order.
 *
 * It is deliberately strict about everything else. A paraphrase fails. That
 * is the point: a person checking the lead must be able to find the words.
 *
 * Pure, no I/O. Used by the motivation read today; the same check is what
 * the notice reader (report rank 2) will run on every extracted field.
 */

/** Shortest fragment worth checking. Below this a match proves nothing. */
const MIN_FRAGMENT_CHARS = 4;

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Strip quote marks and trailing punctuation the model wrapped around it. */
function stripWrapping(text: string): string {
  return text
    .replace(/^["'\s]+/, '')
    .replace(/["'\s.,;:!]+$/, '')
    .trim();
}

/**
 * True when `quote` appears in `source`, word for word.
 *
 * An empty or too-short quote is false: no evidence is not verified
 * evidence.
 */
export function quoteAppearsIn(
  quote: string | null | undefined,
  source: string | null | undefined
): boolean {
  if (!(quote && source)) {
    return false;
  }
  const haystack = normalise(source);
  const fragments = normalise(quote)
    .split(/\.{3,}|…/)
    .map(stripWrapping)
    .filter((f) => f.length > 0);

  if (fragments.length === 0) {
    return false;
  }
  if (fragments.every((f) => f.length < MIN_FRAGMENT_CHARS)) {
    return false;
  }

  // Each fragment must appear after the one before it.
  let from = 0;
  for (const fragment of fragments) {
    const at = haystack.indexOf(fragment, from);
    if (at === -1) {
      return false;
    }
    from = at + fragment.length;
  }
  return true;
}
