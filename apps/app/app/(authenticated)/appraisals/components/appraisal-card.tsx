import Link from 'next/link';
import type { AppraisalMetadata, Comparable, EnvironmentalRisk } from './types';

type Props = {
  actionId: string;
  createdAt: Date;
  priority: string;
  title: string;
  metadata: unknown;
};

function poundsDisplay(pence: number): string {
  return `£${Math.round(pence / 100).toLocaleString('en-GB')}`;
}

const VERDICT_STYLE: Record<string, string> = {
  bid: 'bg-good-tint text-good-ink',
  walk: 'bg-bad-tint text-bad-ink',
  bid_with_caveats: 'bg-warn-tint text-warn-ink',
  further_investigation: 'bg-muted/70 text-foreground',
};

const RISK_RATING_STYLE: Record<string, string> = {
  high: 'bg-bad-tint text-bad-ink border-bad-line',
  'medium-high': 'bg-warn-tint text-warn-ink border-warn-line',
  medium: 'bg-warn-soft text-warn-ink border-warn-line',
  'medium-low': 'bg-good-soft text-good-ink border-good-line',
  low: 'bg-good-tint text-good-ink border-good-line',
};

const RISK_LABEL: Record<EnvironmentalRisk['risk'], string> = {
  coal_mining: 'Coal mining',
  radon: 'Radon',
  flood: 'Flood',
  knotweed: 'Knotweed',
  noise: 'Noise',
  construction: 'Construction',
};

