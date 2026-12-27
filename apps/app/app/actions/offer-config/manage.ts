'use server';

import { Say } from '@/lib/say';
import { shortDay } from '@/lib/uk-time';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { mergeOfferConfig } from '@repo/valuation';
import { revalidatePath } from 'next/cache';

/**
 * Append-and-activate a new offer-policy config version (evalType =
 * "avm_confidence"). Mirrors the lead-scoring config flow: append-only, every
 * save creates a NEW version (max + 1) and activates it. The deal-offer action
 * + appraise cron read the highest active version, so the newest activated
 * version always wins, and rollback is just re-saving an older config forward.
 *
 * The incoming partial passes through `mergeOfferConfig`, so it is validated
 * and normalised against the defaults before storage — a malformed field
 * silently degrades to the default rather than persisting garbage.
 */
export async function saveAndActivateOfferConfig(
  partial: unknown,
  description: string
) {
  const { userId } = await requireFounder();

  const config = mergeOfferConfig(partial);
  if (config.floorFraction >= config.ceilingFraction) {
    throw new Say('The lowest offer has to be under the highest one.');
  }

  const latest = await database.evalConfig.findFirst({
    where: { evalType: 'avm_confidence' },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const nextVersion = (latest?.version ?? 0) + 1;

  const created = await database.evalConfig.create({
    data: {
      evalType: 'avm_confidence',
      version: nextVersion,
      config: config as object,
      description: description.trim().slice(0, 200) || 'No note',
      activatedAt: new Date(),
      activatedBy: userId,
    },
    select: { version: true },
  });

  revalidatePath('/deals/offer-config');

  return { version: created.version };
}

/**
 * Restore a historical version by cloning its config into a fresh, activated
 * version. Keeps the append-only model intact (no in-place reactivation).
 */
export async function restoreOfferVersion(sourceVersion: number) {
  const { userId } = await requireFounder();

  const source = await database.evalConfig.findFirst({
    where: { evalType: 'avm_confidence', version: sourceVersion },
    select: { config: true, createdAt: true },
  });
  if (!source) throw new Say('Those numbers have gone. Open the page again.');

  const latest = await database.evalConfig.findFirst({
    where: { evalType: 'avm_confidence' },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const nextVersion = (latest?.version ?? 0) + 1;

  const created = await database.evalConfig.create({
    data: {
      evalType: 'avm_confidence',
      version: nextVersion,
      config: mergeOfferConfig(source.config) as object,
      description: `Back to the numbers from ${shortDay(source.createdAt)}`,
      activatedAt: new Date(),
      activatedBy: userId,
    },
    select: { version: true },
  });

  revalidatePath('/deals/offer-config');

  return { version: created.version };
}
