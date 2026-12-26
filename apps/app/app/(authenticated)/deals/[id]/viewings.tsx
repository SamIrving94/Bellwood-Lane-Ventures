'use client';

import {
  assignViewing,
  cancelViewing,
  markViewingReviewed,
} from '@/app/actions/network/viewings';
import { pounds } from '@/lib/money';
import { readUkTime } from '@/lib/uk-time';
import { cn } from '@repo/design-system/lib/utils';
import { CheckIcon, CopyIcon, FlagIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useConfirm } from '../../components/confirm';
import { AreaField, SelectField, TextField } from '../../components/form';
import {
  FormPopUp,
  PopUpButton,
  type PopUpState,
} from '../../components/form-pop-up';
import { tell } from '../../components/notice';
import { useSave } from '../../components/saving';
import {
  QUIET_BUTTON,
  buttonStyle,
} from '../../components/seller/button-style';

/**
 * Who goes to look at the home, when, and what they found. A builder we know
 * walks round it with a short form on their phone: their eyes, our decision.
 */

export type Partner = {
  id: string;
  name: string;
  /** They cover this part of the country. */
  local: boolean;
};

export type ViewingView = {
  id: string;
  status: string;
  /** The form they fill in on their phone. */
  link: string;
  who: string | null;
  /** "Thu 7 Jan, 10am". */
  when: string | null;
  scores: { area: string; score: number }[];
  worksPence: number | null;
  seller: string | null;
  summary: string | null;
  worries: string | null;
  photos: string[];
};

const STATUS: Record<string, string> = {
  requested: 'No time set yet',
  scheduled: 'Booked',
  submitted: 'Report is in',
  reviewed: 'Done',
  cancelled: 'Cancelled',
};

const copyLink = (link: string) =>
  navigator.clipboard.writeText(link).then(
    () => tell('Copied. Paste it in a text or WhatsApp.'),
    () => window.open(link, '_blank', 'noopener')
  );

function Book({
  dealId,
  partners,
  ...popUp
}: PopUpState & { dealId: string; partners: Partner[] }) {
  const [who, setWho] = useState(partners[0]?.id ?? '');
  const [when, setWhen] = useState('');
  const [notes, setNotes] = useState('');
  const name = partners.find((p) => p.id === who)?.name;
  return (
    <FormPopUp
      {...popUp}
      title="Book a viewing"
      hint={
        name
          ? `${name} gets an email with a short form to fill in while they look round.`
          : 'You get a link to a short form. Send it to whoever is going.'
      }
      yes="Book it"
      say={({ emailed, copied }) => {
        if (emailed) {
          return `Booked, and ${name} has the email.`;
        }
        const next = copied
          ? 'The link is copied, ready to send.'
          : 'Now copy the form link and send it.';
        return name
          ? `Booked, but the email to ${name} did not go. ${next}`
          : `Booked. ${next}`;
      }}
      onSave={async () => {
        const { link, emailed } = await assignViewing(dealId, {
          partnerId: who || null,
          scheduledAt: (when && readUkTime(when)?.toISOString()) || null,
          accessNotes: notes.trim() || null,
        });
        // An iPhone can say no, because the tap was a moment ago.
        const copied =
          !emailed &&
          (await navigator.clipboard.writeText(link).then(
            () => true,
            () => false
          ));
        return { emailed, copied };
      }}
    >
      <SelectField
        label="Who is going?"
        value={who}
        onChange={(e) => setWho(e.target.value)}
      >
        {partners.map((p) => (
          <option key={p.id} value={p.id}>
            {p.local ? `${p.name} (local)` : p.name}
          </option>
        ))}
        <option value="">Somebody else</option>
      </SelectField>
      <TextField
        label="When?"
        hint="Leave it empty if they will agree a time with the seller."
        type="datetime-local"
        value={when}
        onChange={(e) => setWhen(e.target.value)}
      />
      <AreaField
        label="How do they get in?"
        hint="Keys, who to ring, where to park."
        rows={2}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
    </FormPopUp>
  );
}

/** Only what is bad stands out: 1 is the worst, 5 is as new. */
const scoreTone = (score: number) =>
  score <= 2 ? 'font-semibold text-bad-ink' : '';

