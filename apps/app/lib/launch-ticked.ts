import 'server-only';

import { database } from '@repo/database';
import { LAUNCH_CHECKLIST_SETTING_KEY } from './launch-checklist';

/** What is ticked, by job: when, and the sign-in id of who did it. */
export type Ticked = Record<string, { doneAt: string; by: string }>;

const isTick = (v: unknown): v is { doneAt: string; by?: unknown } =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as { doneAt?: unknown }).doneAt === 'string';

export async function loadTicked(): Promise<Ticked> {
  const row = await database.setting.findUnique({
    where: { key: LAUNCH_CHECKLIST_SETTING_KEY },
  });
  const ticked: Ticked = {};
  if (row?.value && typeof row.value === 'object') {
    for (const [id, tick] of Object.entries(row.value)) {
      if (isTick(tick)) {
        ticked[id] = { doneAt: tick.doneAt, by: String(tick.by ?? '') };
      }
    }
  }
  return ticked;
}
