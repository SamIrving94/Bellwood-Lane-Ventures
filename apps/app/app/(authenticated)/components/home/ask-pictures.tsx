'use client';

import type {
  AskView,
  CallListView,
  ChartView,
  DropoffView,
} from '@/lib/ask/views';
import { ChevronRightIcon, PhoneIcon } from 'lucide-react';
import Link from 'next/link';
import { SellerLink } from '../person/seller-link';

/**
 * Ask Kept's pictures: bar, line, table, funnel and a call list. Every
 * number arrives counted by code (lib/ask/views.ts); these only draw.
 * Plain divs and one SVG, no chart library: light on a phone, and the
 * brand colours stay ours. Labels are big and few, so they are quick to read.
 */

// Forest, leaf, a light leaf and sand, for light and dark (styles.css).
const COLOURS = [1, 2, 3, 4].map((n) => `var(--series-${n})`);

export function AskPicture({ view }: { view: AskView }) {
  return (
    <div className="ml-9 animate-rise rounded-2xl border bg-card p-4">
      {view.kind === 'chart' && <Chart view={view} />}
      {view.kind === 'dropoff' && <Funnel view={view} />}
      {view.kind === 'call_list' && <CallList view={view} />}
    </div>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 font-semibold text-foreground">{children}</p>;
}

function Legend({ series }: { series: string[] }) {
  if (series.length < 2) {
    return null;
  }
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
      {series.map((s, i) => (
        <li
          key={s}
          className="flex items-center gap-1.5 text-muted-foreground text-xs"
        >
          <span
            className="h-2.5 w-2.5 rounded-sm"
            style={{ background: COLOURS[i % COLOURS.length] }}
          />
          {s}
        </li>
      ))}
    </ul>
  );
}

function Chart({ view }: { view: ChartView }) {
  if (view.total === 0) {
    return <Title>{view.title}</Title>;
  }
  return (
    <>
      <Title>{view.title}</Title>
      {/* Names (sources, areas, reasons) read best as a ranked list;
          upright bars are for time, where the order is the point. */}
      {(view.chart === 'table' || !view.timeline) && <Table view={view} />}
      {view.timeline && view.chart === 'line' && <Line view={view} />}
      {view.timeline && view.chart === 'bar' && <Bars view={view} />}
      <Legend series={view.series} />
    </>
  );
}

