'use server';

import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { publishGuide } from './publish';

/**
 * Change a guide's words before it goes out. Founder-only, and only while it
 * is off the website: a published guide is taken down before its words
 * change, so the live page never shifts under a reader.
 *
 * The check is not run again. It describes the draft as it was written, and
 * the founder's edit is the answer to it.
 */

const words = (what: string, least: number, most: number) =>
  z
    .string()
    .trim()
    .min(least, `${what} is too short.`)
    .max(most, `${what} is too long. ${most} letters is the most it can be.`);

const GuideText = z.object({
  title: words('The title in Google', 5, 120),
  h1: words('The headline', 5, 160),
  metaDescription: words('The two lines under the title in Google', 20, 320),
  hook: words('The first lines', 0, 1200),
  bodyMarkdown: words('The guide', 200, 40_000),
  ctaLine: words('The last line', 5, 300),
});

export type GuideTextInput = z.infer<typeof GuideText>;

type Result = { ok: true } | { ok: false; error: string };

export async function saveGuideText(
  guidePostId: string,
  input: GuideTextInput
): Promise<Result> {
  await requireFounder();

  const parsed = GuideText.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Something in it is not right.',
    };
  }

  const current = await database.guidePost.findUnique({
    where: { id: guidePostId },
    select: { status: true },
  });
  if (!current) {
    return { ok: false, error: 'That guide is not here any more.' };
  }
  if (current.status !== 'draft' && current.status !== 'approved') {
    return {
      ok: false,
      error: 'This guide has moved on since you opened it. Reload the page.',
    };
  }

  const d = parsed.data;
  await database.guidePost.update({
    where: { id: guidePostId },
    data: { ...d, hook: d.hook === '' ? null : d.hook },
  });

  revalidatePath('/marketing/guides');
  revalidatePath('/marketing/guides/[id]', 'page');
  return { ok: true };
}

/** Save, then publish — one click from the editor. */
export async function saveAndPublishGuide(
  guidePostId: string,
  input: GuideTextInput
): Promise<Result> {
  const saved = await saveGuideText(guidePostId, input);
  if (!saved.ok) return saved;
  await publishGuide(guidePostId);
  return { ok: true };
}
