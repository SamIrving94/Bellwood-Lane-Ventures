'use client';

import {
  type UnsoldTriageStatus,
  setUnsoldLotStatus,
} from '@/app/actions/auctions/unsold-triage';
import { useMemo, useState, useTransition } from 'react';

export type UnsoldRow = {
  id: string;
  sourceHouse: string;
  branch: string | null;
  lotNumber: string | null;
  address: string;
  postcode: string;
  propertyType: string;
  summary: string | null;
  guidePriceMinPence: number | null;
  guidePriceMaxPence: number | null;
  availablePricePence: number | null;
  auctionDate: string | null;
  lotUrl: string;
  firstSeenAt: string;
  status: string;
  /** In one of the founder's scan areas (Settings → Scouting). */
  inArea: boolean;
  /** Orders the list. Not a valuation. See @repo/auctions unsold-rank. */
  score: number;
  worthACall: boolean;
  /** Why it scored, in plain words. */
  reasons: string[];
  /** What the lot page warns about. */
  cautions: string[];
  /** The auctioneer's own one-line summary. */
  headline: string | null;
  tenure: string | null;
  branchPhone: string | null;
  rentPerYearPence: number | null;
  /** The ask at each sale it failed at, oldest first. */
  askHistoryPence: number[];
  /** Recorded Land Registry sales nearby. */
  local: {
    kind: string;
    count: number;
    medianPence: number;
    samePostcode: Array<{ pricePence: number; date: string }>;
  } | null;
};

type Props = {
  lots: UnsoldRow[];
  /** How many scan areas are set. Zero means "in my areas" cannot filter. */
  areaCount: number;
  /** Set when the lots could not be ranked, with what to do about it. */
  detailNote: string | null;
};

const kindLabels: Record<string, string> = {
  flat: 'flats',
  terraced: 'terraced houses',
  semi: 'semis',
  detached: 'detached houses',
  house: 'houses',
};

function formatMonth(isoDay: string): string {
  return new Date(`${isoDay}T12:00:00Z`).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
  });
}

/** "Sold nearby" in one or two short lines. */
function localLines(l: UnsoldRow): string[] {
  if (!l.local) {
    return [];
  }
  const lines = [
    `Local ${kindLabels[l.local.kind] ?? 'homes'}: middle sold price ${formatGBP(l.local.medianPence)} (${l.local.count} sales)`,
  ];
  if (l.local.samePostcode.length > 0) {
    lines.push(
      `Same postcode: ${l.local.samePostcode
        .map(
          (sale) => `${formatGBP(sale.pricePence)} ${formatMonth(sale.date)}`
        )
        .join(', ')}`
    );
  }
  return lines;
}

const houseLabels: Record<string, string> = {
  auction_house_uk: 'Auction House UK',
  clive_emson: 'Clive Emson',
};

const typeLabels: Record<string, string> = {
  terraced_house: 'Terraced',
  semi_detached: 'Semi',
  detached: 'Detached',
  flat: 'Flat',
  commercial: 'Commercial',
  land: 'Land',
  other: 'Other',
};

const NEW_FOR_DAYS = 7;

function formatGBP(pence: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  }).format(pence / 100);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** The price to lead with: what it can be bought at now, else the guide. */
function priceCell(l: UnsoldRow): { label: string; value: string } {
  if (l.availablePricePence != null) {
    return { label: 'Available at', value: formatGBP(l.availablePricePence) };
  }
  if (l.guidePriceMinPence != null) {
    const min = l.guidePriceMinPence;
    const max = l.guidePriceMaxPence;
    return {
      label: 'Guide was',
      value:
        max != null && max !== min
          ? `${formatGBP(min)} – ${formatGBP(max)}`
          : formatGBP(min),
    };
  }
  return { label: '', value: 'Ask the auctioneer' };
}

function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

