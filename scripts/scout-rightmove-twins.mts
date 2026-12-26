/**
 * Street-only leads that are NOT Rightmove listings: does the same home sit
 * in our stored leads as a Rightmove listing too?
 *
 *   npx tsx --conditions=react-server scripts/run-with-prod-env.mts scripts/scout-rightmove-twins.mts
 *   npx tsx --conditions=react-server scripts/scout-rightmove-twins.mts --self-test
 *
 * READ-ONLY. It runs one SELECT and prints counts. It writes nothing, buys
 * nothing, and prints no addresses.
 *
 * Why (4 Dec 2026 reading): 142 of 262 leads have no known house, and 78 of
 * those are Zoopla (or other) listings. PropertyData's /listing-address only
 * takes a Rightmove URL, so nothing can be asked about them. Most homes are
 * listed on both portals. If a Zoopla lead has a Rightmove twin, the twin's
 * lookup gives the house. This counts how often that could work BEFORE any
 * code is built on it.
 *
 * A twin must match on everything we hold, strictly, because a wrong twin
 * would attach the wrong home (the same failure as Flat 5 at No. 22 vs
 * No. 38): same full postcode, same street, same bedrooms, same property
 * type, asking price within 1%. More than one candidate counts as
 * ambiguous, never as a match.
 *
 * Limit: only listings the scout KEPT are stored, so this is a floor. A twin
 * the scout saw but did not keep is invisible here.
 */

import * as PlanNs from '../apps/api/app/cron/_lib/uprn-plan.ts';
import * as UprnNs from '../packages/property-data/src/uprn.ts';

// Workspace TS source arrives CJS-wrapped under tsx. Same unwrap as
// scripts/scout-numbers.mts.
function unwrap<T>(ns: T): T {
  return ((ns as { default?: T }).default ?? ns) as T;
}
const { addressKey } = unwrap(UprnNs);
const { rightmoveListingUrl } = unwrap(PlanNs);

export type TwinLead = {
  id: string;
  address: string;
  postcode: string;
  rawPayload: unknown;
};

type Facts = {
  id: string;
  portalId: string | null;
  rightmove: boolean;
  houseKnown: boolean;
  /** House known on the Rightmove side, or one paid lookup would tell. */
  street: string | null;
  postcode: string;
  bedrooms: number | null;
  type: string | null;
  price: number | null;
  lookupTried: boolean;
};

function facts(l: TwinLead): Facts {
  const pd = (
    (l.rawPayload ?? {}) as { propertyData?: Record<string, unknown> }
  ).propertyData;
  const lookup = pd?.listingLookup as { resolved?: boolean } | undefined;
  const precise =
    typeof pd?.preciseAddress === 'string' ? pd.preciseAddress : '';
  const houseKnown =
    !!addressKey(l.address).designator ||
    (!!precise && !!addressKey(precise).designator) ||
    !!lookup?.resolved;
  // Street-only addresses ("Acacia Road, London") have no designator, so
  // addressKey gives no street. Read the first segment the same way.
  const k = addressKey(l.address);
  const street =
    k.street ?? addressKey(`1 ${l.address.split(',')[0] ?? ''}`).street;
  return {
    id: l.id,
    portalId: typeof pd?.id === 'string' ? pd.id : null,
    rightmove: !!rightmoveListingUrl(pd?.id),
    houseKnown,
    street,
    postcode: l.postcode.toUpperCase().replace(/\s+/g, ' ').trim(),
    bedrooms: typeof pd?.bedrooms === 'number' ? pd.bedrooms : null,
    type: typeof pd?.propertyType === 'string' ? pd.propertyType : null,
    price: typeof pd?.pricePence === 'number' ? pd.pricePence : null,
    lookupTried: !!lookup,
  };
}

function isTwin(a: Facts, b: Facts): boolean {
  if (!(a.street && b.street && a.street === b.street)) return false;
  if (a.postcode !== b.postcode || !/\d[A-Z]{2}$/.test(a.postcode))
    return false;
  if (a.bedrooms === null || a.bedrooms !== b.bedrooms) return false;
  if (!a.type || a.type !== b.type) return false;
  if (!(a.price && b.price)) return false;
  return Math.abs(a.price - b.price) / Math.max(a.price, b.price) <= 0.01;
}

export type TwinCounts = {
  stored: number;
  portals: Record<string, number>;
  target: number;
  missingFacts: number;
  oneTwin: number;
  twinHouseKnown: number;
  twinLookupUntried: number;
  twinLookupFailed: number;
  ambiguous: number;
  noTwin: number;
};

