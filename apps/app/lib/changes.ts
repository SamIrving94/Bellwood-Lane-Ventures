import { database } from '@repo/database';
import { firstName } from '@repo/database/person-name';
import { DUE_SOON } from './needs-you';
import { lastByOther, sayWhoElse } from './seller-outcome';
import { loadStaffNames } from './staff-names';

/**
 * Two people, one list. Until 26 Dec 2026 a page two people share showed what
 * was true when it was opened: Sam rang Fiona, and she sat on Ant's list until
 * he touched something, so she could be rung twice.
 */

/**
 * One short mark for everything a shared page shows: the cards, what is due,
 * every message, the jobs to do and the homes. A page is drawn with the mark
 * of that moment, and asks for the new one while it is being used. A different
 * mark means something has changed, and only then is the page read again.
 *
 * One question to the database, answered from counts and dates, because it is
 * asked every half a minute. Null when it cannot be read: nobody is told
 * anything then, and the next one along may do better.
 */
export async function changeStamp(): Promise<string | null> {
  try {
    const [row] = await database.$queryRaw<{ stamp: string }[]>`
      select md5(concat_ws('|',
        (select concat_ws(',', count(*), max("updatedAt")) from "Deal"),
        (select concat_ws(',', max("updatedAt"), count(*) filter (
          where "nextStepAt" <= (now() at time zone 'utc')
            + make_interval(secs => ${DUE_SOON / 1000}::double precision)
        )) from "DealPlan"),
        (select concat_ws(',', count(*), max("createdAt"),
          count(*) filter (where "action" = 'undone')) from "DealActivity"),
        (select concat_ws(',', count(*), max("updatedAt")) from "SmsThread"),
        (select string_agg("status" || n, ',' order by "status") from (
          select "status", count(*) n from "SmsMessage" group by "status"
        ) texts),
        (select concat_ws(',', count(*), max("readAt"), max("deliveryAt"))
          from "EmailMessage"),
        (select concat_ws(',', count(*), count("dealId"), count("removedAt"),
          max("digestedAt")) from "DealEmail"),
        (select concat_ws(',', count(*), max("updatedAt"))
          from "FounderAction"),
        (select concat_ws(',', count(*), max("updatedAt"))
          from "QuoteRequest"),
        (select string_agg("status" || n, ',' order by "status") from (
          select "status", count(*) n from "ScoutLead" group by "status"
        ) homes)
      )) as stamp
    `;
    return row?.stamp ?? null;
  } catch (err) {
    console.warn('[changes] could not look for changes', err);
    return null;
  }
}

/** "Sam spoke to Fiona 2 min ago.", for whoever has Fiona in front of them. */
export type SomebodyElse = { id: string; words: string };

export async function somebodyElse(input: {
  dealId: string;
  userId: string;
  since: Date;
}): Promise<SomebodyElse | null> {
  const row = await lastByOther(database, input);
  if (!row) {
    return null;
  }
  const [deal, names] = await Promise.all([
    database.deal.findUnique({
      where: { id: input.dealId },
      select: { sellerName: true },
    }),
    loadStaffNames([row.userId]),
  ]);
  const words = sayWhoElse(
    row,
    names.get(row.userId ?? '') ?? null,
    new Date(),
    firstName(deal?.sellerName ?? null) ?? undefined
  );
  return words ? { id: row.id, words } : null;
}
