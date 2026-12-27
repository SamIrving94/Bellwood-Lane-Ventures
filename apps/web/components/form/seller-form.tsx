'use client';

import { BookCallLink, readBookingLink } from '@/components/book-call-link';
import { ContactConsent } from '@/components/contact-consent';
import { sendLead } from '@/components/cookie-consent';
import {
  Choices,
  SendProblem,
  StepHead,
  TextField,
} from '@/components/form/fields';
import { saveContactFirst } from '@/lib/contact-first';
import {
  type SentNote,
  newDraft,
  readDraft,
  saveDraft,
} from '@/lib/form-draft';
import { replyPromise, usualPromise } from '@/lib/holiday';
import { leadSource } from '@/lib/lead-source';
import {
  type Answers,
  BEDROOMS,
  CONDITIONS,
  NO_ANSWERS,
  PROPERTY_TYPES,
  type Problems,
  REASONS,
  type StepId,
  TIMELINES,
  likelyEmail,
  problemsIn,
  splitPostcode,
  stepsFor,
  toEnquiry,
} from '@/lib/seller-form';
import type { SituationValue } from '@/lib/situations';
import { useFunnelTrack } from '@/lib/use-funnel-track';
import { brand } from '@repo/brand';
import { firstName } from '@repo/database/person-name';
import { cn } from '@repo/design-system/lib/utils';
import Image from 'next/image';
import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

/**
 * The enquiry form, for every page a seller can fill one in on. There were
 * two, 1,180 lines that had drifted apart; the home page and the situation
 * pages now differ only in what they pass in (27 Dec 2026).
 *
 * Contact details FIRST, every question required (founder, 15 Dec 2026: an
 * email alone is a dead lead). Name, phone and email are saved the moment
 * the seller presses Continue (`saveContactFirst`), so a seller who stops at
 * the property questions still leaves a number to call; the finished form
 * fills in that same enquiry (`startedQuoteId`), never a second one.
 *
 * No figure is ever shown on screen (founder decision, Aug 2026): the quote
 * engine runs behind it, and the seller gets the offer by email after the
 * viewing.
 *
 * How it behaves, and why:
 *  - Continue never waits. The save runs behind the next question, and is
 *    tried again at each step until it has worked.
 *  - A refresh keeps everything, before and after sending, and so does
 *    going to another page with the form on it (lib/form-draft.ts).
 *  - One seller is one enquiry: the form makes its id, so a lost reply, a
 *    second try or a corrected number never makes another.
 *  - The phone's own Back goes back one question, not off the page.
 *  - What is wrong is said under the box it is about, and the keyboard goes
 *    there.
 *  - Nothing can be sent twice, and nothing typed is lost when a send fails.
 */

export type QualifyingQuestion = {
  /** Stored in the enquiry's notes as "<q>: <answer>". */
  q: string;
  /** What the seller reads above the choices. */
  prompt: string;
  options: string[];
};

export type SellerFormProps = {
  /** Stored with the enquiry as where it came from. */
  source: string;
  /** Fixed by the page. Left out on the home page, which asks. */
  situation?: SituationValue;
  triggerLabel?: string;
  /** Set on the ad pages: their own questions, asked last. */
  questions?: QualifyingQuestion[];
};

const TITLES: Record<StepId, string> = {
  contact: 'Where can we reach you?',
  address: 'What is the address?',
  property: 'What kind of property is it?',
  condition: 'A little more about the sale',
  reason: 'Why are you selling?',
  extra: 'Last few questions',
};

/** How long a send may take before we say so. The server saves within 8s. */
const SEND_LIMIT_MS = 30_000;

type Failure = 'offline' | 'slow' | 'busy' | 'other';

// The server draws the first step; the browser puts back what was typed
// before it paints. (useLayoutEffect warns when it runs on the server.)
const useBeforePaint =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** This place in the browser's history, when it is one of ours. */
const place = (): { step: StepId; depth: number } | null => {
  const s = window.history.state as {
    keptStep?: StepId;
    keptDepth?: number;
  } | null;
  return s?.keptStep ? { step: s.keptStep, depth: s.keptDepth ?? 0 } : null;
};

