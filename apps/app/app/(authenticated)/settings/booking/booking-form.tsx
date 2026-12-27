'use client';

import type { BookingSettings } from '@repo/calendly/booking';
import { useState } from 'react';
import { TextField } from '../../components/form';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { SwitchRow } from '../../components/switch-row';
import { saveBookingSettings } from './actions';

const wordsOf = (b: BookingSettings | null) => ({
  url: b?.url ?? '',
  hostName: b?.hostName ?? '',
  calendarEmail: b?.calendarEmail ?? '',
  showToSellers: b?.showToSellers ?? false,
});

const said = (b: BookingSettings | null) => {
  if (!b) {
    return 'Taken off. No booking button shows anywhere.';
  }
  return b.showToSellers
    ? 'Saved. Sellers now see “Book a call”.'
    : 'Saved. Only you see the link for now.';
};

export function BookingForm({ initial }: { initial: BookingSettings | null }) {
  const [now, setNow] = useState(() => wordsOf(initial));
  const { busy, save } = useSave();
  const set = (part: Partial<typeof now>) =>
    setNow((was) => ({ ...was, ...part }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(() => saveBookingSettings(now), {
          say: (r) => said(r.settings),
          after: (r) => setNow(wordsOf(r.settings)),
        });
      }}
    >
      <Panel flush>
        <div className="flex flex-col gap-5 p-5">
          <TextField
            label="Booking link"
            hint="The page where a seller picks a time. Leave it empty to take it off."
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            value={now.url}
            onChange={(e) => set({ url: e.target.value })}
          />
          <TextField
            label="Who takes the call"
            hint={
              now.hostName.trim()
                ? `Sellers see “Book a call with ${now.hostName.trim()}”.`
                : 'Sellers see “Book a call”.'
            }
            autoComplete="off"
            value={now.hostName}
            onChange={(e) => set({ hostName: e.target.value })}
          />
          <TextField
            label="The Google email the bookings land in"
            hint="We look at this calendar every 30 minutes for calls booked by a seller. We ignore everything else in it."
            type="email"
            inputMode="email"
            autoComplete="off"
            value={now.calendarEmail}
            onChange={(e) => set({ calendarEmail: e.target.value })}
          />
        </div>
        <div className="border-t">
          <SwitchRow
            title="Show it to sellers"
            hint="On the thank-you page after they enquire, and on their tracking page until a call is booked. Turn it off when you are away."
            on={now.showToSellers}
            onChange={(showToSellers) => set({ showToSellers })}
          />
        </div>
        <div className="flex border-t p-5">
          <button type="submit" disabled={busy} className={buttonStyle(true)}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </Panel>
    </form>
  );
}
