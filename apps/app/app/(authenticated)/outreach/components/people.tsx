'use client';

import {
  CONTACT_TYPES,
  type Contact,
  contactLine,
  isContact,
} from '@/lib/contacts';
import { useMemo, useState } from 'react';
import { useKeptHere } from '../../components/kept-here';
import { Nothing } from '../../components/nothing';
import { Panel } from '../../components/page-frame';
import { PersonRow } from '../../components/person-row';
import { Pick } from '../../components/picks';
import { SearchField } from '../../components/search-field';
import { buttonStyle } from '../../components/seller/button-style';
import { ContactPopUp } from './contact-form';

/** Enough to look through. The search finds the rest. */
const STEP = 40;

export function People({ people }: { people: Contact[] }) {
  const [typed, setTyped] = useKeptHere<string>('words', '');
  const [type, setType] = useKeptHere<string | null>('type', null);
  const [shown, setShown] = useKeptHere<number>('shown', STEP);
  const [open, setOpen] = useState<{ who: Contact; now: boolean } | null>(null);

  const kinds = useMemo(
    () =>
      CONTACT_TYPES.map((t) => ({
        ...t,
        count: people.filter((p) => p.type === t.value).length,
      })).filter((t) => t.count > 0),
    [people]
  );
  const here = people.filter(
    (p) => (!type || p.type === type) && isContact(p, typed.trim())
  );
  const more = here.length - shown;

  if (people.length === 0) {
    return (
      <Nothing
        title="Nobody here yet."
        hint="The app adds new estate agents every Monday. You can add anybody else yourself."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <SearchField
        label="Find somebody"
        placeholder="Find a name, a firm or a place"
        value={typed}
        onChange={(words) => {
          setTyped(words);
          setShown(STEP);
        }}
      />
      {kinds.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {kinds.map((k) => (
            <Pick
              key={k.value}
              on={type === k.value}
              count={k.count}
              onPick={() => {
                setType(type === k.value ? null : k.value);
                setShown(STEP);
              }}
            >
              {k.many}
            </Pick>
          ))}
        </div>
      )}
      {here.length === 0 ? (
        <Nothing title="Nobody like that.">
          <button
            type="button"
            onClick={() => {
              setTyped('');
              setType(null);
            }}
            className={`${buttonStyle(false)} px-5`}
          >
            Show everybody
          </button>
        </Nothing>
      ) : (
        <Panel flush>
          <ul>
            {here.slice(0, shown).map((p) => (
              <PersonRow
                key={p.id}
                name={p.name}
                line={contactLine(p)}
                phone={p.phone}
                email={p.email}
                onOpen={() => setOpen({ who: p, now: true })}
              >
                {!p.contacted && (
                  <span className="block font-medium text-sm text-warn-ink">
                    Not contacted yet
                  </span>
                )}
              </PersonRow>
            ))}
          </ul>
        </Panel>
      )}
      {more > 0 && (
        <button
          type="button"
          onClick={() => setShown(shown + STEP)}
          className={`${buttonStyle(false)} w-full`}
        >
          Show {Math.min(more, STEP)} more
        </button>
      )}
      {open && (
        <ContactPopUp
          key={open.who.id}
          who={open.who}
          open={open.now}
          onClose={() => setOpen((o) => o && { ...o, now: false })}
        />
      )}
    </div>
  );
}
