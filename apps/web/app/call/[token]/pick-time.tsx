'use client';

import { MAIN_BUTTON, QUIET_BUTTON } from '@/components/call/frame';
import { useSend } from '@/components/call/send';
import { callTimeWords, clockWords, dayWords } from '@repo/calendly/slots';
import { useState } from 'react';

type Props = {
  token: string;
  host: string;
  /** They have a mobile, so a text tells them. */
  byText: boolean;
  picked: { when: string; confirmed: boolean } | null;
  /** Free times, as ISO text. */
  times: string[];
};

/** "Tue 5 Jan", and the times free on it. */
function byDay(times: string[]): Map<string, string[]> {
  const days = new Map<string, string[]>();
  for (const t of times) {
    const day = dayWords(new Date(t));
    days.set(day, [...(days.get(day) ?? []), t]);
  }
  return days;
}

const choice = (on: boolean) =>
  `min-h-12 rounded-xl border px-4 py-2 font-semibold text-[17px] transition ${
    on
      ? 'border-leaf bg-leaf text-white'
      : 'border-stone-300 bg-white text-forest hover:border-leaf'
  }`;

export function PickTime({ token, host, byText, picked, times }: Props) {
  const { busy, problem, send } = useSend(`/api/call/${token}`);
  const [changing, setChanging] = useState(false);
  const [askCancel, setAskCancel] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const days = byDay(times);
  const [day, setDay] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const open = (day && days.has(day) && day) || [...days.keys()][0];
  const chosen = time && times.includes(time) ? time : null;

  const hold = async () => {
    if (chosen && (await send({ action: 'book', at: chosen }))) {
      setChanging(false);
      setCancelled(false);
      setTime(null);
    }
  };
  const said = problem && (
    <p role="alert" className="mt-4 font-semibold text-red-800">
      {problem}
    </p>
  );

  if (picked && !changing) {
    return (
      <div className="mt-6">
        <div className="rounded-2xl border-2 border-leaf/40 bg-soft p-6">
          <p className="font-semibold text-leaf">
            {picked.confirmed ? 'Confirmed' : 'Held for you. Not fixed yet'}
          </p>
          <p className="mt-1 font-semibold font-serif text-[28px] text-forest leading-tight">
            {picked.when}
          </p>
          <p className="mt-3">
            {picked.confirmed
              ? `${host} will ring you then.`
              : `${host} still has to check this time. ${
                  byText
                    ? 'We will text you to say yes or no.'
                    : 'Look at this page again to see the answer.'
                }`}
          </p>
        </div>
        {said}
        <div className="mt-5 flex flex-wrap gap-3">
          {askCancel ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (await send({ action: 'cancel' })) {
                    setCancelled(true);
                  }
                  setAskCancel(false);
                }}
                className={MAIN_BUTTON}
              >
                {busy ? 'Cancelling…' : 'Yes, cancel the call'}
              </button>
              <button
                type="button"
                onClick={() => setAskCancel(false)}
                className={QUIET_BUTTON}
              >
                No, keep it
              </button>
            </>
          ) : (
            <>
              {times.length > 0 && (
                <button
                  type="button"
                  onClick={() => setChanging(true)}
                  className={QUIET_BUTTON}
                >
                  Change the time
                </button>
              )}
              <button
                type="button"
                onClick={() => setAskCancel(true)}
                className={QUIET_BUTTON}
              >
                Cancel the call
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4">
      {cancelled && (
        <p role="status" className="mb-4 font-semibold text-forest">
          Your call is cancelled. You can pick another time if you want to.
        </p>
      )}
      <p>
        We hold the time you pick. Then {host} checks it and{' '}
        {byText ? 'we text you to confirm' : 'the answer shows on this page'}.
        It is not fixed until then.
      </p>
      <h2 className="mt-7 font-semibold text-forest">1. Pick a day</h2>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {[...days.keys()].map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === open}
            onClick={() => {
              setDay(d);
              setTime(null);
            }}
            className={choice(d === open)}
          >
            {d}
          </button>
        ))}
      </div>
      <h2 className="mt-7 font-semibold text-forest">2. Pick a time</h2>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {(days.get(open ?? '') ?? []).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={t === chosen}
            onClick={() => setTime(t)}
            className={choice(t === chosen)}
          >
            {clockWords(new Date(t))}
          </button>
        ))}
      </div>
      {said}
      <div className="mt-7 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy || !chosen}
          onClick={hold}
          className={MAIN_BUTTON}
        >
          {busy && 'Sending…'}
          {!busy &&
            (chosen
              ? `Ask for ${callTimeWords(new Date(chosen))}`
              : 'Pick a time first')}
        </button>
        {changing && (
          <button
            type="button"
            onClick={() => setChanging(false)}
            className={QUIET_BUTTON}
          >
            Keep {picked?.when}
          </button>
        )}
      </div>
    </div>
  );
}
