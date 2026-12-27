import { pounds } from '@/lib/money';
import {
  type PipelineNumbersResult,
  type StageMoney,
  computeNumbers,
  stageMoney,
} from '@/lib/pipeline-numbers';
import { NOT_NOW, STAGES, cardSourceLabel } from '@/lib/pipeline-stages';
import { leadChannelLabel } from '@repo/analytics/lead-source';
import { database } from '@repo/database';
import { Panel, Section } from '../../components/page-frame';

/**
 * This week and the last four, side by side. Everything is read from what the
 * pipeline records, so a call that was never logged is not counted: the
 * numbers are as good as the taps.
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

/** Kept on one line: "21 of" on its own says nothing. */
const outOf = (some: number, all: number) =>
  all === 0 ? '0' : `${some}\u00a0of\u00a0${all}`;

/** Two days is easier to picture than 48 hours. */
function longWait(hours: number | null): string {
  if (hours === null) {
    return 'None yet';
  }
  if (hours < 1) {
    return 'Under an hour';
  }
  const [count, unit] =
    hours < 48 ? [Math.round(hours), 'hour'] : [Math.round(hours / 24), 'day'];
  return `${count}\u00a0${unit}${count === 1 ? '' : 's'}`;
}

type Line = {
  label: string;
  hint?: string;
  say: (n: PipelineNumbersResult) => string | number;
};

const PARTS: { title: string; lines: Line[] }[] = [
  {
    title: 'New sellers',
    lines: [
      { label: 'Got in touch', say: (n) => n.enquiries },
      {
        label: 'Gave a phone number',
        say: (n) => outOf(n.withPhone, n.enquiries),
      },
    ],
  },
  {
    title: 'How fast we answered',
    lines: [
      {
        label: 'Within 24 hours',
        hint: 'What we promise',
        say: (n) => outOf(n.within24h, n.promised),
      },
      { label: 'Still waiting', say: (n) => n.notReached },
      {
        label: 'The usual wait',
        hint: 'Half of them waited less',
        say: (n) => longWait(n.medianHours),
      },
    ],
  },
  {
    title: 'What we did',
    lines: [
      { label: 'Calls', say: (n) => n.calls },
      { label: 'Calls they picked up', say: (n) => n.spoke },
      { label: 'WhatsApps opened', say: (n) => n.whatsapps },
    ],
  },
  {
    title: 'How far they got',
    lines: [
      { label: 'Started talking', say: (n) => n.talking },
      { label: 'Viewings', say: (n) => n.viewings },
      { label: 'Offers sent', say: (n) => n.offers },
      { label: 'Sales completed', say: (n) => n.completed },
      { label: 'Not now', say: (n) => n.parked },
    ],
  },
];

/** Closer together where large text leaves little room. */
const COLUMN = '@max-[20rem]:pr-2.5 @max-[20rem]:pl-1.5 pr-4 pl-3 text-right';
const FIGURE = `${COLUMN} py-2.5 align-top tabular-nums leading-snug`;

function Table({
  week,
  month,
}: Record<'week' | 'month', PipelineNumbersResult>) {
  return (
    <Panel flush className="@container overflow-x-auto">
      <table className="w-full @max-[14rem]:text-sm text-base">
        <thead>
          <tr className="text-muted-foreground text-sm">
            <td />
            <th
              scope="col"
              className={`${COLUMN} @max-[14rem]:whitespace-normal whitespace-nowrap pt-4 pb-2.5 font-medium`}
            >
              7 days
            </th>
            <th
              scope="col"
              className={`${COLUMN} @max-[14rem]:whitespace-normal whitespace-nowrap pt-4 pb-2.5 font-medium`}
            >
              4 weeks
            </th>
          </tr>
        </thead>
        {PARTS.map((part) => (
          <tbody key={part.title} className="not-first:border-t">
            <tr>
              <th
                scope="colgroup"
                colSpan={3}
                className="px-4 pt-4 pb-1 text-left font-semibold"
              >
                {part.title}
              </th>
            </tr>
            {part.lines.map((line) => (
              <tr key={line.label} className="last:*:pb-4">
                <th
                  scope="row"
                  className="py-2.5 pl-4 text-left font-normal leading-snug"
                >
                  {line.label}
                  {line.hint && (
                    <span className="block text-muted-foreground text-sm">
                      {line.hint}
                    </span>
                  )}
                </th>
                <td className={`${FIGURE} font-semibold`}>{line.say(week)}</td>
                <td className={`${FIGURE} text-muted-foreground`}>
                  {line.say(month)}
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </Panel>
  );
}

/** The most first, with a bar so the biggest is seen before it is read. */
function Ranked({
  rows,
  none,
}: { rows: { label: string; count: number }[]; none: string }) {
  if (rows.length === 0) {
    return (
      <Panel className="text-base text-muted-foreground">
        <p>{none}</p>
      </Panel>
    );
  }
  const most = Math.max(...rows.map((r) => r.count));
  return (
    <Panel>
      <ul className="flex flex-col gap-3.5">
        {rows.map((r) => (
          <li key={r.label}>
            <p className="flex items-baseline justify-between gap-4 text-base leading-snug">
              {r.label}
              <span className="font-semibold tabular-nums">{r.count}</span>
            </p>
            <span
              aria-hidden
              className="mt-1.5 block h-2 rounded-full bg-chart-1"
              style={{ width: `${(r.count / most) * 100}%` }}
            />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const loadMoney = async (): Promise<StageMoney[]> =>
  stageMoney(
    await database.deal.findMany({
      where: { status: { in: STAGES.map((s) => s.key) } },
      select: { status: true, askingPricePence: true, ourOfferPence: true },
    })
  );

/** "12 sellers, 9 with a price", so a total never looks like all of them. */
function whoIsIn({ sellers, priced }: StageMoney): string {
  if (sellers === 0) {
    return 'Nobody here';
  }
  const who = sellers === 1 ? '1 seller' : `${sellers} sellers`;
  return priced === sellers ? who : `${who}, ${priced || 'none'} with a price`;
}

function OnTheBoard({ stages }: { stages: StageMoney[] }) {
  return (
    <Panel flush>
      <ul className="divide-y">
        {stages.map((stage) => (
          <li
            key={stage.key}
            className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-3"
          >
            <span className="text-base leading-snug">
              {stage.label}
              <span className="block text-muted-foreground text-sm">
                {whoIsIn(stage)}
              </span>
            </span>
            {stage.priced > 0 && (
              <span className="font-semibold text-base tabular-nums">
                {pounds(stage.pence)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export async function PipelineNumbers() {
  const [{ week, month }, stages] = await Promise.all([
    load(new Date(Date.now() - 28 * DAY)),
    loadMoney(),
  ]);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Table week={week} month={month} />
      <div className="flex flex-col gap-6">
        {stages.some((stage) => stage.sellers > 0) && (
          <Section
            title="On the board now"
            intro="What sellers hope for, then what we offered."
          >
            <OnTheBoard stages={stages} />
          </Section>
        )}
        <Section title="Where they came from" intro="In the last 4 weeks.">
          <Ranked rows={month.bySource} none="No new sellers yet." />
        </Section>
        <Section title="Why we lost them" intro="In the last 4 weeks.">
          <Ranked
            rows={month.lost.map((l) => ({ label: l.reason, count: l.count }))}
            none="Nobody lost."
          />
        </Section>
      </div>
    </div>
  );
}
