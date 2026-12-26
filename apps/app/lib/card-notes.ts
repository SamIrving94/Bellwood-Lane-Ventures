/**
 * A card's notes start with lines the app wrote ("Enquiry via public_web.")
 * and end with a copy of what the seller put on the form. Both are shown in
 * plain words somewhere else, so a person reads, and changes, only the rest.
 * Pure, and tested (__tests__/card-notes.test.ts).
 */

const BY_THE_APP =
  /^(Enquiry via \S+\.|Sent by .+ The seller's own details are not known yet\.)$/;

const GAP = /\n{2,}/;

const joined = (parts: string[]) =>
  parts
    .map((p) => p.trim())
    .filter(Boolean)
    .join('\n\n');

export type CardNotes = {
  /** What one of us wrote, and warnings worth reading. */
  ours: string;
  /** Kept as it is, before and after it. */
  before: string;
  after: string;
};

export function splitNotes(
  notes: string | null,
  /** What came with each enquiry on this card, word for word. */
  forms: (string | null)[]
): CardNotes {
  let rest = notes?.trim() ?? '';
  const after: string[] = [];
  for (const form of forms) {
    const words = form?.trim();
    const at = words ? rest.lastIndexOf(words) : -1;
    if (words && at >= 0) {
      after.push(words);
      rest = joined([rest.slice(0, at), rest.slice(at + words.length)]);
    }
  }
  const lines = rest.split(GAP);
  return {
    before: joined(lines.filter((l) => BY_THE_APP.test(l.trim()))),
    ours: joined(lines.filter((l) => !BY_THE_APP.test(l.trim()))),
    after: joined(after),
  };
}

/** The whole note again, with a person's own part changed. */
export const joinNotes = (notes: CardNotes, ours: string): string | null =>
  joined([notes.before, ours, notes.after]) || null;
