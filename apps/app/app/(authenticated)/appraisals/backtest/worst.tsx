import {
  type WorstMissesView,
  countLine,
  patternLabel,
  readMessage,
} from '@/lib/worst-misses-view';
import type { ReactNode } from 'react';
import { FoldRow } from '../../components/fold-row';
import { Nothing } from '../../components/nothing';
import { Panel } from '../../components/page-frame';
import { percent } from './groups';
import { Sold, type SoldHome } from './sold';

/**
 * The worst tenth of the checked valuations, and what they share. Code does
 * every count. The AI only points at a pattern and writes the words, and one
 * that does not hold up when counted is never stored. Nothing here changes
 * how a home is valued.
 */
export function Worst({
  view,
  homes,
}: { view: WorstMissesView | null; homes: Map<string, SoldHome> }) {
  if (!view) {
    return <Nothing title="They show after the next monthly check." />;
  }
  if (!view.enough) {
    return (
      <Nothing
        title="Too few sales to say yet."
        hint={`It takes ${view.need} sales before the worst ones say anything. There ${view.n === 1 ? 'is' : 'are'} ${view.n} so far.`}
      />
    );
  }
  return (
    <Panel flush>
      <div className="p-5">
        <p>
          The {view.worstN} worst of {view.n}. Each was{' '}
          {percent(view.thresholdAbsErr)} out or more: {view.overCount} too high
          and {view.underCount} too low.
        </p>
      </div>
      <div className="border-t">
        <FoldRow title="What they share" status={shares(view.patterns.length)}>
          <Pairs
            empty="Nothing is clearly more common among the worst."
            pairs={view.patterns.map((p) => ({
              title: patternLabel(p.where),
              words: countLine(p, view.worstN),
            }))}
          />
        </FoldRow>
        <FoldRow
          title="What the AI makes of it"
          status="A guess to test, not a finding"
        >
          <Read view={view} />
        </FoldRow>
        <FoldRow title="Each one" status={`${view.misses.length} homes`}>
          <ul>
            {view.misses.map((m) => {
              const home = homes.get(m.snapshotId);
              return home ? (
                <Sold key={m.ref} home={home} label={m.ref} />
              ) : (
                <li key={m.ref} className="border-t py-3 first:border-t-0">
                  {m.ref}: this valuation is no longer kept.
                </li>
              );
            })}
          </ul>
        </FoldRow>
      </div>
    </Panel>
  );
}

const shares = (n: number) =>
  n === 0 ? 'Nothing stands out' : `${n} ${n === 1 ? 'thing' : 'things'}`;

function Pairs({
  pairs,
  empty,
}: { pairs: { title: string; words: ReactNode }[]; empty: string }) {
  return pairs.length === 0 ? (
    <p>{empty}</p>
  ) : (
    <ul className="flex flex-col gap-3">
      {pairs.map((p) => (
        <li key={p.title}>
          <p className="font-semibold">{p.title}</p>
          <p className="text-muted-foreground text-sm">{p.words}</p>
        </li>
      ))}
    </ul>
  );
}

function Read({ view }: { view: WorstMissesView & { enough: true } }) {
  const { notes, proposed, droppedCount, status } = view.read;
  const message = readMessage(view);
  return (
    <div className="flex flex-col gap-4">
      {message && <p>{message}</p>}
      {notes.map((note) => (
        <div key={note.title}>
          <h3 className="font-semibold text-base">{note.title}</h3>
          <p className="text-muted-foreground text-sm">
            {patternLabel(note.count.where)}.{' '}
            {countLine(note.count, view.worstN)}
          </p>
          <p className="mt-1.5">{note.reading}</p>
          {note.test && (
            <p className="mt-1.5">
              <span className="font-semibold">Test first: </span>
              {note.test}
            </p>
          )}
        </div>
      ))}
      <p className="text-muted-foreground text-sm">
        The AI picks a pattern and writes the words. The app does the counting.
        {status === 'done' && droppedCount > 0 && !message
          ? ` ${droppedCount} of its ${proposed} did not hold up when counted, so they are not shown.`
          : ''}
      </p>
    </div>
  );
}