/**
 * Each question gets a place in the browser's history, so Back goes back one
 * question. `depth` counts the questions of ours behind it. Straight to the
 * prototype, past the copies of pushState that Google's and Meta's tags put
 * in its place: they would count every question as another page viewed. The
 * address does not change.
 */
const mark = (how: 'pushState' | 'replaceState', step: StepId, depth: number) =>
  window.History.prototype[how].call(
    window.history,
    { ...window.history.state, keptStep: step, keptDepth: depth },
    ''
  );

const contactKey = (a: Answers) =>
  [a.name.trim(), a.phone.trim(), a.email.trim().toLowerCase()].join('|');

export function SellerForm({
  source,
  situation,
  triggerLabel,
  questions = [],
}: SellerFormProps) {
  const asksReason = situation === undefined;
  const steps = stepsFor(asksReason, questions.length);
  const event = asksReason ? 'sell_form' : 'situation_form';

  const [answers, setAnswers] = useState<Answers>(NO_ANSWERS);
  const [step, setStep] = useState<StepId>('contact');
  const [problems, setProblems] = useState<Problems>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<SentNote | null>(null);
  // Until the page is alive, Continue is a plain button: a real submit then
  // would reload the page and lose what was typed.
  const [ready, setReady] = useState(false);
  /** The email we have asked "did you mean" about. Asked once. */
  const [asked, setAsked] = useState('');
  const [promise, setPromise] = useState(usualPromise);

  const card = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  /** The enquiry this is: its id, and the contact details saved under it. */
  const enquiry = useRef({ id: '', savedFor: '', tries: 0 });
  /** How far they got on the other pages' forms. */
  const reached = useRef<Record<string, StepId>>({});
  const starting = useRef<Promise<void> | null>(null);
  const isSending = useRef(false);
  const isSent = useRef(false);
  const track = useFunnelTrack();

  const at = steps.indexOf(step) + 1;

  const set = <K extends keyof Answers>(key: K, value: Answers[K]) => {
    setAnswers((a) => ({ ...a, [key]: value }));
    // The warning goes as soon as they start to put it right.
    setProblems((p) => (p[key] ? { ...p, [key]: undefined } : p));
  };

  // ——— Coming back to it ———

  useBeforePaint(() => {
    const kept = readDraft();
    const draft = kept ?? newDraft();
    enquiry.current = { id: draft.id, savedFor: draft.savedFor, tries: 0 };
    let first: StepId = 'contact';
    if (kept) {
      reached.current = kept.steps;
      const was = kept.steps[source];
      first = was && steps.includes(was) ? was : 'contact';
      isSent.current = kept.sent !== null;
      setAnswers(kept.answers);
      setStep(first);
      setSent(kept.sent);
    } else if (form.current) {
      // On a slow line people type before the page is alive. React knows
      // nothing of it, and would wipe it at the first change.
      const typed = (name: string) =>
        form.current?.querySelector<HTMLInputElement>(`[data-field="${name}"]`)
          ?.value ?? '';
      setAnswers((a) => ({
        ...a,
        name: typed('name'),
        phone: typed('phone'),
        email: typed('email'),
      }));
    }
    // This place in the history is this question's, or Back from the next
    // one would have nothing to show.
    const here = place();
    mark('replaceState', first, here?.step === first ? here.depth : 0);
    setPromise(replyPromise());
    setReady(true);
    // Only when the form first appears.
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
  }, []);

  useEffect(() => {
    if (ready && !isSent.current) {
      reached.current = { ...reached.current, [source]: step };
      saveDraft({
        answers,
        steps: reached.current,
        id: enquiry.current.id,
        savedFor: enquiry.current.savedFor,
        sent: null,
      });
    }
  }, [answers, step, ready, source]);

  // ——— Moving between questions ———

  /** Show a step: words first, then where the eye and the keyboard go. */
  const show = useCallback((next: StepId) => {
    setStep(next);
    setProblems({});
    setFailure(null);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      const top = card.current?.getBoundingClientRect().top ?? 0;
      // On a phone the button that was pressed is at the foot of the last
      // question, so the new one can start above the screen.
      if (top < 64 || top > window.innerHeight * 0.6) {
        card.current?.scrollIntoView({ block: 'start' });
      }
    });
  }, []);

  // The phone's own Back and Forward. An entry that is not ours (a link to
  // a part of the page) says nothing about the form, so it stays where it is.
  useEffect(() => {
    const onMove = () => {
      const next = place()?.step;
      if (
        next &&
        next !== stepNow.current &&
        steps.includes(next) &&
        !(isSent.current || isSending.current)
      ) {
        show(next);
      }
    };
    window.addEventListener('popstate', onMove);
    return () => window.removeEventListener('popstate', onMove);
  });
  const stepNow = useRef(step);
  stepNow.current = step;

  const back = () => {
    const here = place();
    // After a refresh or a jump there may be nothing of ours to go back to.
    if (here?.step === step && here.depth > 0) {
      window.history.back();
    } else {
      const before = steps[Math.max(0, at - 2)];
      mark('replaceState', before, 0);
      show(before);
    }
  };

  // ——— Saving who they are ———

  /**
   * Save name, phone and email, unless these exact ones are saved already.
   * Two tries, then it is left to the last screen: a line this bad would
   * only use up the number of sends the server allows.
   */
  const saveContact = (a: Answers) => {
    const who = contactKey(a);
    const now = enquiry.current;
    if (now.savedFor === who || starting.current || now.tries >= 2) {
      return;
    }
    now.tries += 1;
    const contact = {
      name: a.name.trim(),
      phone: a.phone.trim(),
      email: a.email.trim(),
    };
    starting.current = saveContactFirst({
      ...contact,
      id: now.id,
      situation: situation ?? 'other',
      triggerLabel,
      source,
    }).then((saved) => {
      starting.current = null;
      if (saved) {
        // The lead exists now (we can call them), so this is the moment the
        // ad tags count it: Meta and Google learn to find people who leave a
        // phone number, not just an email. Once: a corrected number is the
        // same lead.
        if (!now.savedFor) {
          sendLead(source, { ...contact, postcode: '' });
        }
        now.savedFor = who;
        now.tries = 0;
        keep();
      }
    });
  };

  /** The save comes back after the draft was last written. */
  const keep = () => {
    const kept = readDraft();
    if (kept && !isSent.current && kept.id === enquiry.current.id) {
      saveDraft({ ...kept, savedFor: enquiry.current.savedFor });
    }
  };

  // ——— Sending ———

  const send = async (a: Answers) => {
    if (isSending.current) {
      return;
    }
    isSending.current = true;
    setSending(true);
    setFailure(null);
    // The first save may still be on its way: wait, or this makes a second
    // enquiry for the same seller.
    await Promise.race([
      starting.current,
      new Promise((done) => setTimeout(done, 10_000)),
    ]);
    const { outward, ...details } = toEnquiry(a);
    const reason = asksReason
      ? REASONS.find((r) => r.label === a.reason)
      : undefined;
    // Funnel properties only: the outward code places a lead on a map of
    // districts, never at a door. Name, email, phone and address stay out.
    const funnel = {
      situation: reason?.value ?? situation,
      ...(asksReason ? {} : { source }),
      property_type: details.propertyType,
      bedrooms: details.bedrooms,
      condition: details.condition,
      urgency_days: a.timeline ? Number(a.timeline) : undefined,
      outward_code: outward,
    };
    try {
      const res = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(SEND_LIMIT_MS),
        body: JSON.stringify({
          ...details,
          role: 'seller',
          situation: reason?.value ?? situation,
          answers: questions.length
            ? questions.map((x) => ({ q: x.q, a: a.extra[x.q] ?? '' }))
            : undefined,
          startedQuoteId: enquiry.current.id,
          triggerLabel: reason?.label ?? triggerLabel,
          submissionSource: source,
          leadSource: leadSource(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        trackUrl?: unknown;
      } | null;
      if (!res.ok) {
        track(`${event}_failed`, { ...funnel, status: res.status });
        setFailure(res.status === 429 ? 'busy' : 'other');
        return;
      }
      track(`${event}_submitted`, funnel);
      if (!enquiry.current.savedFor) {
        sendLead(source, {
          name: details.contactName,
          email: details.contactEmail,
          phone: details.contactPhone,
          postcode: details.postcode,
        });
      }
      isSent.current = true;
      const note: SentNote = {
        name: firstName(a.name),
        booking: readBookingLink(json),
        trackUrl: typeof json?.trackUrl === 'string' ? json.trackUrl : null,
      };
      saveDraft({ ...newDraft(), sent: note });
      setSent(note);
      // One Back now leaves the page, not five.
      const depth = place()?.depth ?? 0;
      if (depth > 0) {
        window.history.go(-depth);
      }
      requestAnimationFrame(() => {
        heading.current?.focus({ preventScroll: true });
        card.current?.scrollIntoView({ block: 'start' });
      });
    } catch (err) {
      if (!navigator.onLine) {
        setFailure('offline');
      } else if (err instanceof DOMException && err.name === 'TimeoutError') {
        setFailure('slow');
      } else {
        setFailure('other');
      }
    } finally {
      isSending.current = false;
      setSending(false);
    }
  };

  /** They have another home to tell us about. */
  const again = () => {
    const fresh = newDraft();
    enquiry.current = { id: fresh.id, savedFor: '', tries: 0 };
    reached.current = {};
    isSent.current = false;
    setAnswers(NO_ANSWERS);
    setSent(null);
    mark('replaceState', 'contact', 0);
    show('contact');
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isSending.current) {
      return;
    }
    const found = problemsIn(step, answers, questions);
    if (Object.keys(found).length > 0) {
      setProblems(found);
      requestAnimationFrame(() =>
        form.current
          ?.querySelector<HTMLInputElement>('[aria-invalid="true"], [data-bad]')
          ?.focus()
      );
      return;
    }
    if (
      step === 'contact' &&
      likelyEmail(answers.email) &&
      asked !== answers.email
    ) {
      setAsked(answers.email);
      return;
    }
    let now = answers;
    if (step === 'address') {
      // They typed the whole address in the first box: show it split.
      now = { ...answers, ...splitPostcode(answers.line1, answers.postcode) };
      setAnswers(now);
    }
    saveContact(now);
    const next = steps[at];
    if (!next) {
      send(now);
      return;
    }
    // Forward steps only, and nothing that was typed goes with it.
    track(step === 'contact' ? `${event}_started` : `${event}_step`, {
      ...(asksReason ? {} : { situation, contact_first: true }),
      step:
        next === 'reason' ? 'situation' : next === 'extra' ? 'questions' : next,
    });
    mark('pushState', next, (place()?.depth ?? 0) + 1);
    show(next);
  };

  // ——— What is on screen ———

  if (sent) {
    return (
      <FormCard ref={card}>
        <Sent
          headingRef={heading}
          email={answers.email.trim()}
          note={sent}
          phone={answers.phone.trim()}
          onAgain={again}
          place={source}
          promise={promise}
        />
      </FormCard>
    );
  }

  const last = at === steps.length;
  const meant = asked === answers.email ? likelyEmail(answers.email) : null;
  return (
    <FormCard ref={card}>
      <form noValidate onSubmit={onSubmit} ref={form}>
        <StepHead
          headingRef={heading}
          of={steps.length}
          step={at}
          title={TITLES[step]}
        />
        <div className={cn('mt-5', at > 1 && 'animate-step')} key={step}>
          {step === 'contact' && (
            <div className="grid @md:grid-cols-2 gap-4.5">
              <TextField
                autoCapitalize="words"
                autoComplete="name"
                data-field="name"
                enterKeyHint="next"
                label="Your name"
                maxLength={120}
                onChange={(e) => set('name', e.target.value)}
                problem={problems.name}
                spellCheck={false}
                type="text"
                value={answers.name}
              />
              <TextField
                autoComplete="tel"
                data-field="phone"
                enterKeyHint="next"
                inputMode="tel"
                label="Phone number"
                maxLength={30}
                onChange={(e) => set('phone', e.target.value)}
                problem={problems.phone}
                type="tel"
                value={answers.phone}
              />
              <TextField
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect="off"
                className={cn(
                  '@md:col-span-2',
                  !(problems.email || meant) && '@md:mr-46'
                )}
                data-field="email"
                enterKeyHint="go"
                hint="Your written offer goes here."
                inputMode="email"
                label="Email"
                maxLength={200}
                onChange={(e) => set('email', e.target.value)}
                problem={problems.email}
                spellCheck={false}
                type="email"
                value={answers.email}
              />
              {meant && (
                <div
                  className="@md:col-span-2 rounded-[4px] bg-soft px-4 py-3 text-[1rem] leading-normal"
                  role="alert"
                >
                  <p>
                    Did you mean{' '}
                    <strong className="break-all font-semibold">{meant}</strong>
                    ?
                  </p>
                  <button
                    className="link min-h-11 font-semibold"
                    onClick={() => set('email', meant)}
                    type="button"
                  >
                    Yes, change it
                  </button>
                  <p className="t-small">
                    If yours is right, press Continue again.
                  </p>
                </div>
              )}
            </div>
          )}

          {step === 'address' && (
            <div className="grid @lg:grid-cols-[1fr_11rem] gap-4.5">
              <TextField
                autoCapitalize="words"
                autoComplete="address-line1"
                enterKeyHint="next"
                label="House number and street"
                maxLength={160}
                onChange={(e) => set('line1', e.target.value)}
                problem={problems.line1}
                spellCheck={false}
                type="text"
                value={answers.line1}
              />
              <TextField
                autoCapitalize="characters"
                autoComplete="postal-code"
                enterKeyHint="go"
                label="Postcode"
                maxLength={12}
                onChange={(e) => set('postcode', e.target.value)}
                problem={problems.postcode}
                spellCheck={false}
                type="text"
                value={answers.postcode}
              />
            </div>
          )}

          {step === 'property' && (
            <div className="grid gap-6">
              <Choices
                hideLegend
                legend={TITLES.property}
                onPick={(v) => set('propertyType', v)}
                options={PROPERTY_TYPES}
                problem={problems.propertyType}
                value={answers.propertyType}
              />
              <Choices
                legend="How many bedrooms?"
                onPick={(v) => set('bedrooms', v)}
                options={BEDROOMS}
                problem={problems.bedrooms}
                value={answers.bedrooms}
              />
            </div>
          )}

          {step === 'condition' && (
            <div className="grid gap-6">
              <Choices
                legend="What condition is it in?"
                onPick={(v) => set('condition', v)}
                options={CONDITIONS}
                problem={problems.condition}
                value={answers.condition}
              />
              <Choices
                legend="How soon would you like to sell?"
                onPick={(v) => set('timeline', v)}
                options={TIMELINES}
                problem={problems.timeline}
                value={answers.timeline}
              />
            </div>
          )}

          {step === 'reason' && (
            <Choices
              hideLegend
              legend={TITLES.reason}
              onPick={(v) => set('reason', v)}
              options={REASONS.map((r) => ({ label: r.label, value: r.label }))}
              problem={problems.reason}
              value={answers.reason}
            />
          )}

          {step === 'extra' && (
            <div className="grid gap-6">
              {questions.map((x) => (
                <Choices
                  key={x.q}
                  legend={x.prompt}
                  onPick={(v) => {
                    setAnswers((a) => ({
                      ...a,
                      extra: { ...a.extra, [x.q]: v },
                    }));
                    setProblems((p) => ({ ...p, [x.q]: undefined }));
                  }}
                  options={x.options.map((o) => ({ label: o, value: o }))}
                  problem={problems[x.q]}
                  value={answers.extra[x.q] ?? ''}
                />
              ))}
            </div>
          )}
        </div>

        {failure && <Failed why={failure} />}

        <div
          className={cn(
            'mt-6 flex flex-wrap items-center gap-x-6 gap-y-3',
            // Where the card is wide enough, Continue sits beside the email.
            step === 'contact' &&
              !(problems.email || meant || failure) &&
              '@md:mt-[-3.25rem] @md:justify-end'
          )}
        >
          <button
            aria-disabled={sending || undefined}
            className={cn(
              'inline-flex min-h-13 @md:w-auto w-full items-center justify-center gap-2.5 rounded-full bg-leaf px-8 py-3 font-semibold text-[1.0625rem] text-white leading-tight transition-[background-color,transform] duration-150 hover:bg-leaf-dark motion-safe:active:scale-[0.98]',
              sending && 'cursor-progress bg-leaf-dark'
            )}
            type={ready ? 'submit' : 'button'}
          >
            {sending ? (
              <>
                <Spinner /> Sending
              </>
            ) : (
              <>
                {last ? 'Send to Kept' : 'Continue'}
                <span aria-hidden="true">→</span>
              </>
            )}
          </button>
          {at > 1 && !sending && (
            <button
              className="link min-h-11 px-1 text-[1.0625rem]"
              onClick={back}
              type="button"
            >
              Back
            </button>
          )}
        </div>
      </form>

      <div className="mt-6 border-hair border-t pt-5">
        {step === 'contact' ? (
          <>
            <Person>A real person reads it, and answers {promise}.</Person>
            <p className="mt-3.5 text-[1rem] leading-normal">
              Rather not fill in a form? Email{' '}
              <a className="link" href={`mailto:${brand.email}`}>
                {brand.email}
              </a>{' '}
              with your number, and we will call you.
            </p>
            <ContactConsent className="t-small mt-3.5" />
          </>
        ) : (
          <p className="t-small">
            No figure until we&rsquo;ve stood in the house. We never price a
            home we have not visited.
          </p>
        )}
      </div>
      <noscript>
        <p className="t-small mt-4">
          This form needs JavaScript. Email us instead: {brand.email}
        </p>
      </noscript>
    </FormCard>
  );
}

