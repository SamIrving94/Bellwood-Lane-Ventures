import { database } from '@repo/database';
import { normaliseUkAddress } from '@repo/scouting';
import { bag, text } from './scout-words';

/**
 * What else we have come across that is tied to this home: the company behind
 * it, who lent on it, and other homes the same company has loans over. Read
 * from the links the scout keeps between its sources (Aug 2026). It never
 * changes a score.
 */

export type Linked = { how: string; name: string; from: string | null };

/** Said of the thing at the other end, looking out from this home. */
const OUT: Record<string, string> = {
  charge_over: 'Also has a loan over',
  insolvency: 'In trouble, with a loan over',
  lender_of: 'Lends to',
  appointed_over: 'Receiver for',
};
const IN: Record<string, string> = {
  charge_over: 'Has a loan over this home',
  insolvency: 'In trouble, with a loan over this home',
  lender_of: 'The lender',
  appointed_over: 'The receiver',
};

const plain = (kind: string) => kind.replace(/_/g, ' ');

/** Which company it is, when the scout found one: never matched by name. */
const companyOf = (rawPayload: unknown): string | null => {
  const raw = bag(rawPayload);
  const signal =
    raw.receivershipSignal ?? raw.chargeSignal ?? raw.insolvencySignal;
  return text(bag(signal).companyNumber);
};

const EDGES = 25;

export async function readLinked(home: {
  address: string;
  postcode: string;
  rawPayload: unknown;
}): Promise<Linked[]> {
  const here = normaliseUkAddress(`${home.address} ${home.postcode}`).key;
  const company = companyOf(home.rawPayload);
  const edges = { orderBy: { observedAt: 'desc' }, take: EDGES } as const;
  const entities = await database.graphEntity
    .findMany({
      where: {
        OR: [
          { kind: 'property', canonicalKey: here },
          ...(company ? [{ kind: 'company', canonicalKey: company }] : []),
        ],
      },
      include: {
        edgesFrom: { ...edges, include: { to: true } },
        edgesTo: { ...edges, include: { from: true } },
      },
    })
    // An extra. The page is just as good without it.
    .catch(() => []);

  const found = new Map<string, Linked>();
  const add = (key: string, linked: Linked) => {
    if (!found.has(key)) {
      found.set(key, linked);
    }
  };
  for (const entity of entities) {
    for (const { kind, to, sourceTrail } of entity.edgesFrom) {
      // The link to this very home is the page we are on.
      if (!(to.kind === 'property' && to.canonicalKey === here)) {
        add(`${kind}:${to.id}`, {
          how: OUT[kind] ?? plain(kind),
          name: to.name,
          from: sourceTrail,
        });
      }
    }
    for (const { kind, from, sourceTrail } of entity.edgesTo) {
      add(`in:${kind}:${from.id}`, {
        how: IN[kind] ?? plain(kind),
        name: from.name,
        from: sourceTrail,
      });
    }
  }
  return [...found.values()];
}
