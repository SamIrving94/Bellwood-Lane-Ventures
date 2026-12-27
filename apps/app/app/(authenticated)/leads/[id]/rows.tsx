import {
  agentsOf,
  areaFacts,
  cameFrom,
  homeFacts,
  homeLine,
  listingSays,
  lookUpLinks,
  scoreWhy,
  strugglingNearby,
} from '@/lib/scout-facts';
import type { Linked } from '@/lib/scout-linked';
import {
  type Levers,
  profitLine,
  startingPlan,
  sumsFor,
  worksOf,
} from '@/lib/scout-profit';
import { VERDICTS, bag } from '@/lib/scout-words';
import {
  type HomeWorth,
  type Sold,
  bySize,
  soldInPostcode,
  soldNearby,
} from '@/lib/scout-worth';
import { together } from '@/lib/words';
import type { ScoutLead } from '@repo/database/generated/client';
import { cn } from '@repo/design-system/lib/utils';
import {
  CalculatorIcon,
  FileTextIcon,
  GaugeIcon,
  HouseIcon,
  LinkIcon,
  MapIcon,
  MapPinnedIcon,
  RadarIcon,
  SearchIcon,
  StarIcon,
  TagsIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Facts } from '../../components/facts';
import { FoldRow } from '../../components/fold-row';
import { OutsideLink } from '../../components/outside-link';
import { Panel, Section } from '../../components/page-frame';
import { RateForm, VIEWS } from '../../components/rate-form';
import { ShowMore } from '../../components/show-more';
import { Profit } from './profit';
import { SOLD_ROW } from './worth';

/**
 * The rest of what we know about a scouted home, folded away: one line each
 * that says the answer, and opens to show the rest. A row with nothing in it
 * is not there at all.
 */

const count = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

const Small = ({ children }: { children: ReactNode }) => (
  <h4 className="font-semibold text-base">{children}</h4>
);

// ─── Why it got its score ─────────────────────────────────────────────────

const signed = (points: number) => (points > 0 ? `+${points}` : `${points}`);

