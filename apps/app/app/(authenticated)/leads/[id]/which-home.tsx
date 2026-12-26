'use client';

import {
  type PinCandidate,
  getPinCandidates,
  pinLeadHome,
} from '@/app/actions/leads/pin-home';
import { calmAddress } from '@/lib/words';
import { useState } from 'react';
import { useConfirm } from '../../components/confirm';
import { TextField } from '../../components/form';
import { OutsideLink } from '../../components/outside-link';
import { Panel, Section } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { EDGE_BUTTON, buttonStyle } from '../../components/seller/button-style';

/**
 * "Which home is this?", for one on the shortlist whose listing never gave a
 * house number. A person picks it from the homes in its postcode, with the
 * listing open beside them; nothing is guessed. The list costs PropertyData
 * credits, so it is only fetched when somebody asks for it.
 */

type Homes = { homes: PinCandidate[]; suggested: string | null };

const POSTCODE_AT_END = /,?\s*[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\s*$/i;

/** They all have the same postcode, so it is said once, above them. */
const nameOf = (home: PinCandidate) =>
  calmAddress(home.address.replace(POSTCODE_AT_END, ''));

const matches = (home: PinCandidate, words: string) =>
  home.address.toLowerCase().includes(words.trim().toLowerCase());

export function WhichHome({
  id,
  postcode,
  listing,
  facts,
}: {
  id: string;
  postcode: string;
  listing: { href: string; title: string } | null;
  /** What the listing says it is, to help pick. */
  facts: string | null;
}) {
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const [found, setFound] = useState<Homes | null>(null);
  const [words, setWords] = useState('');

  const load = () =>
    save(() => getPinCandidates(id), {
      say: null,
      after: (r) => setFound({ homes: r.homes, suggested: r.suggestedUprn }),
    });

  const pick = async (home: PinCandidate) => {
    const yes = await confirm({
      title: `Is it ${nameOf(home)}?`,
      hint: 'Kept will use the records for this home from now on.',
      yes: 'Yes, this one',
      no: 'No, go back',
    });
    if (yes) {
      save(() => pinLeadHome(id, home.uprn), { say: 'Got it.' });
    }
  };

  const shown = (found?.homes ?? [])
    .filter((h) => matches(h, words))
    // The one the listing itself points to goes first.
    .sort(
      (a, b) =>
        Number(b.uprn === found?.suggested) -
        Number(a.uprn === found?.suggested)
    );

  return (
    <Section title="Which home is this?">
      <Panel className="flex flex-col gap-4">
        <p className="max-w-prose">
          The listing does not give a house number, so we cannot look up the
          right records.{' '}
          {listing
            ? 'Open the listing, then pick the home from the list.'
            : 'Pick the home from the list.'}
          {facts &&
            ` It should be a ${facts.replace(/^./, (c) => c.toLowerCase())}.`}
        </p>
        {found === null ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={load}
              aria-busy={busy}
              className={`${buttonStyle(true)} flex-none px-6`}
            >
              {busy ? 'Getting them…' : `Show the homes in ${postcode}`}
            </button>
            {listing && (
              <OutsideLink href={listing.href} className={EDGE_BUTTON}>
                Open {listing.title}
              </OutsideLink>
            )}
          </div>
        ) : found.homes.length === 0 ? (
          <p>
            No homes are listed for {postcode}. Look for the address on the
            listing, or ask the estate agent.
          </p>
        ) : (
          <>
            <TextField
              label={`Find it in the ${found.homes.length} homes in ${postcode}`}
              type="search"
              placeholder="House number or name"
              value={words}
              onChange={(e) => setWords(e.target.value)}
            />
            <ul
              aria-busy={busy}
              className="-mx-2 flex max-h-80 flex-col overflow-y-auto border-y py-1"
            >
              {shown.map((home) => (
                <li key={home.uprn}>
                  <button
                    type="button"
                    onClick={() => pick(home)}
                    className="flex min-h-12 w-full flex-wrap items-center justify-between gap-x-3 rounded-lg px-2 py-2 text-left text-base outline-offset-[-3px] hover:bg-accent"
                  >
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      {nameOf(home)}
                    </span>
                    {home.uprn === found.suggested && (
                      <span className="rounded-lg bg-good-tint px-2 py-0.5 font-medium text-good-ink text-sm">
                        The listing points here
                      </span>
                    )}
                  </button>
                </li>
              ))}
              {shown.length === 0 && (
                <li className="px-2 py-3 text-muted-foreground">
                  Nothing in {postcode} matches “{words.trim()}”.
                </li>
              )}
            </ul>
          </>
        )}
      </Panel>
    </Section>
  );
}