function Report({ v }: { v: ViewingView }) {
  return (
    <div className="mt-3 flex flex-col gap-3">
      {v.worries && (
        <p className="flex gap-2.5 rounded-xl border border-bad-line bg-bad-soft px-4 py-3 text-bad-ink text-base">
          <FlagIcon aria-hidden className="mt-1 size-4 shrink-0" />
          <span className="whitespace-pre-wrap">{v.worries}</span>
        </p>
      )}
      {v.summary && (
        <p className="whitespace-pre-wrap text-base">{v.summary}</p>
      )}
      <dl className="grid grid-cols-2 gap-x-5 gap-y-1.5 text-base sm:grid-cols-3">
        {v.scores.map((s) => (
          <div key={s.area} className="flex justify-between gap-2">
            <dt className="text-muted-foreground">{s.area}</dt>
            <dd className={cn('shrink-0 tabular-nums', scoreTone(s.score))}>
              {s.score} of 5
            </dd>
          </div>
        ))}
      </dl>
      {(v.worksPence !== null || v.seller) && (
        <p className="text-base">
          {v.worksPence !== null && (
            <>
              They guess <strong>{pounds(v.worksPence)}</strong> of work.{' '}
            </>
          )}
          {v.seller}
        </p>
      )}
      {v.photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {v.photos.map((url, i) => (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="block overflow-hidden rounded-xl"
              >
                {/* biome-ignore lint/nursery/noImgElement: from the report, any size */}
                <img
                  src={url}
                  alt={`From the viewing, ${i + 1} of ${v.photos.length}`}
                  loading="lazy"
                  className="aspect-square w-full bg-muted object-cover"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ViewingRow({ v }: { v: ViewingView }) {
  const { busy, save } = useSave();
  const confirm = useConfirm();
  const toCome = v.status === 'requested' || v.status === 'scheduled';
  const reported = v.status === 'submitted' || v.status === 'reviewed';

  const cancel = async () => {
    if (
      await confirm({
        title: 'Cancel this viewing?',
        hint: v.who ? `Tell ${v.who} yourself. Kept does not.` : undefined,
        yes: 'Cancel it',
        no: 'Keep it',
      })
    ) {
      save(() => cancelViewing(v.id), { say: 'Cancelled.' });
    }
  };

  return (
    <li className="py-4 first:pt-0">
      <p
        className={cn(
          'font-semibold text-base',
          v.status === 'cancelled' && 'text-muted-foreground line-through'
        )}
      >
        {v.when ?? STATUS[v.status] ?? v.status}
      </p>
      <p className="text-base text-muted-foreground">
        {[v.who ?? 'Nobody picked yet', v.when && STATUS[v.status]]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {reported && <Report v={v} />}
      {toCome && (
        <div className="-ml-2 mt-1 flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => copyLink(v.link)}
            className={QUIET_BUTTON}
          >
            <CopyIcon aria-hidden className="size-4" />
            Copy the form link
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={cancel}
            className={`${QUIET_BUTTON} text-muted-foreground`}
          >
            Cancel
          </button>
        </div>
      )}
      {v.status === 'submitted' && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            save(() => markViewingReviewed(v.id), { say: 'Marked as read.' })
          }
          className={`${buttonStyle(true)} mt-4 flex-none px-4`}
        >
          <CheckIcon aria-hidden className="size-[1.125rem]" />I have read it
        </button>
      )}
    </li>
  );
}

export function Viewings({
  dealId,
  partners,
  viewings,
}: { dealId: string; partners: Partner[]; viewings: ViewingView[] }) {
  return (
    <>
      {viewings.length > 0 && (
        <ul className="mb-4 divide-y border-b">
          {viewings.map((v) => (
            <ViewingRow key={v.id} v={v} />
          ))}
        </ul>
      )}
      {partners.length === 0 && (
        <p className="mb-4 text-base text-muted-foreground">
          Add somebody you trust to{' '}
          <Link href="/network" className="font-medium text-link">
            Builders
          </Link>{' '}
          and you can pick them here.
        </p>
      )}
      <PopUpButton label="Book a viewing" icon={PlusIcon}>
        {(popUp) => <Book {...popUp} dealId={dealId} partners={partners} />}
      </PopUpButton>
    </>
  );
}
