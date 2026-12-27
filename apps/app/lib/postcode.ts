const SPACES = /\s+/g;
/** A whole postcode, or only its first half: "CT1 2AB", "CT1". */
const POSTCODE = /^([A-Z]{1,2}\d[A-Z\d]?)(?: ?(\d[A-Z]{2}))?$/;

/** "ct12ab" as it is written on a letter: "CT1 2AB". Null when it is not one. */
export function tidyPostcode(text: string): string | null {
  const [, out, inward] =
    POSTCODE.exec(text.toUpperCase().replace(SPACES, ' ').trim()) ??
    POSTCODE.exec(text.toUpperCase().replace(SPACES, '')) ??
    [];
  return out ? [out, inward].filter(Boolean).join(' ') : null;
}
