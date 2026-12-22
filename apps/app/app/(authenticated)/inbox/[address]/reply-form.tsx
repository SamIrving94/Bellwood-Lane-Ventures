'use client';

import { sendInboxReply } from '@/app/actions/inbox/reply';
import { Button } from '@repo/design-system/components/ui/button';
import { SendIcon } from 'lucide-react';
import { useEffect, useRef, useState, useTransition } from 'react';

/**
 * The reply box, held at the bottom of the screen (above the phone's tab
 * bar) so answering never needs a scroll. One line until you type, then it
 * grows. Also brings the newest email into view when the page opens or a
 * reply lands.
 */
export function ReplyForm({
  address,
  name,
  messageCount,
}: {
  address: string;
  name: string | null;
  messageCount: number;
}) {
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();
  const end = useRef<HTMLDivElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new message is the trigger
  useEffect(() => {
    const toNewest = () => end.current?.scrollIntoView({ block: 'end' });
    toNewest();
    // Text can grow when the font arrives, which would leave us short.
    document.fonts.ready.then(toNewest);
  }, [messageCount]);

  const handleSend = () => {
    setError(null);
    setSent(false);
    startTransition(async () => {
      const result = await sendInboxReply(address, body);
      if (result.ok) {
        setBody('');
        setSent(true);
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <>
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 mt-auto border-t bg-background px-4 py-3 md:bottom-0 md:px-6">
        <div className="flex items-end gap-2">
          <label className="sr-only" htmlFor="inbox-reply">
            Reply to {name ?? address}
          </label>
          <textarea
            className="field-sizing-content max-h-[40vh] min-h-11 min-w-0 flex-1 resize-none rounded-2xl border bg-card px-4 py-2.5 text-base"
            disabled={isPending}
            id="inbox-reply"
            onChange={(e) => {
              setBody(e.target.value);
              setSent(false);
            }}
            placeholder="Write your reply…"
            rows={1}
            value={body}
          />
          <Button
            className="min-h-11 rounded-full px-5"
            disabled={isPending || !body.trim()}
            onClick={handleSend}
          >
            <SendIcon className="h-4 w-4" />
            {isPending ? 'Sending…' : 'Send'}
          </Button>
        </div>
        {body.trim() && !error && (
          <p className="mt-1 text-muted-foreground text-xs">
            Sends as an email, exactly as you type it.
          </p>
        )}
        {sent && <p className="mt-1 text-muted-foreground text-sm">✅ Sent.</p>}
        {error && (
          <p className="mt-1 text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
      </div>
      <div aria-hidden className="scroll-mb-24" ref={end} />
    </>
  );
}
