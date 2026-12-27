/**
 * A tiny in-memory stand-in for the Prisma calls conversation.ts makes.
 * Only what those functions use; enough to test the flow, not Prisma.
 */
type Row = Record<string, any>;

let n = 0;
const id = () => `id${++n}`;

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('in' in v) return (v.in as unknown[]).includes(row[k]);
      if ('notIn' in v) return !(v.notIn as unknown[]).includes(row[k]);
      if ('not' in v) return row[k] !== v.not;
      if ('gte' in v || 'lte' in v) {
        return (
          (!('gte' in v) || row[k] >= v.gte) &&
          (!('lte' in v) || row[k] <= v.lte)
        );
      }
      return true;
    }
    return row[k] === v;
  });
}

function table(rows: Row[], unique: string[] = []) {
  const all = {
    rows,
    findUnique: async ({ where }: { where: Row }) =>
      rows.find((r) => matches(r, where)) ?? null,
    findMany: async ({ where }: { where?: Row } = {}) =>
      rows.filter((r) => matches(r, where)),
    findFirst: async ({ where }: { where?: Row } = {}) =>
      rows.find((r) => matches(r, where)) ?? null,
    create: async ({ data }: { data: Row }) => {
      for (const u of unique) {
        if (data[u] != null && rows.some((r) => r[u] === data[u])) {
          throw Object.assign(new Error('Unique constraint failed'), {
            code: 'P2002',
          });
        }
      }
      const row = {
        id: id(),
        createdAt: new Date(),
        assistantTurns: 0,
        ...data,
      };
      rows.push(row);
      return row;
    },
    update: async ({ where, data }: { where: Row; data: Row }) => {
      const row = rows.find((r) => matches(r, where));
      if (!row) throw new Error('not found');
      for (const [k, v] of Object.entries(data)) {
        row[k] =
          v && typeof v === 'object' && 'increment' in v
            ? (row[k] ?? 0) + v.increment
            : v;
      }
      return row;
    },
    updateMany: async ({ where, data }: { where: Row; data: Row }) => {
      const hit = rows.filter((r) => matches(r, where));
      for (const r of hit) Object.assign(r, data);
      return { count: hit.length };
    },
  };
  return {
    ...all,
    upsert: async (q: { where: Row; create: Row; update: Row }) =>
      (await all.findUnique(q))
        ? all.update({ where: q.where, data: q.update })
        : all.create({ data: q.create }),
  };
}

export function fakeDb(
  seed: { deals?: Row[]; settings?: Row[]; quotes?: Row[] } = {}
) {
  return {
    smsThread: table([], ['phone']),
    smsMessage: table([], ['providerId']),
    deal: table(seed.deals ?? []),
    dealActivity: table([]),
    setting: table(
      // Not away, so the everyday texts are tested whatever today's date is.
      seed.settings ?? [{ key: 'sms.settings', value: { holidayOn: false } }]
    ),
    quoteRequest: table(seed.quotes ?? []),
  };
}