function FormCard({
  children,
  ref,
}: {
  children: ReactNode;
  ref: React.Ref<HTMLDivElement>;
}) {
  return (
    <div
      className="@container rounded-[4px] border border-hair bg-white p-5 text-forest shadow-[0_18px_40px_-28px_rgba(31,51,43,0.45)] sm:p-7"
      id="offer"
      ref={ref}
    >
      {children}
    </div>
  );
}

/** Anthony, small, beside a line about who answers. The one face we have. */
function Person({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3.5">
      <Image
        alt="Anthony Taylor of Kept"
        className="h-12 w-12 shrink-0 rounded-full object-cover object-[50%_12%]"
        height={144}
        src="/team/anthony-face.jpg"
        width={144}
      />
      <p className="text-[1rem] text-forest leading-snug">{children}</p>
    </div>
  );
}

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      className="h-[1.1em] w-[1.1em] motion-safe:animate-spin"
      viewBox="0 0 20 20"
    >
      <circle
        cx="10"
        cy="10"
        fill="none"
        opacity="0.35"
        r="8"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        d="M10 2a8 8 0 0 1 8 8"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="3"
      />
    </svg>
  );
}

function Failed({ why }: { why: Failure }) {
  const email = (
    <a className="link" href={`mailto:${brand.email}`}>
      {brand.email}
    </a>
  );
  return (
    <SendProblem>
      <p className="font-semibold">
        {why === 'offline'
          ? 'You are not connected to the internet.'
          : why === 'busy'
            ? 'This has been sent too many times in a row.'
            : 'That did not go through.'}
      </p>
      <p className="mt-1">
        {why === 'offline' ? (
          <>
            Nothing you typed is lost. Press Send again when you have a signal.
          </>
        ) : why === 'busy' ? (
          <>Wait a while and try again, or email us at {email}.</>
        ) : (
          <>
            Nothing you typed is lost. Try again, or email us at {email} and a
            person will pick it up.
          </>
        )}
      </p>
    </SendProblem>
  );
}

