import 'server-only';

import { database } from '@repo/database';
import { DEFAULT_DECISION_STACK, STRATEGY_SETTING_KEY } from './default-doc';

export type LivePlan = {
  markdown: string;
  /** The sign-in id of who changed it last. */
  by: string | null;
  /** Null while it is still the one we shipped. */
  at: Date | null;
};

export async function loadPlan(): Promise<LivePlan> {
  const row = await database.setting.findUnique({
    where: { key: STRATEGY_SETTING_KEY },
  });
  const markdown = (row?.value as { markdown?: unknown } | null | undefined)
    ?.markdown;
  return typeof markdown === 'string'
    ? { markdown, by: row?.updatedBy ?? null, at: row?.updatedAt ?? null }
    : { markdown: DEFAULT_DECISION_STACK, by: null, at: null };
}
