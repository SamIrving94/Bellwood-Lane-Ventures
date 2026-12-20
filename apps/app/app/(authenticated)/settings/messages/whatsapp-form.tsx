'use client';

import {
  DEFAULT_WHATSAPP_MESSAGE,
  WHATSAPP_MESSAGE_MAX,
  fillMessage,
} from '@/lib/pipeline-stages';
import { Button } from '@repo/design-system/components/ui/button';
import { useState, useTransition } from 'react';
import { saveWhatsappMessage } from './actions';

/** Edit the WhatsApp button's message, with a live example underneath. */
export function WhatsappForm({ initial }: { initial: string | null }) {
  const [text, setText] = useState(initial ?? DEFAULT_WHATSAPP_MESSAGE);
  const [saving, startSaving] = useTransition();
  const [status, setStatus] = useState<
    { kind: 'idle' } | { kind: 'saved' } | { kind: 'error'; text: string }
  >({ kind: 'idle' });

  const save = (value: string) =>
    startSaving(async () => {
      const result = await saveWhatsappMessage(value);
      setStatus(
        result.ok ? { kind: 'saved' } : { kind: 'error', text: result.error }
      );
    });

  return (
    <div className="space-y-3">
      <label htmlFor="wa-message" className="font-medium text-sm">
        Message
      </label>
      <textarea
        id="wa-message"
        value={text}
        maxLength={WHATSAPP_MESSAGE_MAX}
        rows={4}
        onChange={(e) => {
          setText(e.target.value);
          setStatus({ kind: 'idle' });
        }}
        className="w-full rounded-lg border bg-background p-3 text-base"
      />
      <p className="text-muted-foreground text-xs">
        Write <code>{'{name}'}</code> for their first name and{' '}
        <code>{'{postcode}'}</code> for their postcode. If we don’t know one, it
        is left out neatly.
      </p>
      <div className="rounded-lg bg-muted/50 p-3 text-sm">
        <p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
          Example
        </p>
        <p className="mt-1">
          {fillMessage(text || DEFAULT_WHATSAPP_MESSAGE, {
            sellerName: 'Jo Example',
            postcode: 'AB1 2CD',
          })}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => save(text)} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Button
          variant="outline"
          disabled={saving}
          onClick={() => {
            setText(DEFAULT_WHATSAPP_MESSAGE);
            save('');
          }}
        >
          Back to the default
        </Button>
        {status.kind === 'saved' && (
          <p className="text-emerald-700 text-sm dark:text-emerald-300">
            Saved. The WhatsApp button uses it now.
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
