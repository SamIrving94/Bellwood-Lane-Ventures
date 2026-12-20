import {
  type PipelineNumbersResult,
  computeNumbers,
} from '@/lib/pipeline-numbers';
import { NOT_NOW, cardSourceLabel } from '@/lib/pipeline-stages';
import { leadChannelLabel } from '@repo/analytics/lead-source';
import { database } from '@repo/database';

/**
 * Weekly numbers: this week and the last four, side by side. Everything is
 * read from what the pipeline records, so a call that was never logged is
 * not counted: the numbers are as good as the taps.
 */

const DAY = 24 * 3_600_000;

async function load(since: Date): Promise<{
  week: PipelineNumbersResult;
  month: PipelineNumbersResult;
}> {
  const weekStart = new Date(Date.now() - 7 * DAY);
  const [cards, activities, plans] = await Promise.all([
    database.deal.findMany({
      where: { createdAt: { gte: since } },
      select: { id: true, createdAt: true, source: true, sellerPhone: true },
    }),
    database.dealActivity.findMany({
      where: {
        createdAt: { gte: since },
        action: { in: ['contact', 'status_change', 'auto_stage'] },
      },
      select: { dealId: true, action: true, detail: true, createdAt: true },
    }),
    database.dealPlan
      .findMany({
        where: { lostReason: { not: null }, updatedAt: { gte: since } },
        select: { lostReason: true, updatedAt: true },
      })
      .catch(() => []),
  ]);
  const links = await database.quoteDealLink
    .findMany({
      where: { dealId: { in: cards.map((c) => c.id) } },
      orderBy: { createdAt: 'asc' },
      select: {
        dealId: true,
        quoteRequest: {
          select: { source: true, visitSource: { select: { channel: true } } },
        },
      },
    })
    .catch(() => []);
  const first = new Map<string, (typeof links)[number]>();
  for (const l of links) {
    if (!first.has(l.dealId)) {
      first.set(l.dealId, l);
    }
  }
  const numbersCards = cards.map((c) => {
    const q = first.get(c.id)?.quoteRequest;
    return {
      id: c.id,
      createdAt: c.createdAt,
      isEnquiry: Boolean(q) || c.source === 'intake_form',
      hasPhone: Boolean(c.sellerPhone?.trim()),
      sourceLabel: cardSourceLabel({
        dealSource: c.source,
        formSource: q?.source,
        channelLabel: leadChannelLabel(q?.visitSource?.channel),
      }),
    };
  });
  const run = (from: Date) =>
    computeNumbers({
      since: from,
      cards: numbersCards,
      activities,
      lostReasons: plans
        .filter((p) => p.updatedAt >= from)
        .map((p) => p.lostReason as string),
      notNowReason: NOT_NOW,
    });
  return { week: run(weekStart), month: run(since) };
}

function Stat({
  label,
  week,
  month,
  hint,
}: {
  label: string;
  week: string | number;
  month: string | number;
  hint?: string;
}) {
  return (
    <tr className="border-t">
      <td className="px-4 py-3">
        <span className="font-medium">{label}</span>
        {hint && (
          <span className="block text-muted-foreground text-xs">{hint}</span>
        )}
      </td>
      <td className="px-4 py-3 text-right font-semibold text-lg">{week}</td>
      <td className="px-4 py-3 text-right text-muted-foreground">{month}</td>
    </tr>
  );
}

const hrs = (h: number | null) => (h === null ? '—' : `${h}h`);

export async function PipelineNumbers() {
  const { week, month } = await load(new Date(Date.now() - 28 * DAY));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="overflow-hidden rounded-2xl border bg-card">
        <table className="min-w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-widest">
            <tr>
              <th className="px-4 py-3 text-left" />
              <th className="px-4 py-3 text-right">Last 7 days</th>
              <th className="px-4 py-3 text-right">Last 4 weeks</th>
            </tr>
          </thead>
          <tbody>
            <Stat
              label="New sellers"
              week={week.enquiries}
              month={month.enquiries}
            />
            <Stat
              label="Gave a phone number"
              hint="What we need first"
              week={`${week.withPhone} of ${week.enquiries}`}
              month={`${month.withPhone} of ${month.enquiries}`}
            />
            <Stat
              label="Reached within 24 hours"
              hint="Our promise. Call, WhatsApp or moved on."
              week={`${week.within24h} of ${week.enquiries}`}
              month={`${month.within24h} of ${month.enquiries}`}
            />
            <Stat
              label="Not reached yet"
              week={week.notReached}
              month={month.notReached}
            />
            <Stat
              label="Time to first contact"
              hint="Middle value"
              week={hrs(week.medianHours)}
              month={hrs(month.medianHours)}
            />
            <Stat
              label="Calls logged"
              hint="Spoke to them in brackets"
              week={`${week.calls} (${week.spoke})`}
              month={`${month.calls} (${month.spoke})`}
            />
            <Stat
              label="WhatsApps opened"
              week={week.whatsapps}
              month={month.whatsapps}
            />
            <Stat
              label="Moved to Talking"
              hint="We spoke, or they replied"
              week={week.talking}
              month={month.talking}
            />
            <Stat
              label="Moved to Viewing"
              week={week.viewings}
              month={month.viewings}
            />
            <Stat label="Offers sent" week={week.offers} month={month.offers} />
            <Stat
              label="Completed"
              week={week.completed}
              month={month.completed}
            />
            <Stat
              label="Parked (Not now)"
              week={week.parked}
              month={month.parked}
            />
          </tbody>
        </table>
      </div>

      <div className="space-y-6">
        <div className="rounded-2xl border bg-card p-4">
          <h3 className="font-semibold">Where they came from (4 weeks)</h3>
          {month.bySource.length === 0 ? (
            <p className="mt-2 text-muted-foreground text-sm">
              No new sellers yet.
            </p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {month.bySource.map((s) => (
                <li key={s.label} className="flex justify-between">
                  <span>{s.label}</span>
                  <span className="font-semibold">{s.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <h3 className="font-semibold">Why we lost them (4 weeks)</h3>
          {month.lost.length === 0 ? (
            <p className="mt-2 text-muted-foreground text-sm">None lost.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {month.lost.map((l) => (
                <li key={l.reason} className="flex justify-between">
                  <span>{l.reason}</span>
                  <span className="font-semibold">{l.count}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-muted-foreground text-xs">
            Counts the reason tapped when a card was lost or removed.
          </p>
        </div>
      </div>
    </div>
  );
}
