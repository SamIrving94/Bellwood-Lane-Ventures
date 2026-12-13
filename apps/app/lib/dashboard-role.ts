import 'server-only';

import { currentUser, isFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { cache } from 'react';
import {
  MARKETING_ACCESS_KEY,
  type MarketingViewer,
  isMarketingViewer,
  parseMarketingViewers,
} from './marketing-access';

/**
 * Who is this signed-in person to the dashboard?
 *
 * - `founder`: everything (packages/auth/require-founder.ts decides).
 * - `marketer`: the Marketing report only (./marketing-access.ts).
 * - `null`: signed in, allowed nothing.
 *
 * RULES THAT KEEP THE SECOND DOOR NARROW
 * 1. A marketer never passes `requireFounder` / `isFounder`. Every server
 *    action and API route gates on those, so none of them opens for a
 *    marketer. Do not "fix" a marketer's missing button by loosening one.
 * 2. Marketer pages live in the `(marketing-view)` route group, and each
 *    page and route there calls `getDashboardRole()` ITSELF. A layout
 *    is not re-run on every navigation, so a check that lives only in a
 *    layout is not a check.
 * 3. Everything under `(authenticated)` stays founder-only. Its layout sends
 *    a marketer to their report.
 * 4. Any failure reading the list means no access, never open access.
 */

export type DashboardRole = 'founder' | 'marketer';

/** The stored list. Empty on any failure: a broken read lets nobody in. */
export const loadMarketingViewers = async (): Promise<MarketingViewer[]> => {
  try {
    const row = await database.setting.findUnique({
      where: { key: MARKETING_ACCESS_KEY },
      select: { value: true },
    });
    return parseMarketingViewers(row?.value);
  } catch (err) {
    console.error('[dashboard-role] could not read marketing access', err);
    return [];
  }
};

/** Cached per request: the layout and the page both ask. */
export const getDashboardRole = cache(
  async (): Promise<DashboardRole | null> => {
    if (await isFounder()) {
      return 'founder';
    }

    const user = await currentUser();
    if (!user) {
      return null;
    }

    // Only addresses Clerk has verified. Even with invite-only sign-up, an
    // unverified address on an account proves nothing about who owns the
    // inbox.
    const verified = user.emailAddresses
      .filter((address) => address.verification?.status === 'verified')
      .map((address) => address.emailAddress);
    if (verified.length === 0) {
      return null;
    }

    const viewers = await loadMarketingViewers();
    return isMarketingViewer(verified, viewers) ? 'marketer' : null;
  }
);