export function countTwins(leads: TwinLead[]): TwinCounts {
  const all = leads.map(facts);
  const portals: Record<string, number> = {};
  for (const f of all) {
    const p = f.portalId?.[0] ?? 'none';
    const name =
      p === 'R'
        ? 'Rightmove'
        : p === 'Z'
          ? 'Zoopla'
          : p === 'none'
            ? 'no listing id'
            : `other (${p})`;
    portals[name] = (portals[name] ?? 0) + 1;
  }
  const rightmove = all.filter((f) => f.rightmove);
  const targets = all.filter((f) => !f.rightmove && !f.houseKnown);
  const c: TwinCounts = {
    stored: all.length,
    portals,
    target: targets.length,
    missingFacts: 0,
    oneTwin: 0,
    twinHouseKnown: 0,
    twinLookupUntried: 0,
    twinLookupFailed: 0,
    ambiguous: 0,
    noTwin: 0,
  };
  for (const t of targets) {
    if (!(t.street && t.bedrooms !== null && t.type && t.price)) {
      c.missingFacts++;
      continue;
    }
    const twins = rightmove.filter((r) => isTwin(t, r));
    if (twins.length === 0) c.noTwin++;
    else if (twins.length > 1) c.ambiguous++;
    else {
      c.oneTwin++;
      const tw = twins[0] as Facts;
      if (tw.houseKnown) c.twinHouseKnown++;
      else if (tw.lookupTried) c.twinLookupFailed++;
      else c.twinLookupUntried++;
    }
  }
  return c;
}

function print(c: TwinCounts): void {
  const pct = (n: number, of: number) =>
    of === 0 ? 'none' : `${n} of ${of} (${Math.round((n / of) * 100)}%)`;
  console.log(`Rightmove twins. ${c.stored} leads stored.`);
  console.log(
    `  Listing portal: ${Object.entries(c.portals)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ')}`
  );
  console.log(`  Not Rightmove, house unknown: ${c.target}`);
  console.log(
    `    missing price/beds/type/street, can't test: ${c.missingFacts}`
  );
  console.log(`    no Rightmove twin stored:                   ${c.noTwin}`);
  console.log(`    more than one candidate (not a match):      ${c.ambiguous}`);
  console.log(
    `    exactly one Rightmove twin:                 ${pct(c.oneTwin, c.target)}`
  );
  console.log(
    `      twin's house already known (free):        ${c.twinHouseKnown}`
  );
  console.log(
    `      twin not looked up yet (10 credits each): ${c.twinLookupUntried}`
  );
  console.log(
    `      twin looked up, no answer:                ${c.twinLookupFailed}`
  );
  console.log(
    '  A floor: only listings the scout kept are stored. Counts only; nothing written.'
  );
}

function selfTest(): void {
  const lead = (
    id: string,
    portal: string,
    address: string,
    extra: Record<string, unknown> = {}
  ): TwinLead => ({
    id,
    address,
    postcode: 'S11 8AA',
    rawPayload: {
      propertyData: {
        id: portal,
        bedrooms: 3,
        propertyType: 'Terraced house',
        pricePence: 25_000_000,
        ...extra,
      },
    },
  });
  const c = countTwins([
    // Zoopla, twin on Rightmove whose lookup found the house.
    lead('z1', 'Z1', 'Ecclesall Road, Sheffield'),
    lead('r1', 'R1', 'Ecclesall Road, Sheffield', {
      listingLookup: { resolved: true },
    }),
    // Zoopla, price 5% off: not a twin.
    lead('z2', 'Z2', 'Hunters Road, Sheffield', { pricePence: 26_250_000 }),
    lead('r2', 'R2', 'Hunters Road, Sheffield'),
    // Zoopla with two candidates: ambiguous.
    lead('z3', 'Z3', 'Sharrow Vale Road, Sheffield', { bedrooms: 2 }),
    lead('r3', 'R3', 'Sharrow Vale Road, Sheffield', { bedrooms: 2 }),
    lead('r4', 'R4', 'Sharrow Vale Road, Sheffield', { bedrooms: 2 }),
    // Zoopla with a house number already: not a target.
    lead('z4', 'Z4', '12 Acacia Road, Sheffield'),
  ]);
  const want = {
    target: 3,
    oneTwin: 1,
    twinHouseKnown: 1,
    ambiguous: 1,
    noTwin: 1,
  };
  for (const [k, v] of Object.entries(want)) {
    if (c[k as keyof TwinCounts] !== v) {
      throw new Error(
        `self-test: ${k} = ${c[k as keyof TwinCounts]}, want ${v}`
      );
    }
  }
  print(c);
  console.log('self-test passed');
}

async function main(): Promise<void> {
  if (process.argv.includes('--self-test')) return selfTest();
  const { PrismaClient } = await import(
    '../packages/database/generated/client/index.js'
  );
  const db = new PrismaClient();
  try {
    const leads: TwinLead[] = await db.scoutLead.findMany({
      select: { id: true, address: true, postcode: true, rawPayload: true },
    });
    print(countTwins(leads));
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
