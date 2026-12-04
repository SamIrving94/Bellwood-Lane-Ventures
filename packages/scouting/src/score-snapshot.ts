/**
 * Scout score snapshot: freeze every lead's score at the moment the scout
 * stored it (score-snapshot.ts).
 *
 * Why. A lead's `leadScore` and `rawPayload.scoreBreakdown` do not stay
 * put: the appraisal cron re-scores it, a manual enrich re-scores it, and
 * a founder rating can overwrite the number. So "what did the scout say
 * when it first saw this lead?" could not be answered after the fact, and
 * without that there is nothing to judge the scorer against later. The AVM
 * has had the same thing since Sep 2026 (`AvmSnapshot`, see
 * @repo/valuation backtest-snapshot.ts). This is the scout's copy.
 *
 * What is frozen. The score, the verdict, the gate input, the scorer
 * config version, the code version, and the INPUTS the score was built
 * from. Inputs are an allow-list of numbers and enums (KEPT_RAW_KEYS,
 * KEPT_LISTING_KEYS). Names, phone numbers, emails, listing text and URLs
 * are never copied here: they stay on the lead, where the existing
 * clean-up paths already reach them.
 *
 * Never edit a snapshot row. Outcomes are joined to it at read time (the
 * lead's status, its rating, whether it became a deal), not written back.
 *
 * Nothing here touches the database directly. `buildScoutScoreSnapshot` is
 * a pure mapping; `saveScoutScoreSnapshots` writes through whatever client
 * the caller hands over, and never throws: a scout run that stored its
 * leads is worth more than a perfect audit trail.
 */

/** Plain JSON, spelled out so the row satisfies Prisma's `InputJsonValue`. */
export type SnapshotJsonValue =
  | string
  | number
  | boolean
  | null
  | SnapshotJsonValue[]
  | { [key: string]: SnapshotJsonValue };
export type SnapshotJsonObject = { [key: string]: SnapshotJsonValue };

/** The lead fields a snapshot is built from. A `ScoutLead` satisfies it. */
export type SnapshotLead = {
  runDate: Date;
  source: string;
  address: string;
  postcode: string;
  leadType: string;
  track: string;
  leadScore: number;
  verdict: string;
  rawPayload: Record<string, unknown> | null;
  evalConfigVersion: number | null;
};

export type ScoutScoreSnapshotRow = {
  runDate: Date;
  address: string;
  postcode: string;
  source: string;
  leadType: string;
  track: string;
  leadScore: number;
  verdict: string;
  /** The gate's input (score renormalised onto achievable points). */
  sourcingScore: number | null;
  achievablePoints: number | null;
  /**
   * True when this run created the lead; false when the lead already
   * existed and this is a re-sighting; null when that could not be checked.
   */
  newLead: boolean | null;
  /** Short git sha of the code that scored it. */
  engineVersion: string;
  evalConfigVersion: number | null;
  inputJson: SnapshotJsonObject;
};

/**
 * rawPayload keys copied into the snapshot. Each is something the scorer
 * produced or read as a number, flag or enum. Free text and contact
 * details are deliberately absent.
 */
const KEPT_RAW_KEYS = [
  'scoreBreakdown',
  'scoreFactors',
  'riskFlags',
  'leadingIndicator',
  'modernisation',
  'propertyEpc',
  'cornerstone',
  'dealbreaker',
] as const;

/** Listing facts copied from rawPayload.propertyData. No text, no URLs. */
const KEPT_LISTING_KEYS = [
  'listingType',
  'propertyType',
  'bedrooms',
  'pricePence',
  'originalPricePence',
  'discountPercent',
  'reductionCount',
  'velocityScore',
  'daysOnMarket',
  'daysSincePriceChange',
] as const;

/** Short git sha of the running code, or 'dev' outside Vercel. */
export function currentScoutEngineVersion(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  return sha ? sha.slice(0, 7) : 'dev';
}

