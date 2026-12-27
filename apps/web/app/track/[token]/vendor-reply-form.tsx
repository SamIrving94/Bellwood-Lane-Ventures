'use client';

import { SendProblem, TextArea, TextField } from '@/components/form/fields';
import { isEmail } from '@/lib/seller-form';
import { type FormEvent, useEffect, useRef, useState } from 'react';

/**
 * A message from the tracking page. It lands in the seller's thread on their
 * card (app/api/track/[token]/reply). The name is asked because a solicitor
 * or an agent can have this link too.
 */
export function VendorReplyForm({
  token,
  promise,
}: {
  token: string;
  /** How soon we answer, worked out on the server: it differs over a break. */
  promise: string;
}) {
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [missing, setMissing] = useState(false);
  const [badEmail, setBadEmail] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const busy = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const thanks = useRef<HTMLParagraphElement>(null);
  const cameBack = useRef(false);
  const key = `kept-message:${token}`;

  // A half-written message outlives a refresh, in this tab only.
  useEffect(() => {
    try {
      const kept = window.sessionStorage.getItem(key);
      if (kept) {
        setMessage((now) => now || kept);
      }
    } catch {
      // Storage blocked: it just is not kept.
    }
  }, [key]);
  const write = (text: string) => {
    setMessage(text);
    setMissing(false);
    try {
      if (text) {
        window.sessionStorage.setItem(key, text);
      } else {
        window.sessionStorage.removeItem(key);
      }
    } catch {
      // As above.
    }
  };

  // The box they were in has gone, so the keyboard goes to what replaced it.
  useEffect(() => {
    if (status === 'sent') {
      thanks.current?.focus();
      cameBack.current = true;
    } else if (status === 'idle' && cameBack.current) {
      cameBack.current = false;
      form.current?.querySelector('textarea')?.focus();
    }
  }, [status]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy.current) {
      return;
    }
    if (!message.trim()) {
      setMissing(true);
      form.current?.querySelector('textarea')?.focus();
      return;
    }
    if (email.trim() && !isEmail(email)) {
      setBadEmail(true);
      form.current?.querySelector<HTMLInputElement>('[type="email"]')?.focus();
      return;
    }
    busy.current = true;
    setStatus('sending');
    setFailed(null);
    try {
      const res = await fetch(`/api/track/${token}/reply`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({
          message: message.trim(),
          contactName: name.trim() || undefined,
          contactEmail: email.trim() || undefined,
          website,
        }),
      });
      if (res.ok) {
        write('');
        setStatus('sent');
        return;
      }
      setStatus('idle');
      setFailed(
        res.status === 429
          ? 'That is a lot of messages in a short time. Wait a while, or email us.'
          : 'That did not go through. Your message is still here. Try again, or email us.'
      );
    } catch {
      setStatus('idle');
      setFailed(
        navigator.onLine
          ? 'That did not go through. Your message is still here. Try again, or email us.'
          : 'You are not connected to the internet. Your message is still here. Press Send message again when you have a signal.'
      );
    } finally {
      busy.current = false;
    }
  }

  if (status === 'sent') {
    return (
      <div className="mt-6 rounded-[4px] border border-hair bg-white p-6">
        <p className="t-sub text-forest" ref={thanks} tabIndex={-1}>
          Thank you. We have your message.
        </p>
        <p className="t-body mt-2">Anthony will reply {promise}.</p>
        <button
          className="link mt-3 min-h-11 text-[1.0625rem]"
          onClick={() => setStatus('idle')}
          type="button"
        >
          Write another
        </button>
      </div>
    );
  }

  return (
    <form className="mt-6 grid gap-5" noValidate onSubmit={onSubmit} ref={form}>
      <TextArea
        label="Your message"
        maxLength={2000}
        onChange={(e) => write(e.target.value)}
        problem={missing ? 'Write your message first.' : undefined}
        rows={4}
        value={message}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          autoComplete="name"
          label="Your name (optional)"
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
          value={name}
        />
        <TextField
          autoComplete="email"
          inputMode="email"
          label="Email (optional)"
          maxLength={200}
          onChange={(e) => {
            setEmail(e.target.value);
            setBadEmail(false);
          }}
          problem={
            badEmail
              ? 'That email address does not look right. Check it, or leave it empty.'
              : undefined
          }
          type="email"
          value={email}
        />
      </div>

      {/* Honeypot: hidden from people, filled in by bots. */}
      <input
        aria-hidden="true"
        autoComplete="off"
        className="-left-[10000px] absolute h-0 w-0 overflow-hidden opacity-0"
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        type="text"
        value={website}
      />

      {failed && <SendProblem>{failed}</SendProblem>}

      <div>
        <button
          aria-disabled={status === 'sending' || undefined}
          className="inline-flex min-h-13 w-full items-center justify-center rounded-full bg-leaf px-8 py-3 font-semibold text-[1.0625rem] text-white transition-[background-color,transform] duration-150 hover:bg-leaf-dark motion-safe:active:scale-[0.98] sm:w-auto"
          type="submit"
        >
          {status === 'sending' ? 'Sending' : 'Send message'}
        </button>
        <p className="t-small mt-3">
          Goes straight to Anthony, who replies {promise}.
        </p>
      </div>
    </form>
  );
}