/**
 * Thank you, and what happens next. The booking page leads when there is
 * one; the promise to call stands under it (docs/BOOKING.md: an extra, never
 * a replacement).
 */
function Sent({
  headingRef,
  note: { booking, name, trackUrl },
  phone,
  email,
  onAgain,
  place,
  promise,
}: {
  headingRef: React.Ref<HTMLHeadingElement>;
  note: SentNote;
  /** Shown back so a slip is seen. Empty after a refresh: we do not keep them. */
  phone: string;
  email: string;
  onAgain: () => void;
  place: string;
  promise: string;
}) {
  const thanks = name ? `Thank you, ${name}.` : 'Thank you.';
  return (
    <div className="animate-step">
      <svg
        aria-hidden="true"
        className="h-12 w-12 text-leaf"
        viewBox="0 0 48 48"
      >
        <circle cx="24" cy="24" fill="currentColor" r="24" />
        <path
          d="m15 24.5 6.2 6.2L33.5 18"
          fill="none"
          stroke="#fff"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3.4"
        />
      </svg>
      <h2
        className="mt-5 font-bold font-serif text-[1.625rem] leading-[1.2] tracking-[-0.015em]"
        ref={headingRef}
        tabIndex={-1}
      >
        {thanks}{' '}
        {booking ? 'Now pick a time to talk.' : 'We have your details.'}
      </h2>
      {booking && (
        <>
          <p className="t-body mt-2.5">
            Choose a time that suits you, and we will call you then.
          </p>
          <BookCallLink booking={booking} buttonOnly place={place} />
        </>
      )}
      <h3 className="mt-7 font-semibold text-[1rem]">What happens next</h3>
      <ol className="mt-3 grid gap-3.5">
        {[
          booking
            ? `Rather we called you? One of us will be in touch ${promise}.`
            : `One of us will be in touch ${promise}, to talk it through.`,
          'If it looks right for you and for us, we arrange a time to come and see the property. There is nothing to prepare.',
          'Your written offer follows quickly after that visit.',
        ].map((line, i) => (
          <li className="flex gap-3.5" key={line}>
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-soft font-semibold text-[0.9375rem]"
            >
              {i + 1}
            </span>
            <span className="t-body pt-0.5 leading-normal">{line}</span>
          </li>
        ))}
      </ol>
      {phone && email && (
        <p className="t-body mt-6 break-words">
          We will call <strong className="font-semibold">{phone}</strong> and
          email <strong className="font-semibold">{email}</strong>. If either is
          wrong,{' '}
          <a className="link" href={`mailto:${brand.email}`}>
            tell us
          </a>
          .
        </p>
      )}
      {trackUrl && (
        <p className="t-body mt-6 border-hair border-t pt-5">
          You have your own page, where every step will show.{' '}
          <a className="link" href={trackUrl}>
            See your page
          </a>
          . We have emailed you the link too.
        </p>
      )}
      <p className="t-small mt-5">
        Another home to tell us about?{' '}
        <button className="link min-h-11" onClick={onAgain} type="button">
          Fill in the form again
        </button>
      </p>
    </div>
  );
}
