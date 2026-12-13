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
};

type Props = {
  lots: UnsoldRow[];
  /** How many scan areas are set. Zero means "in my areas" cannot filter. */
  areaCount: number;
};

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

export function UnsoldTable({ lots, areaCount }: Props) {
  const anyInArea = lots.some((l) => l.inArea);
  const [onlyMine, setOnlyMine] = useState(anyInArea);
  const [showDone, setShowDone] = useState(false);
  const [postcode, setPostcode] = useState('');
  const [propertyType, setPropertyType] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const max = Number.parseInt(maxPrice, 10) * 100;
    return lots.filter((l) => {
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
  }, [lots, onlyMine, showDone, postcode, propertyType, maxPrice]);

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
          className="rounded border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
        />
        <select
          value={propertyType}
          onChange={(e) => setPropertyType(e.target.value)}
          className="rounded border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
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
          className="w-40 rounded border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
        />
        <span className="ml-auto text-gray-600 text-sm dark:text-gray-400">
          {filtered.length} of {lots.length} lots
        </span>
      </div>

      {areaCount === 0 && (
        <p className="text-gray-600 text-sm dark:text-gray-400">
          No scan areas are set, so this shows every lot in the country. Add
          your areas in Settings → Scouting to see yours first.
        </p>
      )}
      {error && <p className="text-rose-600 text-sm">{error}</p>}

      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left dark:bg-gray-900">
            <tr>
              <th className="px-4 py-3 font-medium">Found</th>
              <th className="px-4 py-3 font-medium">Address</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Who to ring</th>
              <th className="px-4 py-3 font-medium">Lot</th>
              <th className="px-4 py-3 font-medium">Ours</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
            {filtered.map((l) => {
              const price = priceCell(l);
              const age = daysSince(l.firstSeenAt);
              return (
                <tr
                  key={l.id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-900"
                >
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatDate(l.firstSeenAt)}
                    {age < NEW_FOR_DAYS && (
                      <span className="ml-2 rounded-full border border-emerald-200 bg-emerald-100 px-2 py-0.5 font-medium text-[11px] text-emerald-800">
                        New
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div>{l.address}</div>
                    <div className="text-gray-500 text-xs">
                      {[
                        l.summary,
                        l.auctionDate
                          ? `Offered ${formatDate(l.auctionDate)}`
                          : null,
                        l.inArea ? 'In your areas' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {typeLabels[l.propertyType] ?? l.propertyType}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {price.label && (
                      <div className="text-gray-500 text-xs">{price.label}</div>
                    )}
                    {price.value}
                  </td>
                  <td className="px-4 py-3 text-gray-600 text-xs dark:text-gray-400">
                    <div>{houseLabels[l.sourceHouse] ?? l.sourceHouse}</div>
                    {l.branch && <div>{l.branch}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <a
                      href={l.lotUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline dark:text-blue-400"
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
                          className="rounded border border-gray-300 px-2 py-1 text-xs hover:bg-gray-100 disabled:opacity-50 dark:border-gray-700 dark:hover:bg-gray-800"
                        >
                          Contacted
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => mark(l.id, 'passed')}
                          className="rounded border border-gray-300 px-2 py-1 text-xs hover:bg-gray-100 disabled:opacity-50 dark:border-gray-700 dark:hover:bg-gray-800"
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
                          className="text-blue-600 hover:underline disabled:opacity-50 dark:text-blue-400"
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
                  className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                >
                  {lots.length === 0
                    ? 'No unsold lots stored yet. The check runs every morning.'
                    : 'No lots match. Try unticking "Only my areas".'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
