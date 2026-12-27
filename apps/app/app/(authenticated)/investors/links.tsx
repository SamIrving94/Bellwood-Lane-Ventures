'use client';

import {
  mintInvestorToken,
  restoreInvestorToken,
  revokeInvestorToken,
} from '@/app/actions/investors/access-tokens';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { CopyButton } from '../components/copy-button';
import { TextField } from '../components/form';
import {
  FormPopUp,
  PopUpButton,
  type PopUpState,
} from '../components/form-pop-up';
import { Panel, Section } from '../components/page-frame';
import { useSave } from '../components/saving';
import { QUIET_BUTTON } from '../components/seller/button-style';

/** A private link to the investors' list. Whoever holds it can look. */
export type InvestorLink = {
  id: string;
  name: string;
  email: string | null;
  url: string;
  off: boolean;
  /** "Opened 4 times, last on 12 Dec". */
  seen: string;
};

function NewLink(popUp: PopUpState) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  return (
    <FormPopUp
      {...popUp}
      title="Give an investor a link"
      hint="They open it without signing in. They see homes, areas and prices, and never who is selling."
      yes="Make the link"
      say="Made. Copy it and send it to them."
      ready={Boolean(name.trim())}
      onSave={() => mintInvestorToken(name, email || undefined)}
    >
      <TextField
        label="Who is it for?"
        hint="Their name, or their company."
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <TextField
        label="Their email"
        hint="Only so you remember. You can leave it empty."
        type="email"
        autoComplete="off"
        autoCapitalize="none"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
    </FormPopUp>
  );
}

function LinkLine({ link }: { link: InvestorLink }) {
  const { busy, save } = useSave();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t py-3 pr-3 pl-5 first:border-t-0">
      <div className="min-w-[min(100%,12rem)] flex-1 leading-snug [overflow-wrap:anywhere]">
        <p className="font-semibold text-base">{link.name}</p>
        <p className="text-muted-foreground text-sm">
          {[link.email, link.off ? 'Turned off' : link.seen]
            .filter(Boolean)
            .join('. ')}
        </p>
      </div>
      <div className="-ml-2 flex flex-wrap sm:ml-0">
        {!link.off && <CopyButton text={link.url} />}
        <button
          type="button"
          aria-busy={busy}
          onClick={() =>
            link.off
              ? save(() => restoreInvestorToken(link.id), {
                  say: `${link.name} can open it again.`,
                })
              : save(() => revokeInvestorToken(link.id), {
                  say: `${link.name} can no longer open it.`,
                })
          }
          className={QUIET_BUTTON}
        >
          {link.off ? 'Turn it back on' : 'Turn it off'}
          <span className="sr-only"> for {link.name}</span>
        </button>
      </div>
    </li>
  );
}

export function Links({ links }: { links: InvestorLink[] }) {
  return (
    <Section
      title="Who can see the list"
      side={
        <PopUpButton label="Give someone a link" icon={PlusIcon}>
          {(popUp) => <NewLink {...popUp} />}
        </PopUpButton>
      }
    >
      {links.length === 0 ? (
        <Panel className="text-base text-muted-foreground">
          Nobody has a link yet.
        </Panel>
      ) : (
        <Panel flush>
          <ul>
            {links.map((link) => (
              <LinkLine key={link.id} link={link} />
            ))}
          </ul>
        </Panel>
      )}
    </Section>
  );
}
