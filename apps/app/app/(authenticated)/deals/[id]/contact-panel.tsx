'use client';

import {
  closeAsNoReply,
  logContact,
  saveNextStep,
  setLostReason,
} from '@/app/actions/deals/plan';
import {
  CHASE_LIMIT,
  LOST_REASONS,
  cardFlag,
  whatsappLink,
} from '@/lib/pipeline-stages';
import type { DealStatus } from '@repo/database/generated/client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

/**
 * The top of a pipeline card: who they are, one tap to reach them, and the
 * next step. Big buttons, verbs on them, one job each (the founder is
 * dyslexic and often on a phone between viewings).
 *
 * WhatsApp opens the founder's own WhatsApp with a short draft in the box.
 * Nothing is sent until they press Send there.
 */

type Props = {
  dealId: string;
  status: DealStatus;
  stageEnteredAt: string;
  sellerName: string | null;
  sellerPhone: string | null;
  sellerEmail: string | null;
  postcode: string | null;
  nextStepAt: string | null;
  nextStepNote: string | null;
  lostReason: string | null;
  /** False until the DealPlan table is migrated: hides the next-step form. */
  planReady: boolean;
  /** Chase steps: tries so far while the seller is New. */
  tries: number;
  /** The founders' WhatsApp wording from Settings → Messages, if set. */
  whatsappTemplate: string | null;
  /** The seller has a UK mobile: show 💬 Text, which opens the chat. */
  canText?: boolean;
  /** The newest text either way, for a one-line reminder under the buttons. */
  lastText?: { at: string; fromSeller: boolean; body: string } | null;
  /** When the seller booked a call, if they have. */
  callBookedAt?: string | null;
};

const ago = (iso: string): string => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) {
    return 'just now';
  }
  if (mins < 60) {
    return `${mins} min ago`;
  }
  const hours = Math.round(mins / 60);
  if (hours < 24) {
    return `${hours} h ago`;
  }
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
};

