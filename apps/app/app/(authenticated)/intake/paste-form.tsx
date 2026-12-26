'use client';

import { pasteWhatsAppMessage } from '@/app/actions/intake/paste';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { AreaField, TextField } from '../components/form';
import { Panel } from '../components/page-frame';
import { useSave } from '../components/saving';
import { buttonStyle } from '../components/seller/button-style';

const LONG_MS = 12_000;

export function PasteForm() {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [sender, setSender] = useState('');
  const [group, setGroup] = useState('');
  const { busy, save } = useSave();

  const send = () =>
    save(
      () =>
        pasteWhatsAppMessage({
          rawText: message,
          senderName: sender.trim() || undefined,
          groupName: group.trim() || undefined,
        }),
      {
        say: null,
        after: ({ scoutLeadId, founderActionId }) => {
          setMessage('');
          setSender('');
          setGroup('');
          const open = (href: string, label: string) => ({
            duration: LONG_MS,
            action: { label, onClick: () => router.push(href) },
          });
          if (scoutLeadId) {
            toast('It is on Scout.', open(`/leads/${scoutLeadId}`, 'Open it'));
          } else {
            toast(
              'Kept, but we could not tell which home it is.',
              founderActionId
                ? open(`/actions#${founderActionId}`, 'Sort it out')
                : undefined
            );
          }
        },
      }
    );

  return (
    <Panel>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex flex-col gap-4"
      >
        <AreaField
          label="The message"
          rows={6}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Who sent it"
            hint="If you know."
            autoComplete="off"
            value={sender}
            onChange={(e) => setSender(e.target.value)}
          />
          <TextField
            label="Which group"
            hint="If it was in one."
            autoComplete="off"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
          />
        </div>
        <div className="flex">
          <button
            type="submit"
            disabled={busy || !message.trim()}
            className={`${buttonStyle(true)} px-6 sm:flex-none`}
          >
            {busy ? 'Reading it…' : 'Read it'}
          </button>
        </div>
      </form>
    </Panel>
  );
}
