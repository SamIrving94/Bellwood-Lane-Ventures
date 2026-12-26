'use client';

import { Button } from '@repo/design-system/components/ui/button';
import {
  AB_MIN_EACH,
  type MessageKey,
  type SmsSettings,
  type VariantStats,
  abWinner,
  dayLabel,
  fillTemplate,
  firstTextFor,
  holidayTextFor,
  isHolidayOn,
  isRealDay,
  nudgeFor,
} from '@repo/sms/rules';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { pickFirstTextWinner, saveSmsSettings } from './actions';

/**
 * The control panel for seller texts: two switches, every message we send,
 * and the A/B test of the first text with its results. Each message shows
 * a live example. Saving checks every message against our rules.
 */

const SAMPLE = {
  name: 'Jo',
  host: 'Ant',
  link: 'https://calendar.app.google/sample',
  callTime: 'Tuesday 10am',
  caller: 'Ant',
  choice: 'later today or tomorrow morning',
};

const MESSAGES: {
  key: Exclude<MessageKey, 'firstText' | 'firstTextB' | 'holidayText'>;
  label: string;
  hint: string;
}[] = [
  {
    key: 'firstTextHaveAddress',
    label: 'First text, when the form already gave the address',
    hint: 'No address question: straight to one call-time choice. You can use {name}, {caller} (who takes calls) and {choice} (picked from the time of day).',
  },
  {
    key: 'inheritedLine',
    label: 'Gentle line for an inherited home',
    hint: 'Added after "Hi Jo, it\'s Kept." when the enquiry is about an inherited home.',
  },
  {
    key: 'nudge',
    label: 'Reminder, the next day',
    hint: "Sent once, the next day, if they never replied. Then no more. Never on Christmas Day, Boxing Day or New Year's Day. While you are away it also says the day you are back. You can use {name} and {caller}.",
  },
  {
    key: 'botAnswer',
    label: 'Answer to "is this a real person?"',
    hint: 'Must say it is an assistant. You can use {caller}.',
  },
  {
    key: 'closingWithLink',
    label: 'Booking text',
    hint: 'Sent once the seller gives the address: one call-time choice, then the assistant stops. Must have {link}. You can use {name}, {caller} and {choice}.',
  },
  {
    key: 'closingNoLink',
    label: 'Booking text, when there is no booking page',
    hint: 'You can use {name}, {caller} and {choice}.',
  },
  {
    key: 'stopConfirm',
    label: 'Reply to STOP',
    hint: 'The very last text they get.',
  },
  {
    key: 'handover',
    label: 'Hand-over text',
    hint: 'When the assistant steps back for you. You can use {name}.',
  },
];

const pct = (n: number, d: number) =>
  d ? `${Math.round((n / d) * 100)}%` : '—';

function Field({
  id,
  label,
  hint,
  value,
  onChange,
  example,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  example: string;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="font-medium text-sm">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        maxLength={400}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border bg-background p-3 text-base"
      />
      <p className="text-muted-foreground text-xs">{hint}</p>
      <p className="rounded-lg bg-muted/50 p-3 text-sm">
        <span className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
          Example:{' '}
        </span>
        {example}
      </p>
    </div>
  );
}