export function UnsoldTable({ lots, areaCount, detailNote }: Props) {
  const anyInArea = lots.some((l) => l.inArea);
  const worthCount = lots.filter(
    (l) => l.worthACall && l.status === 'new'
  ).length;
  // Open on the shortlist when there is one. In that view the founder's
  // areas come first but do not hide the rest: a good lot outside them is
  // still worth seeing.
  const [onlyWorth, setOnlyWorth] = useState(worthCount > 0);
  const [onlyMine, setOnlyMine] = useState(anyInArea && worthCount === 0);
  const [showDone, setShowDone] = useState(false);
  const [postcode, setPostcode] = useState('');
  const [propertyType, setPropertyType] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const max = Number.parseInt(maxPrice, 10) * 100;
    const kept = lots.filter((l) => {
      if (onlyWorth && !l.worthACall) {
        return false;
      }
      if (onlyMine && !l.inArea) {
        return false;
      }
      if (!showDone && l.status !== 'new') {
        return false;
      }
      if (
        postcode &&
        !l.postcode.toUpperCase().startsWith(postcode.trim().toUpperCase())
      ) {
        return false;
      }
      if (propertyType !== 'all' && l.propertyType !== propertyType) {
        return false;
      }
      if (!Number.isNaN(max)) {
        const price = l.availablePricePence ?? l.guidePriceMinPence;
        if (price != null && price > max) {
          return false;
        }
      }
      return true;
    });
    // Best first. The founder's own areas break a tie, then the newest.
    return kept.sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.inArea) - Number(a.inArea) ||
        b.firstSeenAt.localeCompare(a.firstSeenAt)
    );
  }, [lots, onlyWorth, onlyMine, showDone, postcode, propertyType, maxPrice]);

  const mark = (id: string, status: UnsoldTriageStatus) => {
    setError(null);
    startTransition(async () => {
      try {
        await setUnsoldLotStatus(id, status);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not save that.');
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 font-medium text-sm">
          <input
            type="checkbox"
            checked={onlyWorth}
            onChange={(e) => setOnlyWorth(e.target.checked)}
          />
          Worth a call ({worthCount})
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={onlyMine}
            disabled={areaCount === 0}
            onChange={(e) => setOnlyMine(e.target.checked)}
          />
          Only my areas
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showDone}
            onChange={(e) => setShowDone(e.target.checked)}
          />
          Show contacted and passed
        </label>
        <input
          type="text"
          placeholder="Postcode (e.g. M40)"
          value={postcode}
          onChange={(e) => setPostcode(e.target.value)}
          className="rounded border border-border px-3 py-2 text-sm"
        />
        <select
          value={propertyType}
          onChange={(e) => setPropertyType(e.target.value)}
          className="rounded border border-border px-3 py-2 text-sm"
        >
          <option value="all">All property types</option>
          {Object.entries(typeLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Max price (£)"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          className="w-40 rounded border border-border px-3 py-2 text-sm"
        />
        <span className="ml-auto text-muted-foreground text-sm">
          {filtered.length} of {lots.length} lots
        </span>
      </div>

      {areaCount === 0 && (
        <p className="text-muted-foreground text-sm">
          No scan areas are set, so this shows every lot in the country. Add
          your areas in Settings → Scouting to see yours first.
        </p>
      )}
      {detailNote && (
        <p className="rounded-lg border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          {detailNote}
        </p>
      )}
      {error && <p className="text-bad-ink text-sm">{error}</p>}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Found</th>
              <th className="px-4 py-3 font-medium">Address and why</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Who to ring</th>
              <th className="px-4 py-3 font-medium">Lot</th>
              <th className="px-4 py-3 font-medium">Ours</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((l) => {
              const price = priceCell(l);
              const age = daysSince(l.firstSeenAt);
              return (
                <tr key={l.id} className="hover:bg-muted/40">
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatDate(l.firstSeenAt)}
                    {age < NEW_FOR_DAYS && (
                      <span className="ml-2 rounded-full border border-good-line bg-good-tint px-2 py-0.5 font-medium text-good-ink text-xs">
                        New
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{l.address}</div>
                    <div className="text-muted-foreground text-xs">
                      {[
                        l.summary,
                        l.tenure,
                        l.auctionDate
                          ? `Offered ${formatDate(l.auctionDate)}`
                          : null,
                        l.inArea ? 'In your areas' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    {(l.cautions.length > 0 || l.reasons.length > 0) && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {l.cautions.map((caution) => (
                          <span
                            key={caution}
                            className="rounded-full border border-warn-line bg-warn-tint px-2 py-0.5 font-medium text-warn-ink text-xs"
                          >
                            Check: {caution}
                          </span>
                        ))}
                        {l.reasons.map((reason) => (
                          <span
                            key={reason}
                            className="rounded-full border border-good-line bg-good-soft px-2 py-0.5 text-good-ink text-xs"
                          >
                            {reason}
                          </span>
                        ))}
                      </div>
                    )}
                    {l.headline && (
                      <div className="mt-1.5 max-w-xl text-muted-foreground text-xs">
                        {l.headline}
                      </div>
                    )}
                    {localLines(l).map((line) => (
                      <div
                        key={line}
                        className="mt-0.5 text-muted-foreground text-xs"
                      >
                        {line}
                      </div>
                    ))}
                  </td>
                  <td className="px-4 py-3">
                    {typeLabels[l.propertyType] ?? l.propertyType}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {price.label && (
                      <div className="text-muted-foreground text-xs">
                        {price.label}
                      </div>
                    )}
                    {price.value}
                    {l.askHistoryPence.length > 1 &&
                      l.askHistoryPence[0] !== l.askHistoryPence.at(-1) && (
                        <div className="text-muted-foreground text-xs">
                          was {formatGBP(l.askHistoryPence[0])}
                        </div>
                      )}
                    {l.rentPerYearPence != null && (
                      <div className="text-muted-foreground text-xs">
                        Rent stated: {formatGBP(l.rentPerYearPence)} a year
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    <div>{houseLabels[l.sourceHouse] ?? l.sourceHouse}</div>
                    {l.branch && <div>{l.branch}</div>}
                    {l.branchPhone && (
                      <a
                        href={`tel:${l.branchPhone.replace(/\s+/g, '')}`}
                        className="whitespace-nowrap font-medium text-info-ink hover:underline"
                      >
                        {l.branchPhone}
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <a
                      href={l.lotUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-info-ink hover:underline"
                    >
                      {l.lotNumber ? `Lot ${l.lotNumber}` : 'Open lot'}
                    </a>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {l.status === 'new' ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => mark(l.id, 'contacted')}
                          className="rounded border border-border px-2 py-1 text-xs hover:bg-muted/70 disabled:opacity-50"
                        >
                          Contacted
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => mark(l.id, 'passed')}
                          className="rounded border border-border px-2 py-1 text-xs hover:bg-muted/70 disabled:opacity-50"
                        >
                          Not for us
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="capitalize">{l.status}</span>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => mark(l.id, 'new')}
                          className="text-info-ink hover:underline disabled:opacity-50"
                        >
                          Undo
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  {lots.length === 0
                    ? 'No unsold lots stored yet. The check runs every morning.'
                    : 'No lots match. Try unticking "Worth a call" or "Only my areas".'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="max-w-3xl text-muted-foreground text-xs">
        How this is ordered: a seller under pressure, a freehold house, a guide
        that has already failed, and recorded sales nearby. Sold prices are Land
        Registry records for the same kind of home in the same postcode sector,
        in any condition, since January last year. They order this list. They
        are not a valuation, and a guide is not the price: these lots failed at
        it. Nothing here has been viewed. Contains HM Land Registry data © Crown
        copyright and database right, licensed under the Open Government Licence
        v3.0.
      </p>
    </div>
  );
}
