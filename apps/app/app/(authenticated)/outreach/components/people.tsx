'use client';

import {
  CONTACT_TYPES,
  type Contact,
  contactLine,
  isContact,
} from '@/lib/contacts';
import { MailIcon, PhoneIcon, SearchIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Nothing } from '../../components/nothing';
import { Panel } from '../../components/page-frame';
import { Pick } from '../../components/picks';
import { buttonStyle } from '../../components/seller/button-style';
import { ContactPopUp } from './contact-form';

/** Enough to look through. The search finds the rest. */
const STEP = 40;

const ICON =
  'flex size-11 shrink-0 items-center justify-center rounded-xl text-link hover:bg-accent';

export function People({ people }: { people: Contact[] }) {
  const [typed, setTyped] = useState('');
  const [type, setType] = useState<string | null>(null);
  const [shown, setShown] = useState(STEP);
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
      <div className="relative">
        <SearchIcon
          aria-hidden
          className="-translate-y-1/2 absolute top-1/2 left-3.5 size-5 text-muted-foreground"
        />
        <input
          type="search"
          aria-label="Find somebody"
          placeholder="Find a name, a firm or a place"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setShown(STEP);
          }}
          className="field pl-11"
        />
      </div>
      {kinds.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {kinds.map((k) => (
            <Pick
              key={k.value}
              on={type === k.value}
              count={k.count}
              onPick={() => {
                setType((was) => (was === k.value ? null : k.value));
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
              <li
                key={p.id}
                className="flex items-center gap-1 border-t pr-2 first:border-t-0"
              >
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => setOpen({ who: p, now: true })}
                  className="min-h-[4.25rem] min-w-0 flex-1 px-5 py-3 text-left outline-offset-[-3px] hover:bg-accent/50"
                >
                  <span className="block font-semibold leading-snug [overflow-wrap:anywhere]">
                    {p.name}
                  </span>
                  <span className="block text-muted-foreground text-sm leading-snug [overflow-wrap:anywhere]">
                    {contactLine(p)}
                  </span>
                  {!p.contacted && (
                    <span className="block font-medium text-sm text-warn-ink">
                      Not contacted yet
                    </span>
                  )}
                </button>
                {p.phone && (
                  <a
                    href={`tel:${p.phone}`}
                    aria-label={`Call ${p.name}`}
                    className={ICON}
                  >
                    <PhoneIcon aria-hidden className="size-5" />
                  </a>
                )}
                {p.email && (
                  <a
                    href={`mailto:${p.email}`}
                    aria-label={`Email ${p.name}`}
                    className={ICON}
                  >
                    <MailIcon aria-hidden className="size-5" />
                  </a>
                )}
              </li>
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
