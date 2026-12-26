'use client';

import { useState, useTransition } from 'react';
import { useConfirm } from '../../components/confirm';
import { AreaTypeahead } from './area-typeahead';
import {
  type Area,
  type AreaLeadStats,
  type AreaTrack,
  type Suggestion,
  addArea,
  addAreaFromSuggestion,
  clearAllLeads,
  reProbeArea,
  removeArea,
  setAreaTrack,
  triggerScoutNow,
  widenArea,
} from './areas-actions';

type Props = {
  initial: Area[];
  leadStats: Record<string, AreaLeadStats>;
};

type Toast = {
  kind: 'success' | 'error' | 'info';
  message: string;
  undo?: () => void;
} | null;

function StatusDot({ count, error }: { count: number; error: string | null }) {
  if (error) return <span className="text-bad-ink">●</span>;
  if (count === 0) return <span className="text-muted-foreground/50">●</span>;
  if (count < 5) return <span className="text-warn-ink">●</span>;
  return <span className="text-good-ink">●</span>;
}

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

/**
 * Inline SVG sparkline of the listing-count history. Renders nothing if
 * fewer than 2 datapoints.
 */
function Sparkline({
  history,
  width = 80,
  height = 24,
}: {
  history: Area['history'];
  width?: number;
  height?: number;
}) {
  if (!history || history.length < 2) {
    return (
      <span className="text-muted-foreground/50 text-xs">no history yet</span>
    );
  }
  const values = history.map((h) => h.count);
  const max = Math.max(...values, 1);
  const min = 0;
  const range = max - min || 1;
  const step = width / (history.length - 1);
  const points = history
    .map((h, i) => {
      const x = i * step;
      const y = height - ((h.count - min) / range) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const last = values[values.length - 1] ?? 0;
  const stroke = last === 0 ? '#cbd5e1' : last < 5 ? '#f59e0b' : '#10b981';

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible"
      aria-label={`Sparkline showing ${history.length} days of listings`}
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

function AreaRow({
  area: a,
  stats,
  pendingAction,
  onWiden,
  onReProbe,
  onRemove,
  onToggleTrack,
}: {
  area: Area;
  stats: AreaLeadStats | undefined;
  pendingAction: boolean;
  onWiden: (id: string) => void;
  onReProbe: (id: string) => void;
  onRemove: (area: Area) => void;
  onToggleTrack: (area: Area) => void;
}) {
  const count = a.lastProbe?.listingCount ?? 0;
  const error = a.lastProbe?.error ?? null;
  const checked = a.lastProbe?.checkedAt;
  const isPrime = a.track === 'prime';
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm">
      <span className="text-lg leading-none">
        <StatusDot count={count} error={error} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold text-foreground">{a.label}</span>
          {isPrime && (
            <span className="rounded-full bg-warn-tint px-1.5 py-0.5 font-medium text-warn-ink text-xs">
              ★ Prime
            </span>
          )}
          <span className="text-muted-foreground text-xs tabular-nums">
            {a.district} · seed {a.seedPostcode} · {a.radiusMiles}mi
          </span>
        </div>
        <div
          className="mt-0.5 text-muted-foreground text-xs"
          title={error ?? undefined}
        >
          {error
            ? `Error: ${error.slice(0, 160)}`
            : `${count} listing${count === 1 ? '' : 's'}${checked ? ` · checked ${formatRelative(checked)}` : ''}`}
        </div>
        <LeadBreakdown stats={stats} />
      </div>
      <Sparkline history={a.history} />
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onToggleTrack(a)}
          disabled={pendingAction}
          title={
            isPrime
              ? 'Scanned every day. Click to move back into the volume rotation.'
              : 'Click to scan this area every day, regardless of rotation.'
          }
          className={`rounded-lg border px-3 py-1 font-medium text-xs transition disabled:opacity-50 ${
            isPrime
              ? 'border-warn-line bg-warn-soft text-warn-ink hover:bg-warn-tint'
              : 'border-border bg-card text-muted-foreground hover:bg-muted/40'
          }`}
        >
          {isPrime ? '★ Prime' : 'Make prime'}
        </button>
        {a.radiusMiles < 10 && (
          <button
            type="button"
            onClick={() => onWiden(a.id)}
            disabled={pendingAction}
            className="rounded-lg border border-warn-line bg-warn-soft px-3 py-1 font-medium text-warn-ink text-xs transition hover:bg-warn-tint disabled:opacity-50"
          >
            Widen +1.5mi
          </button>
        )}
        <button
          type="button"
          onClick={() => onReProbe(a.id)}
          disabled={pendingAction}
          className="rounded-lg border border-border bg-card px-3 py-1 font-medium text-muted-foreground text-xs transition hover:bg-muted/40 disabled:opacity-50"
          title="Re-check this area"
        >
          ↻
        </button>
        <button
          type="button"
          onClick={() => onRemove(a)}
          disabled={pendingAction}
          className="rounded-lg border border-transparent px-2 py-1 text-bad-ink hover:bg-bad-soft disabled:opacity-50"
          aria-label={`Remove ${a.label}`}
        >
          ✕
        </button>
      </div>
    </li>
  );
}

function LeadBreakdown({ stats }: { stats: AreaLeadStats | undefined }) {
  if (!stats || stats.total7d === 0) return null;
  const { byType, total7d, strong7d } = stats;
  return (
    <p className="text-good-ink text-xs">
      <span className="font-semibold">
        {total7d} lead{total7d === 1 ? '' : 's'} in last 7d
      </span>
      {strong7d > 0 && (
        <span className="ml-1 rounded-full bg-good-tint px-1.5 py-0.5 font-medium text-good-ink text-xs">
          {strong7d} STRONG
        </span>
      )}
      <span className="ml-2 text-muted-foreground text-xs">
        {Object.entries(byType)
          .filter(([, v]) => v > 0)
          .map(([k, v]) => `${k}:${v}`)
          .join(' · ')}
      </span>
    </p>
  );
}

export function AreasForm({ initial, leadStats }: Props) {
  const [areas, setAreas] = useState<Area[]>(initial);
  const [input, setInput] = useState('');
  const [addTrack, setAddTrack] = useState<AreaTrack>('volume');
  const [pendingAdd, startAdd] = useTransition();
  const [pendingAction, startAction] = useTransition();
  const [pendingScout, startScout] = useTransition();
  const confirm = useConfirm();
  const [toast, setToast] = useState<Toast>(null);
  /**
   * Optimistic row tracking — when we kick off an add, we insert a
   * placeholder row immediately, then replace it once the server responds.
   */
  const [pendingRows, setPendingRows] = useState<
    Array<{ tempId: string; label: string }>
  >([]);

  function showToast(t: Toast, ms = 5000) {
    setToast(t);
    if (t && ms > 0) setTimeout(() => setToast(null), ms);
  }

  function commitAdd(picked?: Suggestion) {
    const tempId = `tmp_${Date.now()}`;
    const optimisticLabel = picked?.label || input.trim() || 'Adding area…';
    setPendingRows((cur) => [...cur, { tempId, label: optimisticLabel }]);
    setInput('');

    startAdd(async () => {
      const r = picked
        ? await addAreaFromSuggestion(
            {
              label: picked.label,
              seedPostcode: picked.seedPostcode,
              district: picked.district,
            },
            addTrack
          )
        : await addArea(optimisticLabel, addTrack);

      setPendingRows((cur) => cur.filter((p) => p.tempId !== tempId));

      if (r.ok) {
        setAreas((cur) => [...cur, r.area]);
        const c = r.area.lastProbe?.listingCount ?? 0;
        const probeError = r.area.lastProbe?.error ?? null;
        const primeNote =
          r.area.track === 'prime' ? ' · scanned every day' : '';
        // Three genuinely different outcomes, three different messages. The
        // old code folded "the probe FAILED" into "no listings yet — try
        // widening the radius", which is how a dead seed postcode once spent
        // days on this page disguised as an empty area.
        if (probeError) {
          showToast({
            kind: 'error',
            message: `${r.area.label} added, but the first check failed: ${probeError} Use "Re-check" to retry.`,
          });
        } else {
          showToast({
            kind: c > 0 ? 'success' : 'info',
            message:
              c > 0
                ? `✓ ${r.area.label} added — ${c} listings found${primeNote}.`
                : `${r.area.label} added${primeNote}. No listings yet — try widening the radius.`,
          });
        }
      } else {
        showToast({ kind: 'error', message: r.error });
      }
    });
  }

  function handleAdd() {
    if (!input.trim()) return;
    commitAdd();
  }

  function handleToggleTrack(area: Area) {
    const next: AreaTrack = area.track === 'prime' ? 'volume' : 'prime';
    setAreas((cur) =>
      cur.map((a) => (a.id === area.id ? { ...a, track: next } : a))
    );
    startAction(async () => {
      const r = await setAreaTrack(area.id, next);
      if (r.ok) {
        setAreas((cur) => cur.map((a) => (a.id === area.id ? r.area : a)));
        showToast({
          kind: 'info',
          message:
            next === 'prime'
              ? `★ ${area.label} is now a prime focus — scanned every day.`
              : `${area.label} moved back into the volume rotation.`,
        });
      } else {
        // Revert optimistic flip on failure.
        setAreas((cur) => cur.map((a) => (a.id === area.id ? area : a)));
        showToast({ kind: 'error', message: r.error });
      }
    });
  }

  function handlePick(s: Suggestion) {
    commitAdd(s);
  }

  function handleRemove(area: Area) {
    const idx = areas.findIndex((a) => a.id === area.id);
    if (idx === -1) return;

    const removed = area;
    const previous = areas;
    setAreas((cur) => cur.filter((a) => a.id !== area.id));

    const undo = () => {
      setAreas(previous);
      setToast(null);
    };

    showToast(
      {
        kind: 'info',
        message: `Removed ${area.label}.`,
        undo,
      },
      6000
    );

    startAction(async () => {
      await removeArea(removed.id);
    });
  }

  function handleWiden(id: string) {
    startAction(async () => {
      const r = await widenArea(id);
      if (r.ok) {
        setAreas((cur) => cur.map((a) => (a.id === id ? r.area : a)));
        const c = r.area.lastProbe?.listingCount ?? 0;
        showToast({
          kind: c > 0 ? 'success' : 'info',
          message:
            c > 0
              ? `✓ Widened to ${r.area.radiusMiles}mi — ${c} listings now.`
              : `Widened to ${r.area.radiusMiles}mi. Still no listings.`,
        });
      } else {
        showToast({ kind: 'error', message: r.error });
      }
    });
  }

  function handleReProbe(id: string) {
    startAction(async () => {
      const r = await reProbeArea(id);
      if (r.ok) {
        setAreas((cur) => cur.map((a) => (a.id === id ? r.area : a)));
        const c = r.area.lastProbe?.listingCount ?? 0;
        const stillFailing = r.area.lastProbe?.error ?? null;
        showToast(
          stillFailing
            ? {
                kind: 'error',
                message: `${r.area.label} is still failing: ${stillFailing}`,
              }
            : {
                kind: 'info',
                message: `Re-checked ${r.area.label} — ${c} listings.`,
              }
        );
      } else {
        showToast({ kind: 'error', message: r.error });
      }
    });
  }

  async function handleClearAll() {
    const sure = await confirm({
      title: 'Delete every scouted lead?',
      hint: 'All the leads the scout has found go, with your ratings on them. This cannot be undone. Then tap “Run scout now” to fill the list again.',
      yes: 'Delete them all',
    });
    if (!sure) return;
    showToast(null, 0);
    startScout(async () => {
      const r = await clearAllLeads();
      if (r.ok) {
        showToast(
          {
            kind: 'success',
            message: `✓ Cleared ${r.deletedLeads} lead${r.deletedLeads === 1 ? '' : 's'} (${r.deletedFeedback} feedback rows). Click 'Run scout now' to repopulate.`,
          },
          10000
        );
      } else {
        showToast({
          kind: 'error',
          message: r.error ?? 'Clear failed.',
        });
      }
    });
  }

  function handleScout() {
    showToast(null, 0);
    startScout(async () => {
      const r = await triggerScoutNow();
      if (r.ok && r.result) {
        const res = r.result as {
          qualified?: number;
          highScoreLeads?: number;
          strongLeads?: number;
          fetched?: number;
        };
        const found = res.qualified ?? 0;
        const strong = res.strongLeads ?? 0;
        const high = res.highScoreLeads ?? 0;
        showToast(
          {
            kind: found > 0 ? 'success' : 'info',
            message:
              found > 0
                ? `✓ Scout complete — ${found} leads (${strong} STRONG, ${high} scored ≥70). View them on Home →`
                : `Scout complete. No new leads this run.`,
          },
          8000
        );
      } else {
        showToast({ kind: 'error', message: r.error ?? 'Scout failed.' });
      }
    });
  }

  const totalListings = areas.reduce(
    (s, a) => s + (a.lastProbe?.listingCount ?? 0),
    0
  );
  const primeAreas = areas.filter((a) => a.track === 'prime');
  const volumeAreas = areas.filter((a) => a.track !== 'prime');

  return (
    <div className="space-y-6">
      {/* Add row */}
      <div className="rounded-2xl border bg-card p-6">
        <p className="font-medium text-muted-foreground text-sm">
          Where do you buy?
        </p>
        <h2 className="mt-1 font-semibold text-xl tracking-tight">
          Add an area
        </h2>
        <p className="mt-2 max-w-2xl text-muted-foreground text-sm">
          Type a UK town, district, or postcode. We&rsquo;ll suggest as you
          type, then check PropertyData for live listings the moment you add.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <AreaTypeahead
            value={input}
            onChange={setInput}
            onPick={handlePick}
            onSubmit={handleAdd}
            disabled={pendingAdd}
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={pendingAdd || !input.trim()}
            className="rounded-xl bg-primary px-6 py-3 font-medium text-primary-foreground text-sm transition hover:bg-primary/90 disabled:opacity-50"
          >
            + Add area
          </button>
        </div>
        <div className="mt-3 flex items-center gap-1.5">
          <span className="text-muted-foreground text-xs">Scan as:</span>
          <button
            type="button"
            onClick={() => setAddTrack('volume')}
            className={`rounded-full px-3 py-1 font-medium text-xs transition-colors ${
              addTrack === 'volume'
                ? 'bg-foreground text-background'
                : 'bg-muted/70 text-muted-foreground hover:bg-muted'
            }`}
          >
            Volume
          </button>
          <button
            type="button"
            onClick={() => setAddTrack('prime')}
            title="Scanned every day, not subject to the 6-area rotation — for scarce, high-value patches worth checking daily."
            className={`rounded-full px-3 py-1 font-medium text-xs transition-colors ${
              addTrack === 'prime'
                ? 'bg-warn-tint text-warn-ink'
                : 'bg-warn-soft text-warn-ink hover:bg-warn-tint'
            }`}
          >
            ★ Prime focus
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm ${
            toast.kind === 'error'
              ? 'border-bad-line bg-bad-soft text-bad-ink'
              : toast.kind === 'success'
                ? 'border-good-line bg-good-soft text-good-ink'
                : 'border-warn-line bg-warn-soft text-warn-ink'
          }`}
        >
          <p className="flex-1">{toast.message}</p>
          {toast.undo && (
            <button
              type="button"
              onClick={toast.undo}
              className="rounded-lg border border-current/30 bg-card/40 px-3 py-1 font-medium text-xs hover:bg-card"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Areas list */}
      <div className="rounded-2xl border bg-card p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium text-muted-foreground text-sm">
              Your areas
            </p>
            <h2 className="mt-1 font-semibold text-xl tracking-tight">
              {areas.length === 0 && pendingRows.length === 0
                ? 'No areas yet'
                : `${areas.length} area${areas.length === 1 ? '' : 's'} · ${totalListings} listings`}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleClearAll}
              disabled={pendingScout}
              className="rounded-xl border border-bad-line bg-card px-4 py-2.5 font-medium text-bad-ink text-xs transition hover:bg-bad-soft disabled:opacity-50"
              title="Wipe every scouted lead from the database. Use before a fresh scout when the schema has changed."
            >
              Clear all leads
            </button>
            {areas.length > 0 && (
              <button
                type="button"
                onClick={handleScout}
                disabled={pendingScout}
                className="rounded-xl border border-border bg-card px-5 py-2.5 font-medium text-muted-foreground text-sm transition hover:bg-muted/40 disabled:opacity-50"
              >
                {pendingScout ? 'Scouting…' : 'Run scout now'}
              </button>
            )}
          </div>
        </div>

        {areas.length === 0 && pendingRows.length === 0 ? (
          <p className="mt-6 rounded-xl border border-border border-dashed bg-muted/40 p-6 text-center text-muted-foreground text-sm">
            Add your first area above. Most founders start with 3&ndash;5
            cities. Try &ldquo;Manchester&rdquo;, &ldquo;Stockport&rdquo;,
            &ldquo;Leeds&rdquo;.
          </p>
        ) : (
          <>
            {primeAreas.length > 0 && (
              <>
                <p className="mt-5 font-medium text-sm text-warn-ink">
                  ★ Prime focus — scanned every day
                </p>
                <ul className="mt-2 divide-y divide-border rounded-xl border border-warn-line">
                  {primeAreas.map((a) => (
                    <AreaRow
                      key={a.id}
                      area={a}
                      stats={leadStats[a.district]}
                      pendingAction={pendingAction}
                      onWiden={handleWiden}
                      onReProbe={handleReProbe}
                      onRemove={handleRemove}
                      onToggleTrack={handleToggleTrack}
                    />
                  ))}
                </ul>
              </>
            )}

            {(volumeAreas.length > 0 || pendingRows.length > 0) && (
              <>
                {primeAreas.length > 0 && (
                  <p className="mt-5 font-medium text-muted-foreground text-sm">
                    Volume rotation — 6 areas/day
                  </p>
                )}
                <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                  {volumeAreas.map((a) => (
                    <AreaRow
                      key={a.id}
                      area={a}
                      stats={leadStats[a.district]}
                      pendingAction={pendingAction}
                      onWiden={handleWiden}
                      onReProbe={handleReProbe}
                      onRemove={handleRemove}
                      onToggleTrack={handleToggleTrack}
                    />
                  ))}
                  {/* Optimistic placeholder rows for areas being added */}
                  {pendingRows.map((p) => (
                    <li
                      key={p.tempId}
                      className="flex items-center gap-3 px-4 py-3 text-sm opacity-70"
                    >
                      <span className="inline-block h-3 w-3 animate-pulse rounded-full bg-warn" />
                      <div className="flex-1">
                        <span className="font-semibold text-foreground">
                          {p.label}
                        </span>
                        <span className="ml-2 text-muted-foreground text-xs tabular-nums">
                          Checking listings…
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}

        <p className="mt-4 text-muted-foreground text-xs">
          Scout runs automatically every morning at{' '}
          {new Date(new Date().setUTCHours(7, 0, 0, 0)).toLocaleString(
            'en-GB',
            {
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'Europe/London',
              timeZoneName: 'short',
            }
          )}{' '}
          (UK time). High-scoring leads land on Home.
        </p>
      </div>
    </div>
  );
}