const toLocalInput = (iso: string | null): string => {
  if (!iso) {
    return '';
  }
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const preset = (days: number, hour: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return toLocalInput(d.toISOString());
};

const TONE = {
  red: 'bg-red-100 text-red-900 ring-red-300 dark:bg-red-950 dark:text-red-200',
  amber:
    'bg-amber-100 text-amber-900 ring-amber-300 dark:bg-amber-950 dark:text-amber-200',
  green:
    'bg-emerald-100 text-emerald-900 ring-emerald-300 dark:bg-emerald-950 dark:text-emerald-200',
};

export function ContactPanel(props: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [when, setWhen] = useState(toLocalInput(props.nextStepAt));
  const [note, setNote] = useState(props.nextStepNote ?? '');
  const [saved, setSaved] = useState(false);

  const wa = whatsappLink({
    phone: props.sellerPhone,
    sellerName: props.sellerName,
    postcode: props.postcode,
    template: props.whatsappTemplate,
  });
  const closed = ['completed', 'rejected', 'withdrawn'].includes(props.status);
  const flag = closed
    ? null
    : cardFlag({
        status: props.status,
        stageEnteredAt: new Date(props.stageEnteredAt),
        nextStepAt: props.nextStepAt ? new Date(props.nextStepAt) : null,
      });

  const run = (fn: () => Promise<void>) =>
    startTransition(async () => {
      await fn();
      router.refresh();
    });

  const save = () =>
    run(async () => {
      await saveNextStep(props.dealId, {
        at: when ? new Date(when).toISOString() : null,
        note,
      });
      setSaved(true);
    });

  const btn =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 font-semibold text-base transition disabled:opacity-50';

  return (
    <div className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-xs uppercase tracking-wide">
            Seller
          </p>
          <p className="font-semibold text-lg">
            {props.sellerName || 'Name not known'}
          </p>
          <p className="text-muted-foreground text-sm">
            {[props.sellerPhone, props.sellerEmail]
              .filter(Boolean)
              .join(' · ') || 'No contact details'}
          </p>
        </div>
        {flag && (
          <span
            className={`rounded-full px-3 py-1 font-semibold text-sm ring-1 ${TONE[flag.tone]}`}
          >
            {flag.text}
          </span>
        )}
      </div>

      {props.callBookedAt && (
        <p className="mt-3 font-medium text-emerald-800 text-sm dark:text-emerald-300">
          📅 Call booked for{' '}
          {new Date(props.callBookedAt).toLocaleString('en-GB', {
            timeZone: 'Europe/London',
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      )}

      {/* One tap to reach them */}
      <div className="mt-4 flex flex-wrap gap-2">
        {props.sellerPhone && (
          <a
            href={`tel:${props.sellerPhone.replace(/\s+/g, '')}`}
            className={`${btn} bg-foreground text-background hover:opacity-90`}
          >
            📞 Call
          </a>
        )}
        {props.canText && (
          <a
            href="#texts"
            className={`${btn} bg-sky-600 text-white hover:bg-sky-700`}
          >
            📱 Text
          </a>
        )}
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noreferrer"
            onClick={() => run(() => logContact(props.dealId, 'whatsapp'))}
            className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}
          >
            💬 WhatsApp
          </a>
        )}
        {props.sellerEmail && (
          <a
            href={`mailto:${props.sellerEmail}`}
            onClick={() => run(() => logContact(props.dealId, 'email'))}
            className={`${btn} border bg-background hover:bg-accent`}
          >
            ✉️ Email
          </a>
        )}
      </div>
      {props.lastText && (
        <a
          href="#texts"
          className="mt-3 block rounded-lg bg-muted/50 px-3 py-2 text-sm hover:bg-muted"
        >
          <span className="font-medium">
            {props.lastText.fromSeller ? '📩 They texted' : '📤 We texted'}{' '}
            {ago(props.lastText.at)}:
          </span>{' '}
          <span className="text-muted-foreground">
            {props.lastText.body.length > 90
              ? `${props.lastText.body.slice(0, 90)}…`
              : props.lastText.body}
          </span>
        </a>
      )}
      {wa && (
        <p className="mt-2 text-muted-foreground text-xs">
          WhatsApp opens on your phone with a short draft. Change it if you
          like. Nothing sends until you press Send.
        </p>
      )}

      {/* After a call: one tap to log it */}
      {props.sellerPhone && !closed && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Called?</span>
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => logContact(props.dealId, 'call_answered'))}
            className="rounded-md border px-3 py-1.5 hover:bg-accent disabled:opacity-50"
          >
            ✅ Spoke to them
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              run(() => logContact(props.dealId, 'call_no_answer'))
            }
            className="rounded-md border px-3 py-1.5 hover:bg-accent disabled:opacity-50"
          >
            ⏳ No answer
          </button>
        </div>
      )}

      {/* Chase steps: three tries, then close as No reply */}
      {props.status === 'new_lead' && (
        <div className="mt-4 rounded-lg bg-muted/50 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Tries</span>
            <span aria-hidden className="tracking-widest">
              {Array.from({ length: CHASE_LIMIT }, (_, i) =>
                i < props.tries ? '●' : '○'
              ).join(' ')}
            </span>
            <span className="text-muted-foreground">
              {Math.min(props.tries, CHASE_LIMIT)} of {CHASE_LIMIT}
            </span>
            {props.tries >= CHASE_LIMIT && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => run(() => closeAsNoReply(props.dealId))}
                className="ml-auto rounded-md border bg-background px-3 py-1.5 font-medium hover:bg-accent disabled:opacity-50"
              >
                Close: no reply
              </button>
            )}
          </div>
          <p className="mt-1 text-muted-foreground text-xs">
            A try is a call with no answer, a WhatsApp, an email or a text. One
            a day counts. The next try is booked for you. Spoke to them? Tap ✅
            and chasing stops.
          </p>
        </div>
      )}

      {/* Next step */}
      {props.planReady && !closed && (
        <div className="mt-5 border-t pt-4">
          <p className="font-semibold">Next step</p>
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            {[
              { label: 'Today 4pm', v: preset(0, 16) },
              { label: 'Tomorrow 10am', v: preset(1, 10) },
              { label: 'In 3 days', v: preset(3, 10) },
              { label: 'Next week', v: preset(7, 10) },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setWhen(p.v);
                  setSaved(false);
                }}
                className="rounded-full border px-3 py-1 hover:bg-accent"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="datetime-local"
              value={when}
              onChange={(e) => {
                setWhen(e.target.value);
                setSaved(false);
              }}
              className="min-h-11 rounded-lg border bg-background px-3"
              aria-label="When"
            />
            <input
              type="text"
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setSaved(false);
              }}
              placeholder="What? e.g. Call back, book viewing"
              className="min-h-11 flex-1 rounded-lg border bg-background px-3"
              aria-label="What"
            />
            <button
              type="button"
              disabled={isPending}
              onClick={save}
              className={`${btn} bg-primary text-primary-foreground hover:opacity-90`}
            >
              {saved ? '✓ Saved' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* Lost: why */}
      {props.planReady &&
        (props.status === 'rejected' || props.status === 'withdrawn') && (
          <div className="mt-5 border-t pt-4">
            <p className="font-semibold">Why was it lost?</p>
            <div className="mt-2 flex flex-wrap gap-2 text-sm">
              {LOST_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={isPending}
                  onClick={() => run(() => setLostReason(props.dealId, r))}
                  className={`rounded-full border px-3 py-1 ${
                    props.lostReason === r
                      ? 'bg-foreground text-background'
                      : 'hover:bg-accent'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        )}
    </div>
  );
}