export function SmsForm({
  initial,
  stats,
}: {
  initial: SmsSettings;
  stats: VariantStats[] | null;
}) {
  const router = useRouter();
  const [s, setS] = useState<SmsSettings>(initial);
  const [saving, startSaving] = useTransition();
  const [status, setStatus] = useState<
    | { kind: 'idle' }
    | { kind: 'saved'; text: string }
    | { kind: 'error'; text: string }
  >({ kind: 'idle' });
  const set = <K extends keyof SmsSettings>(k: K, v: SmsSettings[K]) => {
    setS((prev) => ({ ...prev, [k]: v }));
    setStatus({ kind: 'idle' });
  };

  const save = () =>
    startSaving(async () => {
      const r = await saveSmsSettings(s);
      setStatus(
        r.ok
          ? { kind: 'saved', text: 'Saved. New texts use it now.' }
          : { kind: 'error', text: r.error }
      );
    });

  const pick = (w: 'A' | 'B') =>
    startSaving(async () => {
      const r = await pickFirstTextWinner(w);
      if (r.ok) {
        setStatus({
          kind: 'saved',
          text: `Version ${w} is now the first text. Test ended.`,
        });
        router.refresh();
      } else {
        setStatus({ kind: 'error', text: r.error });
      }
    });

  const winner = stats ? abWinner(stats) : null;
  const away = isHolidayOn(s);
  const dayOk = isRealDay(s.holidayBackOn);
  const box = 'flex items-start gap-3 rounded-lg border p-4';

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <label className={box}>
          <input
            type="checkbox"
            className="mt-1 h-5 w-5"
            checked={s.autoFirstText}
            onChange={(e) => set('autoFirstText', e.target.checked)}
          />
          <span>
            <span className="block font-medium">
              Send the first text by itself
            </span>
            <span className="block text-muted-foreground text-sm">
              Within a minute of every enquiry with a mobile number. 8am to 9pm
              only: a late enquiry gets it at 8am.
            </span>
          </span>
        </label>
        <label className={box}>
          <input
            type="checkbox"
            className="mt-1 h-5 w-5"
            checked={s.assistantOn}
            onChange={(e) => set('assistantOn', e.target.checked)}
          />
          <span>
            <span className="block font-medium">
              The assistant replies by itself
            </span>
            <span className="block text-muted-foreground text-sm">
              It asks for the address, why they are selling, their full name and
              a time to call, then sends the booking text. It never gives a
              price. Anything odd, it stops and emails you.
            </span>
          </span>
        </label>
      </div>

      <div className="space-y-4 rounded-xl border p-4">
        <h3 className="font-semibold">🎄 Holiday text</h3>
        <p className="text-sm">
          {away
            ? `✅ On now. Stops by itself on ${dayLabel(s.holidayBackOn)}.`
            : 'Off. Sellers get the normal booking text.'}
        </p>
        <label className={box}>
          <input
            type="checkbox"
            className="mt-1 h-5 w-5"
            checked={s.holidayOn}
            onChange={(e) => set('holidayOn', e.target.checked)}
          />
          <span>
            <span className="block font-medium">We are away</span>
            <span className="block text-muted-foreground text-sm">
              The second text says when you are back. It does not offer a call
              or a booking link.
            </span>
          </span>
        </label>
        <div className="space-y-2">
          <label htmlFor="holiday-back" className="block font-medium text-sm">
            First day back
          </label>
          <input
            id="holiday-back"
            type="date"
            value={s.holidayBackOn}
            onChange={(e) => set('holidayBackOn', e.target.value)}
            className="rounded-lg border bg-background p-3 text-base"
          />
        </div>
        <Field
          id="msg-holidayText"
          label="Second text while you are away"
          hint="Sent once we have the address. Must have {backOn}, the day you are back. You can use {name}."
          value={s.holidayText}
          onChange={(v) => set('holidayText', v)}
          example={
            dayOk ? holidayTextFor(s, 'Jo') : 'Pick the day you are back.'
          }
        />
      </div>

      <div className="space-y-4 rounded-xl border p-4">
        <h3 className="font-semibold">First text</h3>
        <Field
          id="first-a"
          label={s.firstTextB ? 'Version A' : 'First text'}
          hint="Use {name} for their first name. End with a question, so they reply. “Reply STOP to stop texts.” is added if you leave it out."
          value={s.firstText}
          onChange={(v) => set('firstText', v)}
          example={firstTextFor(s.firstText, 'Jo Example')}
        />
        <Field
          id="first-b"
          label="Version B (for an A/B test)"
          hint="Write a second version to test. Leave empty for no test."
          value={s.firstTextB ?? ''}
          onChange={(v) => set('firstTextB', v || null)}
          example={
            s.firstTextB
              ? firstTextFor(s.firstTextB, 'Jo Example')
              : 'No version B.'
          }
        />
        <label className={box}>
          <input
            type="checkbox"
            className="mt-1 h-5 w-5"
            disabled={!s.firstTextB}
            checked={s.abTestOn && Boolean(s.firstTextB)}
            onChange={(e) => set('abTestOn', e.target.checked)}
          />
          <span>
            <span className="block font-medium">Run the A/B test</span>
            <span className="block text-muted-foreground text-sm">
              Half of new sellers get A, half get B. Each seller always gets the
              same one. The assistant copies the tone of the winner once there
              is one.
            </span>
          </span>
        </label>

        {stats && stats.some((v) => v.sent > 0) && (
          <div className="overflow-hidden rounded-lg border">
            <table className="min-w-full text-sm">
              <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-3 py-2 text-left">Version</th>
                  <th className="px-3 py-2 text-right">Sent</th>
                  <th className="px-3 py-2 text-right">Replied</th>
                  <th className="px-3 py-2 text-right">Address in</th>
                  <th className="px-3 py-2 text-right">Said STOP</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {stats.map((v) => (
                  <tr key={v.variant} className="border-t">
                    <td className="px-3 py-2 font-semibold">
                      {v.variant} {winner === v.variant && '🏆'}
                    </td>
                    <td className="px-3 py-2 text-right">{v.sent}</td>
                    <td className="px-3 py-2 text-right">
                      {pct(v.replied, v.sent)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {pct(v.allFour, v.sent)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {pct(v.stopped, v.sent)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {initial.firstTextB && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => pick(v.variant)}
                          className="rounded-md border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
                        >
                          Use {v.variant}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t px-3 py-2 text-muted-foreground text-xs">
              {winner
                ? `Version ${winner} gets clearly more replies. Tap “Use ${winner}” to keep it.`
                : `Too early to tell. Wait for ${AB_MIN_EACH} sent each and a clear gap.`}
            </p>
          </div>
        )}
      </div>

      <div className="space-y-4 rounded-xl border p-4">
        <h3 className="font-semibold">Other texts we send</h3>
        {MESSAGES.map((m) => (
          <Field
            key={m.key}
            id={`msg-${m.key}`}
            label={m.label}
            hint={m.hint}
            value={s[m.key]}
            onChange={(v) => set(m.key, v)}
            example={
              m.key === 'nudge'
                ? nudgeFor(s, SAMPLE, new Date())
                : fillTemplate(s[m.key], SAMPLE)
            }
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save all'}
        </Button>
        {status.kind === 'saved' && (
          <p className="text-emerald-700 text-sm dark:text-emerald-300">
            {status.text}
          </p>
        )}
        {status.kind === 'error' && (
          <p className="text-red-700 text-sm dark:text-red-300">
            {status.text}
          </p>
        )}
      </div>
    </div>
  );
}
