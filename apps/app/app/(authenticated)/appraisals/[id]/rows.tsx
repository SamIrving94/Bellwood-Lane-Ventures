import type { Appraisal, Bid, Risk, Sale } from '@/lib/appraisal';
import { aboutPounds, pounds } from '@/lib/money';
import {
  CalculatorIcon,
  GaugeIcon,
  HouseIcon,
  ScaleIcon,
  ShieldAlertIcon,
  TagsIcon,
  WrenchIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Facts } from '../../components/facts';
import { FoldRow } from '../../components/fold-row';
import { Panel, Section } from '../../components/page-frame';
import { Pill } from '../../components/tone';

/**
 * How the appraisal got to its answer, folded away. Each line says how that
 * part came out, and opens to show the rest. One with nothing in it is not
 * there at all.
 */

const count = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

export function Rows({ a }: { a: Appraisal }) {
  return (
    <Section title="How it got there">
      <Panel flush>
        <SoldRow a={a} />
        {a.risks.length > 0 && <RiskRow risks={a.risks} />}
        {a.bid && <BidRow worth={a.worth} bid={a.bid} />}
        <StateRow a={a} />
        {a.ours && <OursRow ours={a.ours} />}
        {a.sure && <SureRow sure={a.sure} />}
        <HomeRow a={a} />
      </Panel>
    </Section>
  );
}

const Small = ({ children }: { children: ReactNode }) => (
  <h3 className="font-semibold text-base">{children}</h3>
);

function List({ title, lines }: { title: string; lines: string[] }) {
  return lines.length === 0 ? null : (
    <div>
      <Small>{title}</Small>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {lines.map((words) => (
          <li key={words}>{words}</li>
        ))}
      </ul>
    </div>
  );
}

// ─── The homes it compared ────────────────────────────────────────────────

function Sold({ sale }: { sale: Sale }) {
  const about = [sale.day && `Sold ${sale.day}`, sale.size].filter(Boolean);
  return (
    <li className="border-t py-3 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 [overflow-wrap:anywhere]">{sale.address}</span>
        <span className="shrink-0 font-semibold tabular-nums">
          {pounds(sale.pence)}
        </span>
      </div>
      <p className="text-muted-foreground text-sm">{about.join(', ')}</p>
      {sale.best && (
        <Pill tone="good" className="mt-1">
          Most like this one
        </Pill>
      )}
      {sale.note && <p className="mt-1 text-sm">{sale.note}</p>}
    </li>
  );
}

function SoldRow({ a }: { a: Appraisal }) {
  const { compared, leftOut, average } = a;
  if (compared.length + leftOut.length === 0) {
    return null;
  }
  return (
    <FoldRow
      icon={TagsIcon}
      title="Homes it compared"
      status={`${count(compared.length, 'home')}${
        leftOut.length > 0 ? `, and ${leftOut.length} left out` : ''
      }`}
    >
      <div className="flex flex-col gap-5">
        {a.how && <p>{a.how}</p>}
        <ul>
          {compared.map((sale) => (
            <Sold key={`${sale.address}${sale.pence}`} sale={sale} />
          ))}
        </ul>
        {leftOut.length > 0 && (
          <div>
            <Small>Left out</Small>
            <ul className="mt-2">
              {leftOut.map((sale) => (
                <Sold key={`${sale.address}${sale.pence}`} sale={sale} />
              ))}
            </ul>
          </div>
        )}
        <p className="text-muted-foreground text-sm">
          {a.picked}
          {average
            ? ` The average in ${a.postcode} is ${aboutPounds(average)}.`
            : ''}
        </p>
      </div>
    </FoldRow>
  );
}

// ─── What could go wrong ──────────────────────────────────────────────────

const quietRisk = (risk: Risk) => risk.tone === 'good' && !risk.stops;

/** "Flooding: quite high. The other 5 are low." */
function risksInWords(risks: Risk[]): string {
  const loud = risks.filter((risk) => !quietRisk(risk));
  const quiet = risks.length - loud.length;
  if (loud.length === 0) {
    return 'All low';
  }
  const names = loud.map((r) => `${r.name}: ${r.word.toLowerCase()}`);
  return `${names.join('. ')}.${quiet > 0 ? ` The other ${quiet} are low.` : ''}`;
}

