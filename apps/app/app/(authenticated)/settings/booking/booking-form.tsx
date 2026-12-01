'use client';

import type { BookingSettings } from '@repo/calendly/booking';
import { Button } from '@repo/design-system/components/ui/button';
import { Input } from '@repo/design-system/components/ui/input';
import { Label } from '@repo/design-system/components/ui/label';
import { useState, useTransition } from 'react';
import { saveBookingSettings } from './actions';

type Props = { initial: BookingSettings | null };

export function BookingForm({ initial }: Props) {
  const [url, setUrl] = useState(initial?.url ?? '');
  const [hostName, setHostName] = useState(initial?.hostName ?? '');
  const [calendarEmail, setCalendarEmail] = useState(
    initial?.calendarEmail ?? ''
  );
  const [showToSellers, setShowToSellers] = useState(
    initial?.showToSellers ?? false
  );
  const [saving, startSaving] = useTransition();
  const [status, setStatus] = useState<
    | { kind: 'idle' }
    | { kind: 'saved'; text: string }
    | { kind: 'error'; text: string }
  >({ kind: 'idle' });

  const save = () => {
    startSaving(async () => {
      const result = await saveBookingSettings({
        url,
        hostName,
        showToSellers,
        calendarEmail,
      });
      if (!result.ok) {
        setStatus({ kind: 'error', text: result.error });
        return;
      }
      if (!result.settings) {
        setStatus({
          kind: 'saved',
          text: 'Removed. No booking button shows anywhere.',
        });
        return;
      }
      setUrl(result.settings.url);
      setHostName(result.settings.hostName ?? '');
      setCalendarEmail(result.settings.calendarEmail ?? '');
      setStatus({
        kind: 'saved',
        text: result.settings.showToSellers
          ? 'Saved. Sellers now see a "Book a call" button.'
          : 'Saved. Only you see the link for now (on each quote).',
      });
    });
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="booking-url">Booking link</Label>
        <Input
          id="booking-url"
          inputMode="url"
          placeholder="https://calendar.app.google/…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <p className="text-muted-foreground text-xs">
          The page where people pick a time. Leave empty and save to remove it.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="booking-host">Who takes the call</Label>
        <Input
          id="booking-host"
          placeholder="Ant"
          value={hostName}
          onChange={(e) => setHostName(e.target.value)}
          className="max-w-xs"
        />
        <p className="text-muted-foreground text-xs">
          Sellers see “Book a call with Ant”. Leave empty for “Book a call”.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="booking-calendar">Calendar the bookings land in</Label>
        <Input
          id="booking-calendar"
          inputMode="email"
          placeholder="ant@…"
          value={calendarEmail}
          onChange={(e) => setCalendarEmail(e.target.value)}
          className="max-w-sm"
        />
        <p className="text-muted-foreground text-xs">
          Ant’s Google email. Every 30 minutes we check it for bookings by a
          seller who has enquired, and log them on the quote, in Actions and on
          the seller’s track page. Other events are ignored. Leave empty to turn
          this off.
        </p>
      </div>

      <label className="flex items-start gap-3 rounded-lg border p-4">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4"
          checked={showToSellers}
          onChange={(e) => setShowToSellers(e.target.checked)}
        />
        <span>
          <span className="block font-medium text-sm">Show it to sellers</span>
          <span className="block text-muted-foreground text-xs">
            On the thank-you screen after they enquire, and on their track page
            until a call is booked. Turn off any time, for example on holiday.
          </span>
        </span>
      </label>

      <div className="flex items-center gap-3">
        <Button onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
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
