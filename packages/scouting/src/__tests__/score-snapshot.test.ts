import { describe, expect, it, vi } from 'vitest';
import {
  type SnapshotLead,
  buildScoutScoreSnapshot,
  leadKey,
  saveScoutScoreSnapshots,
} from '../score-snapshot';

function lead(overrides: Partial<SnapshotLead> = {}): SnapshotLead {
  return {
    runDate: new Date('2026-12-03T09:00:00Z'),
    source: 'propertydata_reduced',
    address: '1 Test Street, Testford',
    postcode: 'TE1 1ST',
    leadType: 'probate',
    track: 'volume',
    leadScore: 62,
    verdict: 'VIABLE',
    evalConfigVersion: 7,
    rawPayload: {
      scoreBreakdown: {
        acquisition: 30,
        roi: 12,
        total: 62,
        sourcingScore: 71.5,
        achievablePoints: 80,
      },
      scoreFactors: [{ key: 'probate', points: 20 }],
      riskFlags: ['flood'],
      modernisation: { points: 4, reasons: ['epc_e'] },
      motivationRead: {
        level: 'strong',
        signals: ['executor_sale'],
        leadType: 'probate',
        evidence: 'on behalf of the executors of the late Mr Person',
        evidenceVerified: true,
      },
      // None of these may reach a snapshot.
      rationale: 'Executor sale, free text written for the founder.',
      executorName: 'A. Person',
      propertyData: {
        listingType: 'reduced',
        bedrooms: 3,
        pricePence: 25_000_000,
        discountPercent: 8,
        summary: 'Offered on behalf of the executors of the late Mr Person.',
        listingUrl: 'https://example.test/listing/1',
        imageUrl: 'https://example.test/1.jpg',
      },
    },
    ...overrides,
  };
}

describe('buildScoutScoreSnapshot', () => {
  it('freezes the score, the gate input and the versions', () => {
    const row = buildScoutScoreSnapshot(lead(), {
      newLead: true,
      engineVersion: 'abc1234',
    });

    expect(row).toMatchObject({
      address: '1 Test Street, Testford',
      postcode: 'TE1 1ST',
      source: 'propertydata_reduced',
      leadType: 'probate',
      track: 'volume',
      leadScore: 62,
      verdict: 'VIABLE',
      sourcingScore: 71.5,
      achievablePoints: 80,
      newLead: true,
      engineVersion: 'abc1234',
      evalConfigVersion: 7,
    });
    expect(row.inputJson.scoreBreakdown).toMatchObject({ total: 62 });
    expect(row.inputJson.riskFlags).toEqual(['flood']);
    // The model's read is kept; its quote (listing text) is not.
    expect(row.inputJson.motivationRead).toEqual({
      level: 'strong',
      signals: ['executor_sale'],
      leadType: 'probate',
      evidenceVerified: true,
    });
    expect(row.inputJson.listing).toEqual({
      listingType: 'reduced',
      bedrooms: 3,
      pricePence: 25_000_000,
      discountPercent: 8,
    });
  });

  it('never copies names, free text or links', () => {
    const row = buildScoutScoreSnapshot(lead());
    const stored = JSON.stringify(row.inputJson);

    expect(stored).not.toContain('Person');
    expect(stored).not.toContain('executors');
    expect(stored).not.toContain('https://');
    expect(row.inputJson).not.toHaveProperty('rationale');
    expect(row).not.toHaveProperty('contactName');
  });

  it('is a copy: a later re-score of the lead does not change it', () => {
    const scored = lead();
    const row = buildScoutScoreSnapshot(scored);

    // What the appraisal cron does to the lead afterwards.
    (scored.rawPayload?.scoreBreakdown as { total: number }).total = 88;

    expect(row.inputJson.scoreBreakdown).toMatchObject({ total: 62 });
  });

  it('records unknowns as null rather than guessing', () => {
    const row = buildScoutScoreSnapshot(lead({ rawPayload: null }));

    expect(row.sourcingScore).toBeNull();
    expect(row.achievablePoints).toBeNull();
    expect(row.newLead).toBeNull();
    expect(row.inputJson).toEqual({});
  });

  it('stamps the code version: the git sha on Vercel, "dev" elsewhere', () => {
    // Set explicitly both ways. On Vercel the variable is real, so a test
    // that assumed it was absent failed the api build (Dec 2026).
    vi.stubEnv('VERCEL_GIT_COMMIT_SHA', '');
    expect(buildScoutScoreSnapshot(lead()).engineVersion).toBe('dev');

    vi.stubEnv(
      'VERCEL_GIT_COMMIT_SHA',
      '74df0bd5c6d6f25719f84c7c1f9bb156fea19bf5'
    );
    expect(buildScoutScoreSnapshot(lead()).engineVersion).toBe('74df0bd');

    vi.unstubAllEnvs();
  });
});

describe('saveScoutScoreSnapshots', () => {
  it('writes one row per lead and marks which leads are new', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 2 });
    const seen = lead({ address: '2 Test Street, Testford' });

    const written = await saveScoutScoreSnapshots(
      { scoutScoreSnapshot: { createMany } },
      [lead(), seen],
      { existing: new Set([leadKey(seen.address, seen.postcode)]) }
    );

    expect(written).toBe(2);
    const rows = createMany.mock.calls[0][0].data;
    expect(rows.map((r: { newLead: boolean }) => r.newLead)).toEqual([
      true,
      false,
    ]);
  });

  it('writes nothing for an empty run', async () => {
    const createMany = vi.fn();
    expect(
      await saveScoutScoreSnapshots({ scoutScoreSnapshot: { createMany } }, [])
    ).toBe(0);
    expect(createMany).not.toHaveBeenCalled();
  });

  it('never throws: a missing table must not fail the scout run', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const createMany = vi
      .fn()
      .mockRejectedValue(
        new Error('The table `public.ScoutScoreSnapshot` does not exist')
      );

    const written = await saveScoutScoreSnapshots(
      { scoutScoreSnapshot: { createMany } },
      [lead()]
    );

    expect(written).toBe(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