function RiskRow({ risks }: { risks: Risk[] }) {
  return (
    <FoldRow
      icon={ShieldAlertIcon}
      title="What could go wrong"
      status={risksInWords(risks)}
      look={risks.some((risk) => risk.stops)}
    >
      <ul>
        {risks.map((risk) => (
          <li
            key={risk.name}
            className="border-t py-3 first:border-t-0 first:pt-0"
          >
            <div className="flex items-center justify-between gap-4">
              <Small>{risk.name}</Small>
              <Pill tone={risk.tone}>{risk.word}</Pill>
            </div>
            {risk.note && <p className="mt-0.5">{risk.note}</p>}
            {risk.stops && (
              <p className="mt-0.5 font-medium text-warn-ink">
                Settle this before you bid.
              </p>
            )}
          </li>
        ))}
      </ul>
    </FoldRow>
  );
}

// ─── The sums ─────────────────────────────────────────────────────────────

function BidRow({ worth, bid }: { worth: number; bid: Bid }) {
  const line = 'flex items-baseline justify-between gap-4 border-t py-2.5';
  return (
    <FoldRow
      icon={CalculatorIcon}
      title="The most to bid"
      status={
        bid.allOff === null
          ? aboutPounds(bid.most)
          : `${bid.allOff}% under what it is worth`
      }
    >
      <ul className="tabular-nums">
        <li className={`${line} border-t-0 pt-0`}>
          Worth about
          <span className="font-semibold">{aboutPounds(worth)}</span>
        </li>
        {bid.off.map((step) => (
          <li key={step.label} className={line}>
            <span className="min-w-0">
              {step.label}
              {step.why && (
                <span className="block text-muted-foreground text-sm">
                  {step.why}
                </span>
              )}
            </span>
            <span className="shrink-0">{step.percent}% off</span>
          </li>
        ))}
        <li className={`${line} font-semibold`}>
          Do not go over
          <span>{aboutPounds(bid.most)}</span>
        </li>
      </ul>
    </FoldRow>
  );
}

// ─── The home itself ──────────────────────────────────────────────────────

function StateRow({ a: { good, watch, unchecked } }: { a: Appraisal }) {
  if (good.length + watch.length + unchecked.length === 0) {
    return null;
  }
  const things = [
    watch.length > 0 && `${count(watch.length, 'thing')} to look out for`,
    unchecked.length > 0 && `${unchecked.length} not checked`,
  ].filter(Boolean);
  return (
    <FoldRow
      icon={WrenchIcon}
      title="The state it is in"
      status={things.join(', ') || 'Nothing to worry about'}
    >
      <div className="flex flex-col gap-4">
        <List title="Look out for" lines={watch} />
        <List title="Nobody has checked" lines={unchecked} />
        <List title="In its favour" lines={good} />
      </div>
    </FoldRow>
  );
}

function OursRow({ ours }: { ours: NonNullable<Appraisal['ours']> }) {
  return (
    <FoldRow
      icon={ScaleIcon}
      title="Beside our own valuation"
      status={`Ours says ${aboutPounds(ours.figure)}. ${ours.words}`}
    >
      <p>{ours.why ?? 'It did not say why.'}</p>
    </FoldRow>
  );
}

function SureRow({ sure }: { sure: NonNullable<Appraisal['sure']> }) {
  return (
    <FoldRow
      icon={GaugeIcon}
      title="How sure it is"
      status={`${sure.word}${
        sure.within ? `. It could be ${Math.round(sure.within)}% out` : ''
      }`}
    >
      {sure.surer.length > 0 ? (
        <List title="What would make it surer" lines={sure.surer} />
      ) : (
        <p>It did not say what would make it surer.</p>
      )}
    </FoldRow>
  );
}

function HomeRow({ a: { facts, work } }: { a: Appraisal }) {
  if (facts.length + work.length === 0) {
    return null;
  }
  return (
    <FoldRow
      icon={HouseIcon}
      title="About the home"
      status={
        facts.map((f) => f.value).join(', ') || 'What has been done to it'
      }
    >
      <div className="flex flex-col gap-5">
        <Facts facts={facts} />
        <List title="Work already done" lines={work} />
      </div>
    </FoldRow>
  );
}