export function AppraisalCard({
  actionId,
  createdAt,
  priority,
  title,
  metadata,
}: Props) {
  const meta = metadata as AppraisalMetadata | null;
  const ap = meta?.appraisal;

  if (!ap) {
    return (
      <div className="rounded-lg border border-bad-line bg-bad-soft p-4 text-bad-ink text-sm">
        Action {actionId} has no appraisal payload — try regenerating.
      </div>
    );
  }

  const verdictClass =
    VERDICT_STYLE[ap.recommendation.verdict] ?? 'bg-muted/70';

  return (
    <article className="overflow-hidden rounded-lg border border-border bg-card">
      {/* Header banner */}
      <header
        data-tour="appraisal-header"
        className="border-border border-b bg-muted/50 p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-medium text-muted-foreground text-sm">
              <span
                className={`rounded px-2 py-0.5 font-semibold ${verdictClass}`}
              >
                {ap.recommendation.verdict.replace(/_/g, ' ')}
              </span>
              <span>{ap.property.propertyTypeDescribed}</span>
              <span>·</span>
              <span>
                Created {createdAt.toISOString().slice(0, 16).replace('T', ' ')}
              </span>
              <span>·</span>
              <span>Priority: {priority}</span>
            </div>
            <h2 className="font-semibold text-lg">
              {ap.property.address}, {ap.property.postcode}
            </h2>
            <p className="text-muted-foreground text-sm">
              {ap.recommendation.headline}
            </p>
          </div>
          <div
            data-tour="appraisal-arv"
            className="space-y-1 text-right text-sm"
          >
            <div className="font-medium text-muted-foreground text-sm">
              ARV (point)
            </div>
            <div className="font-semibold text-xl tabular-nums">
              {poundsDisplay(ap.arv.pointEstimatePence)}
            </div>
            <div className="text-muted-foreground text-xs">
              80% CI {poundsDisplay(ap.arv.ci80LowPence)}–
              {poundsDisplay(ap.arv.ci80HighPence)}
            </div>
            {ap.bidCap && (
              <div className="mt-2 rounded bg-foreground px-2 py-1 font-semibold text-background text-sm">
                Hard cap {poundsDisplay(ap.bidCap.hardCapPence)}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2">
        {/* §1 Property */}
        <Section title="Property">
          <Field label="Type" value={ap.property.propertyTypeDescribed} />
          {ap.property.floorAreaSqm && (
            <Field
              label="Floor area"
              value={`${ap.property.floorAreaSqm} m²`}
            />
          )}
          {ap.property.epcRating && (
            <Field label="EPC" value={ap.property.epcRating} />
          )}
          {ap.property.councilTaxBand && (
            <Field label="Council tax" value={ap.property.councilTaxBand} />
          )}
          {ap.property.refurbishmentSignals.length > 0 && (
            <div className="mt-2">
              <div className="font-medium text-muted-foreground text-sm">
                Refurbishment signals
              </div>
              <ul className="mt-1 list-disc pl-5 text-muted-foreground text-sm">
                {ap.property.refurbishmentSignals.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        {/* §3 ARV */}
        <Section title="ARV">
          <Field
            label="Point estimate"
            value={poundsDisplay(ap.arv.pointEstimatePence)}
          />
          <Field
            label="50% CI"
            value={`${poundsDisplay(ap.arv.ci50LowPence)} – ${poundsDisplay(ap.arv.ci50HighPence)}`}
          />
          <Field
            label="80% CI"
            value={`${poundsDisplay(ap.arv.ci80LowPence)} – ${poundsDisplay(ap.arv.ci80HighPence)}`}
          />
          <p className="mt-2 text-muted-foreground text-sm">
            {ap.arv.reasoning}
          </p>
          {ap.avmCrossCheck &&
            ap.avmCrossCheck.verdict !== 'no_avm' &&
            ap.avmCrossCheck.avmPointEstimatePence != null && (
              <div className="mt-3 border-border border-t pt-3">
                <p className="mb-1 font-semibold text-muted-foreground text-sm">
                  vs in-house AVM
                </p>
                <Field
                  label="AVM point estimate"
                  value={poundsDisplay(ap.avmCrossCheck.avmPointEstimatePence)}
                />
                <Field
                  label="Verdict"
                  value={`${ap.avmCrossCheck.verdict.replace(/_/g, ' ')}${
                    ap.avmCrossCheck.deltaPercent != null
                      ? ` (${ap.avmCrossCheck.deltaPercent > 0 ? '+' : ''}${ap.avmCrossCheck.deltaPercent.toFixed(1)}%)`
                      : ''
                  }`}
                />
                <p className="mt-2 text-muted-foreground text-sm">
                  {ap.avmCrossCheck.reasoning}
                </p>
              </div>
            )}
        </Section>

        {/* §2 Comparables */}
        <div data-tour="appraisal-comparables" className="md:col-span-2">
          <Section title="Comparables">
            <p className="mb-2 text-muted-foreground text-xs">
              {ap.comparables.methodology}
              {ap.comparables.postcodeAvgPence && (
                <span>
                  {' '}
                  Postcode avg{' '}
                  <strong>
                    {poundsDisplay(ap.comparables.postcodeAvgPence)}
                  </strong>
                  .
                </span>
              )}
            </p>
            <ComparablesTable rows={ap.comparables.selected} />
          </Section>
        </div>

        {/* §5 Environmental */}
        <div data-tour="appraisal-environment" className="md:col-span-2">
          <Section title="Environmental risk">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {ap.environment.map((risk, i) => (
                <div
                  key={i}
                  className={`rounded border p-3 text-sm ${RISK_RATING_STYLE[risk.rating] ?? 'border-border'}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      {RISK_LABEL[risk.risk] ?? risk.risk}
                    </span>
                    <span className="font-medium text-sm">
                      {risk.rating}
                      {risk.material && ' · MATERIAL'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs">{risk.notes}</p>
                </div>
              ))}
            </div>
          </Section>
        </div>

        {/* §4 Condition */}
        <Section title="Condition flags">
          <FlagList
            label="Green"
            items={ap.condition.greenFlags}
            tone="emerald"
          />
          <FlagList
            label="Amber"
            items={ap.condition.amberFlags}
            tone="amber"
          />
          <FlagList
            label="Unverified"
            items={ap.condition.unverified}
            tone="slate"
          />
        </Section>

        {/* §6 Bid cap */}
        {ap.bidCap && (
          <Section title="Risk-adjusted bid cap">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground text-xs">
                <tr>
                  <th className="py-1">Line</th>
                  <th className="py-1 text-right">% off ARV</th>
                </tr>
              </thead>
              <tbody>
                {ap.bidCap.discountStack.map((line, i) => (
                  <tr key={i} className="border-border border-t">
                    <td className="py-1">
                      <div>{line.label}</div>
                      <div className="text-muted-foreground text-xs">
                        {line.reasoning}
                      </div>
                    </td>
                    <td className="py-1 text-right tabular-nums">
                      −{line.percent}%
                    </td>
                  </tr>
                ))}
                <tr className="border-border border-t font-semibold">
                  <td className="py-2">Total deduction</td>
                  <td className="py-2 text-right tabular-nums">
                    −{ap.bidCap.totalDeductionPercent}%
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="mt-3 rounded bg-muted/40 p-3 text-sm">
              <div>
                <strong>Hard cap:</strong>{' '}
                {poundsDisplay(ap.bidCap.hardCapPence)}
              </div>
              <div>
                <strong>Soft target:</strong>{' '}
                {poundsDisplay(ap.bidCap.softTargetPence)}
              </div>
              {ap.bidCap.probabilityOfWinningPercent !== null && (
                <div>
                  <strong>Probability of winning under cap:</strong>{' '}
                  {ap.bidCap.probabilityOfWinningPercent}%
                </div>
              )}
            </div>
          </Section>
        )}

        {/* §8 Pre-actions */}
        <Section title="Pre-action checklist">
          {ap.preAuctionActions.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              No pre-actions identified.
            </p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {ap.preAuctionActions.map((act, i) => (
                <li key={i} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    disabled
                    className="mt-1"
                    aria-label="action"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      {act.blocking && (
                        <span className="rounded bg-bad-tint px-1.5 py-0.5 text-bad-ink text-xs">
                          blocking
                        </span>
                      )}
                      <span>{act.action}</span>
                    </div>
                    {act.deadline && (
                      <div className="text-muted-foreground text-xs">
                        by {act.deadline}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {/* §9 Confidence + escalations */}
        <div data-tour="appraisal-escalations">
          <Section title="Confidence">
            <Field
              label="Estimated error"
              value={`±${ap.confidence.estimatedErrorPercent.toFixed(1)}%`}
            />
            <Field label="Level" value={ap.confidence.level} />
            {ap.confidence.drivers.length > 0 && (
              <div className="mt-2">
                <div className="font-medium text-muted-foreground text-sm">
                  Drivers
                </div>
                <ul className="mt-1 list-disc pl-5 text-muted-foreground text-sm">
                  {ap.confidence.drivers.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}
            {ap.escalations.length > 0 && (
              <div className="mt-3 rounded border border-bad-line bg-bad-soft p-2 text-sm">
                <div className="font-semibold text-bad-ink text-sm">
                  Escalations
                </div>
                <ul className="mt-1 list-disc pl-5 text-bad-ink">
                  {ap.escalations.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
          </Section>
        </div>
      </div>

      {/* Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-border border-t bg-muted/50 px-5 py-3 text-muted-foreground text-xs">
        <div className="flex items-center gap-3">
          {meta?.listingUrl && (
            <a
              href={meta.listingUrl}
              target="_blank"
              rel="noreferrer"
              className="underline-offset-2 hover:underline"
            >
              Listing
            </a>
          )}
          {meta?.kind === 'lead' && meta.entityId && (
            <Link
              href={`/leads/${meta.entityId}`}
              className="underline-offset-2 hover:underline"
            >
              View lead
            </Link>
          )}
          <Link href="/actions" className="underline-offset-2 hover:underline">
            Action centre
          </Link>
        </div>
        <span>Action {actionId.slice(0, 10)}…</span>
      </footer>
    </article>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Sub-components
// ───────────────────────────────────────────────────────────────────────────

function Section({
  title,
  children,
}: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded border border-border p-4">
      <h3 className="mb-3 font-semibold text-muted-foreground text-sm">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Field({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

function FlagList({
  label,
  items,
  tone,
}: {
  label: string;
  items: string[];
  tone: 'emerald' | 'amber' | 'slate';
}) {
  const accent =
    tone === 'emerald'
      ? 'text-good-ink'
      : tone === 'amber'
        ? 'text-warn-ink'
        : 'text-muted-foreground';
  if (items.length === 0) return null;
  return (
    <div className="mt-2">
      <div className={`font-medium text-sm ${accent}`}>{label}</div>
      <ul className="mt-1 list-disc pl-5 text-muted-foreground text-sm">
        {items.map((it, i) => (
          <li key={i}>{it}</li>
        ))}
      </ul>
    </div>
  );
}

function ComparablesTable({ rows }: { rows: Comparable[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground text-xs">No comparables returned.</p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead className="text-left text-muted-foreground text-xs">
          <tr>
            <th className="py-1 pr-3">Address</th>
            <th className="py-1 pr-3">Date</th>
            <th className="py-1 pr-3 text-right">Price</th>
            <th className="py-1 pr-3 text-right">£/m²</th>
            <th className="py-1">Notes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c, i) => (
            <tr
              key={i}
              className={`border-border border-t ${
                c.excluded ? 'opacity-50' : ''
              } ${c.cleanestMatch ? 'bg-good-soft' : ''}`}
            >
              <td className="py-1 pr-3">
                {c.cleanestMatch && (
                  <span className="mr-1 rounded bg-good-tint px-1 text-xs">
                    BEST
                  </span>
                )}
                {c.excluded && (
                  <span className="mr-1 rounded bg-bad-tint px-1 text-xs">
                    OUT
                  </span>
                )}
                {c.address}
              </td>
              <td className="whitespace-nowrap py-1 pr-3">{c.saleDate}</td>
              <td className="py-1 pr-3 text-right tabular-nums">
                {poundsDisplay(c.pricePence)}
              </td>
              <td className="py-1 pr-3 text-right text-xs tabular-nums">
                {c.pricePerSqm
                  ? `£${c.pricePerSqm.toLocaleString('en-GB')}`
                  : '—'}
              </td>
              <td className="py-1 text-muted-foreground text-xs">
                {c.excluded && c.exclusionReason
                  ? `Excluded: ${c.exclusionReason}`
                  : c.notes}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
