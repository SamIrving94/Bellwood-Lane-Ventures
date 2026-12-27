/**
 * Rows that come and go by themselves, because the other one of us did
 * something or a seller wrote. One that has gone stays where it was for as
 * long as it takes to fold away. A new one starts closed, and opens. Without
 * this the whole list jumps while you are reading it.
 *
 * Pure, and tested (__tests__/gentle-rows.test.ts).
 */

export type Gentle<Row> = {
  row: Row;
  /** On its way out. It is on the list no more. */
  gone: boolean;
  /** It was not here a moment ago. */
  isNew: boolean;
};

type HasId = { id: string };

export const settled = <Row extends HasId>(rows: Row[]): Gentle<Row>[] =>
  rows.map((row) => ({ row, gone: false, isNew: false }));

/** Puts everything that has left back under whatever stood above it. */
function keepPlaces<Item>(
  before: Item[],
  now: Item[],
  idOf: (item: Item) => string,
  leaving: (item: Item) => Item
): Item[] {
  const here = new Set(now.map(idOf));
  const merged = [...now];
  let next = 0;
  for (const item of before) {
    const id = idOf(item);
    if (here.has(id)) {
      next = merged.findIndex((m) => idOf(m) === id) + 1;
    } else {
      merged.splice(next, 0, leaving(item));
      next += 1;
    }
  }
  return merged;
}

/** The new list, with those that left still in the place they had. */
export function mergeRows<Row extends HasId>(
  before: Gentle<Row>[],
  now: Row[]
): Gentle<Row>[] {
  const were = new Set(before.filter((b) => !b.gone).map((b) => b.row.id));
  return keepPlaces(
    before,
    now.map((row) => ({ row, gone: false, isNew: !were.has(row.id) })),
    (r) => r.row.id,
    (r) => ({ row: r.row, gone: true, isNew: false })
  );
}

export type GentleGroup<Row> = {
  key: string;
  label: string;
  rows: Gentle<Row>[];
};

type Group<Row> = { key: string; label: string; rows: Row[] };

export const settledGroups = <Row extends HasId>(
  groups: Group<Row>[]
): GentleGroup<Row>[] => groups.map((g) => ({ ...g, rows: settled(g.rows) }));

/** The same for a list in groups, each in its place. A group can go too. */
export function mergeGroups<Row extends HasId>(
  before: GentleGroup<Row>[],
  now: Group<Row>[]
): GentleGroup<Row>[] {
  const old = new Map(before.map((g) => [g.key, g.rows]));
  return keepPlaces(
    before,
    now.map((g) => ({ ...g, rows: mergeRows(old.get(g.key) ?? [], g.rows) })),
    (g) => g.key,
    (g) => ({ ...g, rows: mergeRows(g.rows, []) })
  );
}

/** Once they have folded away. */
export const withoutGone = <Row>(
  groups: GentleGroup<Row>[]
): GentleGroup<Row>[] =>
  groups
    .map((g) => ({
      ...g,
      rows: g.rows
        .filter((r) => !r.gone)
        .map((r) => (r.isNew ? { ...r, isNew: false } : r)),
    }))
    .filter((g) => g.rows.length > 0);

export const isMoving = <Row>(groups: GentleGroup<Row>[]): boolean =>
  groups.some((g) => g.rows.some((r) => r.gone || r.isNew));
