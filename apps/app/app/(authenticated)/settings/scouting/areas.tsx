'use client';

import { ukOn } from '@/lib/uk-time';
import { LoaderCircleIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useConfirm } from '../../components/confirm';
import { FoldRow } from '../../components/fold-row';
import { openPage } from '../../components/layers';
import { thenLookAgain } from '../../components/look-again';
import { tell, tryingAgain } from '../../components/notice';
import { Panel, Section } from '../../components/page-frame';
import { sayNotSaved, tried, useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { SwitchRow } from '../../components/switch-row';
import { AddArea } from './add-area';
import type { Place } from './area-search';
import {
  type Area,
  type AreaLeadStats,
  addArea,
  addAreaFromSuggestion,
  clearAllLeads,
  putAreaBack,
  reProbeArea,
  removeArea,
  setAreaTrack,
  widenArea,
} from './areas-actions';
import { sendScout, useScoutOut } from './run-scout';

/** How far out it looks at first, and how much further each time. */
const WIDEST_MILES = 10;
const STEP_MILES = 1.5;

const homes = (n: number) => `${n} ${n === 1 ? 'home' : 'homes'}`;

/** "12 homes to pick from", or why we do not know. */
const seen = (area: Area) => {
  if (!area.lastProbe) {
    return 'Not checked yet';
  }
  if (area.lastProbe.error) {
    return 'The last check did not work';
  }
  return area.lastProbe.listingCount
    ? `${homes(area.lastProbe.listingCount)} to pick from`
    : 'Nothing there when we last checked';
};

const addedWords = (area: Area) => {
  if (area.lastProbe?.error) {
    return `${area.label} is added, but we could not check it yet.`;
  }
  return area.lastProbe?.listingCount
    ? `${area.label} is added. ${homes(area.lastProbe.listingCount)} to pick from.`
    : `${area.label} is added. Nothing there today, so try looking further out.`;
};

export function Areas({
  initial,
  thisWeek,
  lastRun,
  outNow,
}: {
  initial: Area[];
  /** What each area gave us in the last seven days. */
  thisWeek: Record<string, AreaLeadStats>;
  /** "Last out yesterday at 10am. It found 12 new homes." */
  lastRun: string;
  /** Sent out from somewhere else, and not back yet. */
  outNow: boolean;
}) {
  const router = useRouter();
  const [areas, setAreas] = useState(initial);
  const [adding, setAdding] = useState<string | null>(null);
  const out = useScoutOut() || outNow;

  const change = (id: string, to: Area | null) =>
    setAreas((was) => was.flatMap((a) => (a.id === id ? (to ?? []) : a)));

  const add = async (place: Place | string) => {
    setAdding(typeof place === 'string' ? place : place.label);
    tryingAgain('a new area');
    const r = await tried(() =>
      typeof place === 'string' ? addArea(place) : addAreaFromSuggestion(place)
    );
    setAdding(null);
    if (r.ok) {
      setAreas((was) => [...was, r.answer.area]);
      tell(addedWords(r.answer.area));
    } else {
      sayNotSaved(r, undefined, 'a new area');
    }
  };

  const remove = async (area: Area) => {
    const at = areas.indexOf(area);
    const putBack = () =>
      setAreas((was) => [...was.slice(0, at), area, ...was.slice(at)]);
    change(area.id, null);
    tryingAgain(area.id);
    const r = await tried(() => removeArea(area.id));
    if (!r.ok) {
      putBack();
      sayNotSaved(r, () => remove(area), area.id);
      return;
    }
    const undo = async () => {
      putBack();
      const back = await tried(() => putAreaBack(area, at));
      if (!back.ok) {
        change(area.id, null);
        sayNotSaved(back, undo, area.id);
      }
    };
    tell(`The scout will not look in ${area.label}.`, {
      action: { label: 'Undo', onClick: thenLookAgain(undo) },
    });
  };

  return (
    <>
      <Panel className="flex flex-col gap-4">
        <div>
          <p className="font-semibold text-base">
            {out ? 'The scout is out looking.' : lastRun}
          </p>
          <p className="text-muted-foreground">
            {out
              ? 'It takes up to five minutes. You can leave this page, and we will tell you when it is back.'
              : 'It only goes when you send it, because each look costs money at PropertyData.'}
          </p>
        </div>
        <div className="flex">
          <button
            type="button"
            disabled={out || areas.length === 0}
            onClick={() =>
              sendScout(
                () => openPage('/leads'),
                () => router.refresh()
              )
            }
            className={`${buttonStyle(true)} px-5`}
          >
            {out && (
              <LoaderCircleIcon aria-hidden className="size-5 animate-spin" />
            )}
            {out ? 'Looking…' : 'Run scout now'}
          </button>
        </div>
      </Panel>

      <Section
        title="Where it looks"
        intro={
          areas.length > 6
            ? 'It looks in six places each time, and they take turns.'
            : undefined
        }
      >
        <Panel>
          <AddArea busy={adding !== null} onAdd={add} />
        </Panel>
        {(areas.length > 0 || adding) && (
          <Panel flush className="mt-4">
            {adding && (
              <p
                role="status"
                className="flex min-h-[4.25rem] items-center gap-3 px-5 text-muted-foreground"
              >
                <LoaderCircleIcon aria-hidden className="size-5 animate-spin" />
                Seeing what there is in {adding}…
              </p>
            )}
            {areas.map((area) => (
              <AreaRow
                key={area.id}
                area={area}
                week={thisWeek[area.district]}
                onChange={(to) => change(area.id, to)}
                onRemove={() => remove(area)}
              />
            ))}
          </Panel>
        )}
        {areas.length === 0 && !adding && (
          <p className="mt-4 text-muted-foreground">
            Nowhere yet. Most people start with three to five towns they know.
          </p>
        )}
      </Section>

      <Panel flush>
        <StartAgain onDone={() => router.refresh()} />
      </Panel>
    </>
  );
}

function AreaRow({
  area,
  week,
  onChange,
  onRemove,
}: {
  area: Area;
  week?: AreaLeadStats;
  onChange: (to: Area) => void;
  onRemove: () => void;
}) {
  const { busy, save } = useSave();
  const always = area.track === 'prime';
  const further = area.radiusMiles + STEP_MILES;
  const why = area.lastProbe?.error;

  const check = (work: () => ReturnType<typeof reProbeArea>) =>
    save(work, {
      say: ({ area: now }) =>
        now.lastProbe?.error
          ? `${now.label} still could not be checked.`
          : `${now.label}: ${homes(now.lastProbe?.listingCount ?? 0)} to pick from.`,
      after: ({ area: now }) => onChange(now),
    });

  const setAlways = async (on: boolean) => {
    onChange({ ...area, track: on ? 'prime' : 'volume' });
    tryingAgain(area.id);
    const r = await tried(() => setAreaTrack(area.id, on ? 'prime' : 'volume'));
    if (!r.ok) {
      onChange(area);
      sayNotSaved(r, () => setAlways(on), area.id);
    }
  };

  return (
    <FoldRow
      title={
        area.label === area.district
          ? area.label
          : `${area.label}, ${area.district}`
      }
      look={!!why}
      status={[
        seen(area),
        week?.total7d && `${week.total7d} on Scout this week`,
        always && 'Never misses a turn',
      ]
        .filter(Boolean)
        .join('. ')}
    >
      <div className="flex flex-col gap-4">
        <p>
          It looks up to {area.radiusMiles} miles around {area.seedPostcode}.
          {area.lastProbe &&
            ` We checked it ${ukOn(new Date(area.lastProbe.checkedAt))}.`}
        </p>
        {why && (
          <p className="rounded-2xl bg-warn-soft px-4 py-3 text-warn-ink [overflow-wrap:anywhere]">
            {why}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => check(() => reProbeArea(area.id))}
            className={`${buttonStyle(false)} px-4`}
          >
            {busy ? 'Checking…' : 'Check it again'}
          </button>
          {area.radiusMiles < WIDEST_MILES && (
            <button
              type="button"
              disabled={busy}
              onClick={() => check(() => widenArea(area.id))}
              className={`${buttonStyle(false)} px-4`}
            >
              Look {further} miles out
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={onRemove}
            className={`${buttonStyle(false)} px-4`}
          >
            Stop looking here
          </button>
        </div>
      </div>
      <div className="-mx-5 -mb-6 mt-5 border-t">
        <SwitchRow
          title="Look here every time"
          hint="For the few places you never want to miss. The others take turns."
          on={always}
          onChange={setAlways}
        />
      </div>
    </FoldRow>
  );
}

function StartAgain({ onDone }: { onDone: () => void }) {
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const clear = async () => {
    const yes = await confirm({
      title: 'Delete every home on Scout?',
      hint: 'All of them go, with every choice you made about them. This cannot be undone. Sellers on the Pipeline are not touched.',
      yes: 'Delete them all',
      no: 'Keep them',
    });
    if (yes) {
      save(clearAllLeads, {
        say: (r) => `${homes(r.deletedLeads)} deleted.`,
        after: onDone,
      });
    }
  };
  return (
    <FoldRow
      title="Empty the Scout list"
      status="Deletes every home the scout has found"
    >
      <p>
        You should not need this. It is for starting again from nothing, before
        you send the scout out.
      </p>
      <div className="mt-4 flex">
        <button
          type="button"
          disabled={busy}
          onClick={clear}
          className={`${buttonStyle(false)} px-4 text-bad-ink`}
        >
          {busy ? 'Deleting…' : 'Delete them all'}
        </button>
      </div>
    </FoldRow>
  );
}
