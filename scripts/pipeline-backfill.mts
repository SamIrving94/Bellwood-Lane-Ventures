/**
 * One pipeline, once: give the enquiries from before 5 Dec 2026 their
 * pipeline cards.
 *
 *   npx tsx scripts/run-with-prod-env.mts scripts/pipeline-backfill.mts
 *   npx tsx scripts/run-with-prod-env.mts scripts/pipeline-backfill.mts --write
 *
 * DRY RUN BY DEFAULT. Without --write it reads and prints; it changes
 * nothing. Run `pnpm migrate:add-only` first (it needs QuoteDealLink).
 *
 * What --write does, all additive (nothing is deleted or overwritten):
 *   1. Open enquiries (draft, processing, quoted, accepted) from the last
 *      --days (default 90) with no card: a card is made, or the one open card
 *      of the same seller and property is reused (packages/database/
 *      pipeline.ts). Backfilled cards start their stage clock NOW, so the
 *      SLA cron does not raise an alert for every old enquiry at once.
 *   2. Enquiries already "converted to deal" before cards existed: linked to
 *      their Deal when exactly one Deal has the same seller (phone or email)
 *      and postcode. Anything else is printed for a person to check. Never
 *      guessed.
 *   3. Declined and expired enquiries are left alone unless you pass
 *      --include-closed, which files those from the last 180 days as Lost.
 *
 * Prints ids and postcodes only, never a name, email or phone.
 *
 * The pipeline-sync cron already covers the last 14 days, so this is only
 * needed once, for the older ones.
 */

import { PrismaClient } from '../packages/database/generated/client/index.js';
import {
  OPEN_QUOTE_STATUSES,
  ensureDealForQuote,
  matchingCards,
  normaliseEmail,
  normalisePhone,
  normalisePostcode,
} from '../packages/database/pipeline.ts';

const write = process.argv.includes('--write');
const includeClosed = process.argv.includes('--include-closed');
const daysArg = process.argv.find((a) => a.startsWith('--days='));
const days = daysArg ? Number(daysArg.split('=')[1]) : 90;

const db = new PrismaClient();

async function main() {
  console.log(
    `[pipeline-backfill] ${write ? 'WRITE' : 'DRY RUN'}: open enquiries from the last ${days} days${includeClosed ? ', plus closed ones from the last 180 days' : ''}`
  );

  // 1 (and 3). Enquiries with no card.
  const statuses = includeClosed
    ? [...OPEN_QUOTE_STATUSES, 'declined' as const, 'expired' as const]
    : OPEN_QUOTE_STATUSES;
  const openSince = new Date(Date.now() - days * 24 * 3600_000);
  const closedSince = new Date(Date.now() - 180 * 24 * 3600_000);
  const noCard = await db.quoteRequest.findMany({
    where: {
      status: { in: statuses },
      dealLink: { is: null },
      OR: [
        { status: { in: OPEN_QUOTE_STATUSES }, createdAt: { gte: openSince } },
        ...(includeClosed
          ? [
              {
                status: { in: ['declined' as const, 'expired' as const] },
                createdAt: { gte: closedSince },
              },
            ]
          : []),
      ],
    },
    select: { id: true, status: true, postcode: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  });
  console.log(`\n1. Enquiries with no card: ${noCard.length}`);
  const tally: Record<string, number> = {};
  for (const q of noCard) {
    const line = `   ${q.createdAt.toISOString().slice(0, 10)}  ${q.status.padEnd(10)} ${q.postcode || '(no postcode)'}  ${q.id}`;
    if (!write) {
      console.log(line);
      continue;
    }
    const r = await ensureDealForQuote(db, q.id, { backfill: true });
    tally[r.outcome] = (tally[r.outcome] ?? 0) + 1;
    console.log(`${line}  → ${r.outcome}${r.dealId ? ` ${r.dealId}` : ''}`);
  }
  if (write) console.log('   done:', tally);

  // 2. Converted before cards existed.
  const converted = await db.quoteRequest.findMany({
    where: { status: 'converted_to_deal', dealLink: { is: null } },
    select: {
      id: true,
      postcode: true,
      contactPhone: true,
      contactEmail: true,
    },
  });
  console.log(`\n2. Converted enquiries with no link: ${converted.length}`);
  const review: string[] = [];
  for (const q of converted) {
    const person = {
      phone: normalisePhone(q.contactPhone),
      email: normaliseEmail(q.contactEmail),
      postcode: normalisePostcode(q.postcode),
    };
    const candidates = await db.deal.findMany({
      where: {
        OR: [
          ...(person.email
            ? [{ sellerEmail: { equals: person.email, mode: 'insensitive' as const } }]
            : []),
          ...(person.phone
            ? [{ sellerPhone: { contains: person.phone.slice(-9) } }]
            : []),
        ],
      },
      select: { id: true, sellerPhone: true, sellerEmail: true, postcode: true },
    });
    // Strict here: the postcode must be known and the same on both.
    const matches = matchingCards(person, candidates).filter(
      (c) => person.postcode && normalisePostcode(c.postcode) === person.postcode
    );
    if (matches.length !== 1) {
      review.push(
        `   ${q.postcode || '(no postcode)'}  ${q.id}  (${matches.length} matching deals)`
      );
      continue;
    }
    console.log(`   ${q.postcode}  ${q.id}  → deal ${matches[0].id}`);
    if (write) {
      await db.quoteDealLink.create({
        data: { quoteRequestId: q.id, dealId: matches[0].id, how: 'backfill' },
      });
    }
  }
  if (review.length > 0) {
    console.log(`\n   Check by hand (not linked): ${review.length}`);
    for (const r of review) console.log(r);
  }

  if (!write) console.log('\nDry run. Nothing changed. Add --write to apply.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
