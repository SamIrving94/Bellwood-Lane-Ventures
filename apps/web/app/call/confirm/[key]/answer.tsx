'use client';

import { MAIN_BUTTON, QUIET_BUTTON } from '@/components/call/frame';
import { useSend } from '@/components/call/send';
import { useState } from 'react';

export function Answer({
  linkKey,
  at,
  who,
  confirmed,
}: { linkKey: string; at: string; who: string; confirmed: boolean }) {
  const { busy, problem, send } = useSend('/api/call/confirm');
  const [changed, setChanged] = useState(false);
  const say = (answer: 'yes' | 'no') => async () => {
    await send({ key: linkKey, at, answer });
    setChanged(false);
  };

  return (
    <div className="mt-4">
      <p>
        {confirmed
          ? `You said yes. ${who} gets a text to say so, and the call goes in your calendar.`
          : `${who} is waiting for your answer. Say yes and we text them, and put it in your calendar.`}
      </p>
      {problem && (
        <p role="alert" className="mt-4 font-semibold text-red-800">
          {problem}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        {!confirmed && (
          <button
            type="button"
            disabled={busy}
            onClick={say('yes')}
            className={MAIN_BUTTON}
          >
            {busy ? 'Saving…' : 'Yes, confirm it'}
          </button>
        )}
        {confirmed && !changed ? (
          <button
            type="button"
            onClick={() => setChanged(true)}
            className={QUIET_BUTTON}
          >
            I can’t do it after all
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={say('no')}
            className={QUIET_BUTTON}
          >
            {confirmed ? 'Yes, ask them for another time' : 'I can’t do it'}
          </button>
        )}
      </div>
      <p className="mt-5 text-stone-600">
        If you can’t, we say sorry and ask them to pick another time.
      </p>
    </div>
  );
}
