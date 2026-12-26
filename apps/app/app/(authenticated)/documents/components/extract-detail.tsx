'use client';

import { useEffect, useState } from 'react';
import { fetchExtract } from '../actions/fetch';

type Citation = { pageIndex: number; excerpt: string };
type CitedValue<T> = { value: T; citation: Citation };
type CitedExecutor = { name: string; address?: string; citation: Citation };
type CitedProperty = { address: string; postcode?: string; citation: Citation };

type ProbateExtract = {
  deceasedName: CitedValue<string> | null;
  dateOfDeath: CitedValue<string> | null;
  dateOfGrant: CitedValue<string> | null;
  grantType: 'probate' | 'letters_of_administration' | 'unknown';
  executors: CitedExecutor[];
  solicitorFirm: CitedValue<string> | null;
  totalEstateGrossPence: CitedValue<number> | null;
  totalEstateNetPence: CitedValue<number> | null;
  propertyAddresses: CitedProperty[];
  ihtPaidIndicator: CitedValue<boolean> | null;
  confidence: number;
  errorReason?: string;
};

function formatPence(value: number | null | undefined): string {
  if (typeof value !== 'number') return '—';
  return `£${Math.round(value / 100).toLocaleString('en-GB')}`;
}

function CitationChip({ citation }: { citation: Citation }) {
  return (
    <details className="mt-1 inline-block">
      <summary className="cursor-pointer text-muted-foreground text-xs underline-offset-2 hover:underline">
        Source · page {citation.pageIndex + 1}
      </summary>
      <blockquote className="mt-1 max-w-prose border-border border-l-2 bg-muted/40 p-2 text-muted-foreground text-xs">
        “{citation.excerpt}”
      </blockquote>
    </details>
  );
}

function Field({
  label,
  value,
  citation,
}: {
  label: string;
  value: string | number | null | undefined;
  citation?: Citation;
}) {
  return (
    <div className="rounded border border-border p-3">
      <div className="font-medium text-muted-foreground text-sm">{label}</div>
      <div className="mt-1 text-foreground text-sm">
        {value !== null && value !== undefined && value !== '' ? value : '—'}
      </div>
      {citation && <CitationChip citation={citation} />}
    </div>
  );
}

export function ExtractDetail({ extractId }: { extractId: string }) {
  const [extract, setExtract] = useState<ProbateExtract | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchExtract(extractId)
      .then((result) => {
        if (cancelled) return;
        if ('error' in result) {
          setError(result.error);
        } else {
          setExtract(result.extract as ProbateExtract);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [extractId]);

  if (loading) {
    return (
      <div className="rounded border border-border p-4 text-muted-foreground text-sm">
        Loading the extract…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded border border-bad-line bg-bad-soft p-4 text-bad-ink text-sm">
        {error}
      </div>
    );
  }

  if (!extract) return null;

  return (
    <div className="space-y-4 rounded-lg border border-border bg-muted/50 p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-medium text-base">Extracted facts</h3>
        <div className="text-muted-foreground text-xs">
          Confidence: {Math.round(extract.confidence * 100)}%
          {extract.errorReason && (
            <span className="ml-2 text-bad-ink">· {extract.errorReason}</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Field
          label="Deceased name"
          value={extract.deceasedName?.value}
          citation={extract.deceasedName?.citation}
        />
        <Field
          label="Grant type"
          value={extract.grantType.replace(/_/g, ' ')}
        />
        <Field
          label="Date of death"
          value={extract.dateOfDeath?.value}
          citation={extract.dateOfDeath?.citation}
        />
        <Field
          label="Date of grant"
          value={extract.dateOfGrant?.value}
          citation={extract.dateOfGrant?.citation}
        />
        <Field
          label="Solicitor firm"
          value={extract.solicitorFirm?.value}
          citation={extract.solicitorFirm?.citation}
        />
        <Field
          label="IHT paid"
          value={
            extract.ihtPaidIndicator
              ? extract.ihtPaidIndicator.value
                ? 'Yes'
                : 'No'
              : null
          }
          citation={extract.ihtPaidIndicator?.citation}
        />
        <Field
          label="Estate gross"
          value={formatPence(extract.totalEstateGrossPence?.value)}
          citation={extract.totalEstateGrossPence?.citation}
        />
        <Field
          label="Estate net"
          value={formatPence(extract.totalEstateNetPence?.value)}
          citation={extract.totalEstateNetPence?.citation}
        />
      </div>

      <div>
        <h4 className="mb-2 font-medium text-muted-foreground text-sm">
          Executors ({extract.executors.length})
        </h4>
        {extract.executors.length === 0 ? (
          <p className="text-muted-foreground text-xs">None extracted.</p>
        ) : (
          <ul className="space-y-2">
            {extract.executors.map((e, i) => (
              <li key={i} className="rounded border border-border p-3">
                <div className="font-medium text-sm">{e.name}</div>
                {e.address && (
                  <div className="text-muted-foreground text-xs">
                    {e.address}
                  </div>
                )}
                <CitationChip citation={e.citation} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h4 className="mb-2 font-medium text-muted-foreground text-sm">
          Property addresses ({extract.propertyAddresses.length})
        </h4>
        {extract.propertyAddresses.length === 0 ? (
          <p className="text-muted-foreground text-xs">None extracted.</p>
        ) : (
          <ul className="space-y-2">
            {extract.propertyAddresses.map((p, i) => (
              <li key={i} className="rounded border border-border p-3">
                <div className="font-medium text-sm">{p.address}</div>
                {p.postcode && (
                  <div className="text-muted-foreground text-xs">
                    {p.postcode}
                  </div>
                )}
                <CitationChip citation={p.citation} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