/** Upright bars, stacked by source. The last (current) bar is labelled. */
function Bars({ view }: { view: ChartView }) {
  const max = Math.max(1, ...view.rows.map((r) => r.total));
  // Room for a label every few bars; always the newest one.
  const showEvery = view.rows.length > 12 ? 5 : view.rows.length > 5 ? 3 : 1;
  return (
    <div>
      <div className="flex h-36 items-end gap-1.5">
        {view.rows.map((r, i) => (
          <div
            key={r.label}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
          >
            <span className="mb-1 font-semibold text-foreground text-xs tabular-nums">
              {r.total > 0 ? r.total : ''}
            </span>
            <div
              className="flex w-full max-w-10 origin-bottom flex-col-reverse overflow-hidden rounded-t-md motion-safe:animate-[growUp_.5s_ease-out_backwards]"
              style={{
                height: `${(r.total / max) * 100}%`,
                animationDelay: `${i * 35}ms`,
              }}
            >
              {r.parts.map((p, j) =>
                p > 0 ? (
                  <div
                    // biome-ignore lint/suspicious/noArrayIndexKey: series order is fixed
                    key={j}
                    style={{
                      flexGrow: p,
                      background: COLOURS[j % COLOURS.length],
                    }}
                  />
                ) : null
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1.5 border-border border-t pt-1.5">
        {view.rows.map((r, i) => (
          <span
            key={r.label}
            className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-muted-foreground text-xs"
          >
            {i % showEvery === (view.rows.length - 1) % showEvery
              ? r.label
              : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

function Line({ view }: { view: ChartView }) {
  const w = 300;
  const h = 120;
  const max = Math.max(1, ...view.rows.map((r) => r.total));
  const step = view.rows.length > 1 ? w / (view.rows.length - 1) : 0;
  const pts = view.rows.map((r, i) => [i * step, h - (r.total / max) * h]);
  const path = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const last = view.rows.at(-1);
  return (
    <div>
      <svg
        viewBox={`-6 -14 ${w + 12} ${h + 20}`}
        className="h-36 w-full overflow-visible"
        role="img"
        aria-label={view.summary}
      >
        <polygon
          points={`0,${h} ${path} ${w},${h}`}
          fill="var(--series-2)"
          opacity="0.08"
        />
        <polyline
          points={path}
          fill="none"
          stroke="var(--series-2)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          className="motion-safe:animate-[draw_.8s_ease-out_backwards]"
        />
        {pts.length > 0 && (
          <>
            <circle
              cx={pts.at(-1)?.[0]}
              cy={pts.at(-1)?.[1]}
              r="4"
              fill="var(--series-1)"
            />
            <text
              x={pts.at(-1)?.[0]}
              y={(pts.at(-1)?.[1] ?? 0) - 8}
              textAnchor="end"
              className="fill-foreground font-semibold text-xs"
            >
              {last?.total}
            </text>
          </>
        )}
      </svg>
      <div className="mt-1 flex justify-between text-muted-foreground text-xs">
        <span>{view.rows[0]?.label}</span>
        <span>{last?.label}</span>
      </div>
    </div>
  );
}

/** A ranked list with a bar behind each count: reads well with long names. */
function Table({ view }: { view: ChartView }) {
  const max = Math.max(1, ...view.rows.map((r) => r.total));
  return (
    <ul className="flex flex-col gap-1.5">
      {view.rows.map((r, i) => (
        <li key={r.label} className="relative overflow-hidden rounded-lg">
          <span
            className="absolute inset-y-0 left-0 origin-left rounded-lg bg-accent motion-safe:animate-[grow_.5s_ease-out_backwards]"
            style={{
              width: `${(r.total / max) * 100}%`,
              animationDelay: `${i * 40}ms`,
            }}
          />
          <span className="relative flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="truncate text-foreground">{r.label}</span>
            <span className="font-semibold text-foreground tabular-nums">
              {r.total}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** How far leads got: each step's bar is its share of everyone who came in. */
function Funnel({ view }: { view: DropoffView }) {
  const start = Math.max(1, view.steps[0]?.count ?? 0);
  return (
    <>
      <Title>Where leads drop out · last {view.days} days</Title>
      <ul className="flex flex-col gap-1">
        {view.steps.map((s, i) => {
          const next = view.steps[i + 1];
          const isDrop =
            view.biggestDrop &&
            next &&
            view.biggestDrop.from === s.label &&
            view.biggestDrop.to === next.label;
          return (
            <li key={s.label}>
              <div className="flex items-center gap-3">
                <span className="w-20 shrink-0 text-muted-foreground text-xs">
                  {s.label}
                </span>
                <span className="relative h-8 flex-1">
                  <span
                    className="absolute inset-y-0 left-0 flex origin-left items-center justify-end rounded-md bg-foreground px-2 font-semibold text-background text-xs tabular-nums motion-safe:animate-[grow_.5s_ease-out_backwards]"
                    style={{
                      width: `${Math.max(9, (s.count / start) * 100)}%`,
                      opacity: 1 - i * 0.12,
                      animationDelay: `${i * 70}ms`,
                    }}
                  >
                    {s.count}
                  </span>
                </span>
              </div>
              {next && s.count > next.count && (
                <p
                  className={`ml-[5.75rem] py-0.5 text-xs ${isDrop ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}
                >
                  − {s.count - next.count} stopped here
                  {isDrop ? ' · the biggest drop' : ''}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {view.lostReasons.length > 0 && (
        <div className="mt-3 border-border border-t pt-3">
          <p className="mb-1.5 text-muted-foreground text-xs">
            Why we lost them
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {view.lostReasons.map((r) => (
              <li
                key={r.reason}
                className="rounded-full bg-accent px-2.5 py-1 text-foreground text-xs"
              >
                {r.reason} · {r.count}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

const TONE: Record<CallListView['items'][number]['tone'], string> = {
  red: 'bg-destructive',
  amber: 'bg-warn',
  green: 'bg-primary',
};

/** Who to ring, in order. A tap opens their messages and the Call button. */
function CallList({ view }: { view: CallListView }) {
  return (
    <>
      <Title>
        <PhoneIcon className="-mt-0.5 mr-1.5 inline h-4 w-4" />
        Today's call list
      </Title>
      {view.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nobody needs a call. All clear.
        </p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {view.items.map((c, i) => (
            <li
              key={c.dealId}
              className="animate-rise"
              style={{ animationDelay: `${i * 45}ms` }}
            >
              <SellerLink
                dealId={c.dealId}
                name={c.name}
                className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5 active:bg-accent"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-foreground text-xs">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${TONE[c.tone]}`}
                    />
                    <span className="truncate font-medium text-foreground">
                      {c.name}
                    </span>
                    <span className="shrink-0 text-muted-foreground text-xs">
                      {c.stageName}
                    </span>
                  </span>
                  <span className="block truncate text-muted-foreground text-xs">
                    {c.why}
                  </span>
                </span>
                <ChevronRightIcon className="h-4 w-4 text-muted-foreground" />
              </SellerLink>
            </li>
          ))}
        </ol>
      )}
      {view.more > 0 && (
        <Link
          href="/"
          className="mt-2 inline-flex min-h-11 items-center font-medium text-base text-link hover:underline"
        >
          See {view.more} more on your list
        </Link>
      )}
    </>
  );
}