function Points({
  title,
  lines,
  good,
}: {
  title: string;
  lines: { label: string; points: number }[];
  good: boolean;
}) {
  return lines.length === 0 ? null : (
    <div>
      <Small>{title}</Small>
      <ul className="mt-1.5 flex flex-col gap-1.5 text-sm">
        {lines.map((l) => (
          <li key={l.label} className="flex items-baseline gap-3">
            <span
              className={cn(
                'w-9 shrink-0 text-right font-semibold tabular-nums',
                good ? 'text-good-ink' : 'text-bad-ink'
              )}
            >
              {signed(l.points)}
            </span>
            <span className="min-w-0 [overflow-wrap:anywhere]">{l.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ScoreRow({ home }: { home: ScoutLead }) {
  const why = scoreWhy(home.rawPayload);
  const word = VERDICTS[home.verdict]?.word ?? home.verdict;
  if (!(why.summary || why.up.length > 0 || why.down.length > 0)) {
    return null;
  }
  return (
    <FoldRow
      id="score"
      icon={GaugeIcon}
      title={`Why it scored ${home.leadScore}`}
      status={why.biggest ? `${word}. Mostly: ${why.biggest}` : word}
    >
      <div className="flex flex-col gap-5">
        {why.summary && <p className="max-w-prose">{why.summary}</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Points title="What helps" lines={why.up} good />
          <Points
            title="What counts against it"
            lines={why.down}
            good={false}
          />
        </div>
        {why.parts.length > 0 && (
          <dl className="flex flex-col gap-2.5 text-sm">
            {why.parts.map((part) => (
              <div key={part.title}>
                <div className="flex justify-between gap-3">
                  <dt>{part.title}</dt>
                  <dd className="tabular-nums">
                    {part.most === null
                      ? signed(part.got)
                      : `${part.got} out of ${part.most}`}
                  </dd>
                </div>
                {part.most !== null && (
                  <span
                    aria-hidden
                    className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted"
                  >
                    <span
                      className="block h-full rounded-full bg-good"
                      style={{
                        width: `${Math.min(100, Math.max(0, (part.got / part.most) * 100))}%`,
                      }}
                    />
                  </span>
                )}
              </div>
            ))}
          </dl>
        )}
        {why.guess && (
          <p className="text-muted-foreground text-sm">
            The money part is a guess until somebody works out what it is worth.
          </p>
        )}
        {why.missing.length > 0 && (
          <p className="text-muted-foreground text-sm">
            Not known: {why.missing.join(', ')}.
          </p>
        )}
      </div>
    </FoldRow>
  );
}

// ─── What the listing says ────────────────────────────────────────────────

function ListingRow({ home }: { home: ScoutLead }) {
  const { words, prime } = listingSays(home.rawPayload);
  if (!(words || prime)) {
    return null;
  }
  return (
    <FoldRow
      id="listing"
      icon={FileTextIcon}
      title="What the listing says"
      status={
        prime?.holds
          ? 'Could be one for our own book'
          : "The estate agent's words, not ours"
      }
    >
      <div className="flex max-w-prose flex-col gap-4">
        {prime && (
          <div>
            <Small>
              {prime.holds
                ? 'Could be one for our own book'
                : 'Is it one for our own book?'}
            </Small>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {prime.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
        {words && (
          <blockquote className="whitespace-pre-line border-l-2 pl-4 [overflow-wrap:anywhere]">
            {words}
          </blockquote>
        )}
      </div>
    </FoldRow>
  );
}

// ─── What we could make ───────────────────────────────────────────────────

function ProfitRow({
  home,
  figure,
  levers,
}: { home: ScoutLead; figure: number; levers: Levers }) {
  const start = startingPlan(home.rawPayload, figure, levers);
  return (
    <FoldRow
      id="profit"
      icon={CalculatorIcon}
      title="What we could make"
      status={profitLine(sumsFor(start, levers))}
    >
      <Profit
        // A new figure starts the sums again.
        key={figure}
        start={start}
        levers={levers}
        works={worksOf(home.rawPayload)}
      />
    </FoldRow>
  );
}

// ─── Homes sold nearby ────────────────────────────────────────────────────

const SOLD_FIRST = 6;

function SoldHome({ sold }: { sold: Sold }) {
  return (
    <li className="border-t py-3 first:border-t-0">
      <div className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {sold.href ? (
            <a
              href={sold.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-link underline underline-offset-4"
            >
              {sold.address}
            </a>
          ) : (
            sold.address
          )}
        </span>
        <span className="shrink-0 font-semibold tabular-nums">
          {sold.price}
        </span>
      </div>
      <div className="flex justify-between gap-4 text-muted-foreground text-sm">
        <span>{together(sold.about)}</span>
        {sold.today && (
          <span className="shrink-0 tabular-nums">{sold.today} today</span>
        )}
      </div>
    </li>
  );
}

function SoldRow({ home }: { home: ScoutLead }) {
  const near = soldNearby(home.rawPayload);
  const sold = near.length > 0 ? near : soldInPostcode(home.rawPayload);
  if (sold.length === 0) {
    return null;
  }
  const size = near.length > 0 ? bySize(home.rawPayload) : [];
  return (
    <FoldRow
      id={SOLD_ROW}
      icon={TagsIcon}
      title="Homes sold nearby"
      status={
        near.length > 0
          ? `${count(near.length, 'home')} we compared it with`
          : `${count(sold.length, 'sale')} in ${home.postcode}`
      }
    >
      <div className="flex flex-col gap-5">
        <ShowMore first={SOLD_FIRST} what="homes">
          {sold.map((s) => (
            <SoldHome key={`${s.address}${s.about}${s.price}`} sold={s} />
          ))}
        </ShowMore>
        {size.length > 0 && (
          <div className="max-w-prose">
            <Small>By its size</Small>
            {size.map((words) => (
              <p key={words} className="mt-1 text-sm">
                {words}
              </p>
            ))}
          </div>
        )}
      </div>
    </FoldRow>
  );
}

// ─── The home and the area ────────────────────────────────────────────────

function HomeRow({ home }: { home: ScoutLead }) {
  const facts = homeFacts(home.rawPayload);
  return facts.length === 0 ? null : (
    <FoldRow
      id="home"
      icon={HouseIcon}
      title="The home"
      look={facts.some((f) => f.warn)}
      status={homeLine(facts)}
    >
      <Facts facts={facts} />
    </FoldRow>
  );
}

function AreaRow({ home }: { home: ScoutLead }) {
  const facts = areaFacts(home.rawPayload, home.marketTrend);
  const others = strugglingNearby(home.rawPayload);
  const agents = agentsOf(home.rawPayload);
  if (facts.length === 0 && !others && agents.length === 0) {
    return null;
  }
  return (
    <FoldRow
      id="area"
      icon={MapPinnedIcon}
      title="The area"
      status={
        [
          facts.find((f) => f.label === 'Prices here')?.value &&
            `Prices are ${facts.find((f) => f.label === 'Prices here')?.value.toLowerCase()}`,
          others && `${count(others.homes.length, 'other')} struggling to sell`,
        ]
          .filter(Boolean)
          .join(', ') || undefined
      }
    >
      <div className="flex flex-col gap-6">
        {facts.length > 0 && <Facts facts={facts} />}
        {others && (
          <div>
            <Small>Others struggling to sell</Small>
            <p className="mt-0.5 text-muted-foreground text-sm">
              {others.words}
            </p>
            <ul className="mt-1">
              {others.homes.map((h) => (
                <li
                  key={`${h.address}${h.about}`}
                  className="border-t py-2.5 first:border-t-0"
                >
                  {h.href ? (
                    <a
                      href={h.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-link underline underline-offset-4"
                    >
                      {h.address}
                    </a>
                  ) : (
                    h.address
                  )}
                  <span className="block text-muted-foreground text-sm">
                    {together(h.about)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {agents.length > 0 && (
          <div>
            <Small>Busiest estate agents here</Small>
            <ul className="mt-1">
              {agents.map((a) => (
                <li
                  key={a.name}
                  className="flex flex-wrap items-center justify-between gap-x-4 border-t py-2.5 first:border-t-0"
                >
                  <span className="min-w-0">
                    {a.link ? (
                      <a
                        href={a.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-link underline underline-offset-4"
                      >
                        {a.name}
                      </a>
                    ) : (
                      a.name
                    )}
                    {a.about && (
                      <span className="block text-muted-foreground text-sm">
                        {together(a.about)}
                      </span>
                    )}
                  </span>
                  {a.phone && (
                    <a
                      href={`tel:${a.phone.replace(/[^\d+]/g, '')}`}
                      className="-my-2.5 py-2.5 font-medium text-link tabular-nums"
                    >
                      {a.phone}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </FoldRow>
  );
}

function MapRow({ home, address }: { home: ScoutLead; address: string }) {
  // PropertyData gives these as words or as numbers, depending on the list.
  const { lat, lng } = bag(bag(home.rawPayload).propertyData);
  const at = [lat, lng].map(Number);
  return !(lat && lng) || at.some(Number.isNaN) ? null : (
    <FoldRow id="map" icon={MapIcon} title="On the map">
      <iframe
        title={`Map of ${address}`}
        src={`https://www.google.com/maps?q=${at.join(',')}&z=17&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="h-80 w-full rounded-xl border"
      />
    </FoldRow>
  );
}

function LinkedRow({ linked }: { linked: Linked[] }) {
  return linked.length === 0 ? null : (
    <FoldRow
      id="linked"
      icon={LinkIcon}
      title="Linked to"
      status={`${linked[0].how}: ${linked[0].name}`}
    >
      <Facts
        facts={linked.map((l) => ({
          label: l.how,
          value: l.name,
          ...(l.from && { note: `From ${l.from}` }),
        }))}
      />
    </FoldRow>
  );
}

// ─── All of them ──────────────────────────────────────────────────────────

export function Rows({
  home,
  address,
  worth,
  levers,
  linked,
  last,
}: {
  home: ScoutLead;
  address: string;
  worth: HomeWorth;
  levers: Levers;
  linked: Linked[];
  last: { rating: number; notes: string | null } | null;
}) {
  const raw = bag(home.rawPayload);
  return (
    <Section title="More about it">
      <Panel flush>
        {worth.kind === 'valued' && (
          <ProfitRow home={home} figure={worth.figure} levers={levers} />
        )}
        <SoldRow home={home} />
        <ScoreRow home={home} />
        <ListingRow home={home} />
        <HomeRow home={home} />
        <AreaRow home={home} />
        <MapRow home={home} address={address} />
        <LinkedRow linked={linked} />
        <FoldRow
          id="look-up"
          icon={SearchIcon}
          title="Look it up"
          status="Rightmove, Zoopla, Google and more"
        >
          <div className="-ml-2 flex flex-wrap gap-x-3">
            {lookUpLinks(address, home.postcode).map((l) => (
              <OutsideLink key={l.title} href={l.href}>
                {l.title}
              </OutsideLink>
            ))}
          </div>
        </FoldRow>
        <FoldRow
          id="rate"
          icon={StarIcon}
          title="Did Kept score it right?"
          status={
            last
              ? `You gave it ${last.rating} out of 5`
              : 'Kept learns from this'
          }
        >
          <RateForm
            targetType="scout_lead"
            targetId={home.id}
            question="How good was the score?"
            context={{
              scorerScore: home.leadScore,
              scorerVerdict: home.verdict,
              source: home.source,
              listingType: bag(raw.propertyData).listingType ?? null,
              scoreFactors: raw.scoreFactors ?? [],
              scoreBreakdown: raw.scoreBreakdown ?? null,
              postcode: home.postcode,
              scoredAt: new Date().toISOString(),
            }}
            corrections={[
              {
                key: 'leadScore',
                label: 'The score should be',
                type: 'number',
                now: home.leadScore,
              },
              {
                key: 'verdict',
                label: 'Your view',
                type: 'choice',
                now: home.verdict,
                choices: VIEWS,
              },
            ]}
            last={last}
          />
        </FoldRow>
        <FoldRow
          id="from"
          icon={RadarIcon}
          title="Where this came from"
          status={cameFrom(home)[0].value}
        >
          <Facts facts={cameFrom(home)} />
        </FoldRow>
      </Panel>
    </Section>
  );
}
