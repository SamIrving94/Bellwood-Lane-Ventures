/**
 * Which seller on Home is open. One at a time: the first to start with, then
 * the next one down by itself each time one is dealt with, so nobody has to
 * go looking for what is next.
 */

/** Undefined: nobody has tapped yet. Null: they closed the open one. */
export type Picked = string | null | undefined;

export function openRow(
  picked: Picked,
  /** The rows, top to bottom, when `picked` was last on the list. */
  before: string[],
  now: string[]
): string | null {
  if (picked === null) {
    return null;
  }
  if (picked !== undefined && !now.includes(picked)) {
    const after = before.slice(before.indexOf(picked) + 1);
    const next = after.find((id) => now.includes(id));
    if (next) {
      return next;
    }
  }
  return picked !== undefined && now.includes(picked)
    ? picked
    : (now[0] ?? null);
}