const finite = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/** JSON round-trip: drops undefined and functions, detaches from the lead. */
function toJson(value: unknown): SnapshotJsonValue {
  return JSON.parse(JSON.stringify(value ?? null)) as SnapshotJsonValue;
}

/** Pure mapping from a scored lead to its frozen row. */
export function buildScoutScoreSnapshot(
  lead: SnapshotLead,
  opts: { newLead?: boolean | null; engineVersion?: string } = {}
): ScoutScoreSnapshotRow {
  const raw = lead.rawPayload ?? {};
  const inputJson: SnapshotJsonObject = {};

  for (const key of KEPT_RAW_KEYS) {
    if (raw[key] !== undefined && raw[key] !== null) {
      inputJson[key] = toJson(raw[key]);
    }
  }

  const listing = raw.propertyData as
    | Record<string, unknown>
    | null
    | undefined;
  if (listing && typeof listing === 'object') {
    const kept: SnapshotJsonObject = {};
    for (const key of KEPT_LISTING_KEYS) {
      if (listing[key] !== undefined && listing[key] !== null) {
        kept[key] = toJson(listing[key]);
      }
    }
    if (Object.keys(kept).length > 0) {
      inputJson.listing = kept;
    }
  }

  // The model's motivation read, minus its quote: the quote is listing text.
  const read = raw.motivationRead as Record<string, unknown> | null | undefined;
  if (read && typeof read === 'object') {
    inputJson.motivationRead = toJson({
      level: read.level,
      signals: read.signals,
      leadType: read.leadType,
      evidenceVerified: read.evidenceVerified,
    });
  }

  const breakdown = raw.scoreBreakdown as Record<string, unknown> | undefined;

  return {
    runDate: lead.runDate,
    address: lead.address,
    postcode: lead.postcode,
    source: lead.source,
    leadType: lead.leadType,
    track: lead.track,
    leadScore: lead.leadScore,
    verdict: lead.verdict,
    sourcingScore: finite(breakdown?.sourcingScore),
    achievablePoints: finite(breakdown?.achievablePoints),
    newLead: opts.newLead ?? null,
    engineVersion: opts.engineVersion ?? currentScoutEngineVersion(),
    evalConfigVersion: lead.evalConfigVersion,
    inputJson,
  };
}

/** The slice of a Prisma client this helper needs. Keeps the package DB-free. */
export interface ScoutScoreSnapshotWriter {
  scoutScoreSnapshot: {
    createMany: (args: {
      data: ScoutScoreSnapshotRow[];
    }) => Promise<{ count: number } | unknown>;
  };
}

/**
 * Freeze the scores of one run's leads. Never throws: a write failure
 * (including the table not existing yet on a database that has not been
 * migrated) is logged and swallowed. Returns how many rows were written.
 *
 * `existing` is the set of leads that were already stored BEFORE this run
 * wrote, as `leadKey(address, postcode)`. Pass null when that could not be
 * checked, and every row records `newLead: null` rather than a guess.
 */
export async function saveScoutScoreSnapshots(
  db: ScoutScoreSnapshotWriter,
  leads: SnapshotLead[],
  opts: { existing?: Set<string> | null; engineVersion?: string } = {}
): Promise<number> {
  if (leads.length === 0) {
    return 0;
  }
  try {
    const rows = leads.map((lead) =>
      buildScoutScoreSnapshot(lead, {
        newLead: opts.existing
          ? !opts.existing.has(leadKey(lead.address, lead.postcode))
          : null,
        engineVersion: opts.engineVersion,
      })
    );
    await db.scoutScoreSnapshot.createMany({ data: rows });
    return rows.length;
  } catch (err) {
    console.warn(
      '[scouting/score-snapshot] failed to save snapshots (non-fatal)',
      err instanceof Error ? err.message : err
    );
    return 0;
  }
}

/** One key per stored lead: ScoutLead is unique on (address, postcode). */
export function leadKey(address: string, postcode: string): string {
  return `${address}|${postcode}`;
}
