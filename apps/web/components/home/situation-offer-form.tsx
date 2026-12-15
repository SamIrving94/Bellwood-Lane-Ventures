'use client';

import type { SituationValue } from '@/lib/situations';
import {
  BookCallLink,
  type BookingLink,
  readBookingLink,
} from '@/components/book-call-link';
import { sendLead } from '@/components/cookie-consent';
import { leadSource } from '@/lib/lead-source';
import { useFunnelTrack } from '@/lib/use-funnel-track';
import { useState } from 'react';

/**
 * The situation-landing offer form — the stacked card from the Aug 2026
 * reason-page handoff. The page already knows why the seller is here, so
 * the form never asks: the situation is fixed per route and submitted with
 * the intake. Per the founder's ask (22 Aug) it captures the same pricing
 * inputs the old chat flow captured — property type, bedrooms, condition,
 * timeline, optional asking price and notes — as one-tap chips across four
 * short screens. Only address, property type, name and email are required.
 *
 * `contactFirst` is the ad page version (/inherited, founder, 13 Dec 2026:
 * Meta instant forms gave an email and nothing else). It asks name, phone
 * and email FIRST and saves them straight away (/api/quote/start), so a
 * seller who stops part-way still leaves a number to call. Every field is
 * required, the optional asking price and notes are left out, and the
 * page's own qualifying questions (`questions`) come last. The finished
 * form fills in that same enquiry (`startedQuoteId`), never a second one.
 */

export type QualifyingQuestion = {
  /** Stored in the enquiry's notes as "<q>: <answer>". */
  q: string;
  /** What the seller reads above the chips. */
  prompt: string;
  options: string[];
};

const PROPERTY_TYPES = [
  { label: 'Terraced', value: 'terraced_house' },
  { label: 'Semi-detached', value: 'semi_detached' },
  { label: 'Detached', value: 'detached' },
  { label: 'Flat', value: 'flat' },
  { label: 'Other', value: 'other' },
] as const;

const BEDROOMS = [
  { label: '1', value: 1 },
  { label: '2', value: 2 },
  { label: '3', value: 3 },
  { label: '4', value: 4 },
  { label: '5+', value: 5 },
] as const;

/** Condition on the same 1–10 scale the AVM has always consumed. */
const CONDITIONS = [
  { label: 'Excellent', value: 9 },
  { label: 'Good', value: 7 },
  { label: 'Liveable but dated', value: 5 },
  { label: 'Needs work', value: 4 },
  { label: 'Needs full renovation', value: 2 },
] as const;

const TIMELINES = [
  { label: 'As soon as possible', value: 14 },
  { label: 'One to two months', value: 45 },
  { label: 'Three months or more', value: 90 },
  { label: 'No fixed timeline', value: 0 },
] as const;

const POSTCODE_RE = /([A-Z]{1,2}\d{1,2}[A-Z]?)\s*(\d[A-Z]{2})/i;
const EMAIL_RE = /^\S+@\S+\.\S+$/;
const NON_DIGITS_RE = /[^0-9]/g;
/** A UK number has 10 or 11 digits; +44 makes 12. */
const isPhone = (p: string) => p.replace(NON_DIGITS_RE, '').length >= 10;

const INPUT =
  'w-full rounded-[2px] border border-[#D9D0BC] bg-cream px-4 py-3.5 text-[16px] text-forest outline-none transition focus:border-leaf focus:shadow-[0_0_0_3px_rgba(46,125,91,0.15)]';
const PILL =
  'mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-leaf px-7 py-3.5 font-semibold text-[15px] text-white transition hover:bg-leaf-dark disabled:cursor-not-allowed disabled:opacity-60';
const CHIP =
  'cursor-pointer rounded-full border px-4 py-2.5 text-[14px] transition';
const CHIP_OFF =
  'border-[#D9D0BC] bg-cream text-forest hover:border-leaf hover:bg-white';
const CHIP_ON = 'border-leaf bg-leaf text-white';

function StepLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 text-[#8B9489] text-[10.5px] uppercase tracking-[0.2em] [font-family:var(--font-courier)]">
      {children}
    </p>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="cursor-pointer text-[13px] text-leaf underline underline-offset-[3px]"
      onClick={onClick}
      type="button"
    >
      Back
    </button>
  );
}

type Step =
  | 'address'
  | 'property'
  | 'condition'
  | 'contact'
  | 'questions'
  | 'done';

export function SituationOfferForm({
  situation,
  triggerLabel,
  source,
  contactFirst = false,
  questions = [],
}: {
  situation: SituationValue;
  triggerLabel: string;
  source: string;
  contactFirst?: boolean;
  questions?: QualifyingQuestion[];
}) {
  const firstStep: Step = contactFirst ? 'contact' : 'address';
  const [step, setStep] = useState<Step>(firstStep);
  const [startedQuoteId, setStartedQuoteId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [booking, setBooking] = useState<BookingLink | null>(null);
  const [address, setAddress] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [bedrooms, setBedrooms] = useState<number | null>(null);
  const [condition, setCondition] = useState<number | null>(null);
  const [urgencyDays, setUrgencyDays] = useState<number | null>(null);
  const [askingPrice, setAskingPrice] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const track = useFunnelTrack();

  /** A Continue that passed its check, counted like the homepage form's
   *  (forward progress only, nothing typed). These are the paid landing
   *  pages, so the ad tags need every step. */
  const advance = (next: Step) => {
    track(
      step === firstStep ? 'situation_form_started' : 'situation_form_step',
      {
        situation,
        step: next,
        contact_first: contactFirst || undefined,
      }
    );
    setStep(next);
  };

  /**
   * Contact details first (ad page): save them now, so a seller who stops at
   * the property questions still leaves a number. A failed save never stops
   * the seller: the finished form saves everything anyway.
   */
  const saveContact = async () => {
    setSending(true);
    try {
      const res = await fetch('/api/quote/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactName: name,
          contactEmail: email,
          contactPhone: phone,
          situation,
          triggerLabel,
          submissionSource: source,
          leadSource: leadSource(),
        }),
      });
      if (res.ok) {
        const json = (await res.json().catch(() => null)) as {
          quoteId?: unknown;
        } | null;
        if (typeof json?.quoteId === 'string') {
          setStartedQuoteId(json.quoteId);
        }
        // The lead exists now (we can call them), so this is the moment
        // the ad tags count it: Meta and Google learn to find people who
        // leave a phone number, not just an email.
        void sendLead(source, { name, email, phone, postcode: '' });
      }
    } catch {
      // Carry on: the last screen saves everything.
    } finally {
      setSending(false);
    }
    advance('address');
  };

  const submit = async () => {
    setSending(true);
    setError(null);
    const m = address.match(POSTCODE_RE);
    const postcode = m ? `${m[1]} ${m[2]}`.toUpperCase() : '';
    const askingDigits = askingPrice.replace(NON_DIGITS_RE, '');
    // Funnel properties only, as on the homepage form: the outward code
    // places a lead on a map of districts, never at a door.
    const funnel = {
      situation,
      source,
      property_type: propertyType,
      bedrooms: bedrooms ?? undefined,
      condition: condition ?? undefined,
      urgency_days: urgencyDays ?? undefined,
      outward_code: m ? m[1].toUpperCase() : undefined,
      has_asking_price: askingDigits.length > 0,
      has_notes: notes.trim().length > 0,
    };
    try {
      const res = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address,
          postcode,
          propertyType,
          bedrooms: bedrooms ?? undefined,
          condition: condition ?? undefined,
          urgencyDays: urgencyDays || undefined,
          role: 'seller',
          situation,
          contactName: name,
          contactEmail: email,
          contactPhone: phone || undefined,
          askingPricePence: askingDigits
            ? Number(askingDigits) * 100
            : undefined,
          notes: notes.trim() || undefined,
          answers: questions.length
            ? questions.map((x) => ({ q: x.q, a: answers[x.q] ?? '' }))
            : undefined,
          startedQuoteId: startedQuoteId ?? undefined,
          triggerLabel,
          submissionSource: source,
          leadSource: leadSource(),
        }),
      });
      if (!res.ok) {
        track('situation_form_failed', { ...funnel, status: res.status });
        throw new Error(`HTTP ${res.status}`);
      }
      track('situation_form_submitted', funnel);
      if (!startedQuoteId) {
        void sendLead(source, { name, email, phone, postcode });
      }
      setBooking(readBookingLink(await res.json().catch(() => null)));
      setStep('done');
    } catch {
      setError(
        'That didn’t go through. Try again, or email us and a person will pick it up within 24 hours.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="scroll-mt-24 rounded-[2px] border border-hair bg-white px-6 pt-6 pb-5"
      id="offer"
    >
      {step === 'address' && (
        <div>
          <StepLabel>Start with the address</StepLabel>
          <input
            aria-label="House number and postcode"
            className={INPUT}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="House number and postcode"
            type="text"
            value={address}
          />
          <button
            className={PILL}
            onClick={() => {
              if (!POSTCODE_RE.test(address)) {
                setError('We need a full UK postcode to look the property up.');
                return;
              }
              setError(null);
              advance('property');
            }}
            type="button"
          >
            Continue <span aria-hidden>→</span>
          </button>
          <p className="mt-3.5 text-[13px] text-stone-600 leading-[1.55]">
            {contactFirst ? (
              <>
                A few quick questions about the home, then you can pick a time
                to talk. <BackLink onClick={() => setStep('contact')} />
              </>
            ) : (
              <>
                Three quick questions after this. Anthony reads it himself,
                within 24 hours, Monday to Friday. No figure until we&rsquo;ve
                stood in the house.
              </>
            )}
          </p>
        </div>
      )}

      {step === 'property' && (
        <div>
          <StepLabel>What kind of property?</StepLabel>
          <div className="flex flex-wrap gap-2">
            {PROPERTY_TYPES.map((t) => (
              <button
                aria-pressed={propertyType === t.value}
                className={`${CHIP} ${propertyType === t.value ? CHIP_ON : CHIP_OFF}`}
                key={t.label}
                onClick={() => setPropertyType(t.value)}
                type="button"
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="mt-4 mb-2 text-[13px] text-stone-600">
            How many bedrooms?
          </p>
          <div className="flex flex-wrap gap-2">
            {BEDROOMS.map((b) => (
              <button
                aria-pressed={bedrooms === b.value}
                className={`${CHIP} ${bedrooms === b.value ? CHIP_ON : CHIP_OFF}`}
                key={b.label}
                onClick={() => setBedrooms(b.value)}
                type="button"
              >
                {b.label}
              </button>
            ))}
          </div>
          <button
            className={PILL}
            onClick={() => {
              if (!propertyType) {
                setError('Pick the type that fits best.');
                return;
              }
              if (contactFirst && bedrooms === null) {
                setError('Pick the number of bedrooms.');
                return;
              }
              setError(null);
              advance('condition');
            }}
            type="button"
          >
            Continue <span aria-hidden>→</span>
          </button>
          <p className="mt-3.5 text-[13px] text-stone-600 leading-[1.55]">
            <BackLink onClick={() => setStep('address')} />
          </p>
        </div>
      )}

      {step === 'condition' && (
        <div>
          <StepLabel>Condition and timing</StepLabel>
          <div className="flex flex-wrap gap-2">
            {CONDITIONS.map((c) => (
              <button
                aria-pressed={condition === c.value}
                className={`${CHIP} ${condition === c.value ? CHIP_ON : CHIP_OFF}`}
                key={c.label}
                onClick={() => setCondition(c.value)}
                type="button"
              >
                {c.label}
              </button>
            ))}
          </div>
          <p className="mt-4 mb-2 text-[13px] text-stone-600">
            How quickly does this need to move?
          </p>
          <div className="flex flex-wrap gap-2">
            {TIMELINES.map((t) => (
              <button
                aria-pressed={urgencyDays === t.value}
                className={`${CHIP} ${urgencyDays === t.value ? CHIP_ON : CHIP_OFF}`}
                key={t.label}
                onClick={() => setUrgencyDays(t.value)}
                type="button"
              >
                {t.label}
              </button>
            ))}
          </div>
          {contactFirst ? null : (
            <input
              aria-label="Asking price, if it is on the market (optional)"
              className={`${INPUT} mt-4`}
              onChange={(e) => setAskingPrice(e.target.value)}
              placeholder="Asking price, if it’s on the market (optional)"
              type="text"
              value={askingPrice}
            />
          )}
          <button
            className={PILL}
            disabled={sending}
            onClick={() => {
              if (contactFirst) {
                if (condition === null) {
                  setError('Pick the condition that fits best.');
                  return;
                }
                if (urgencyDays === null) {
                  setError('Pick how quickly this needs to move.');
                  return;
                }
                setError(null);
                if (questions.length) {
                  advance('questions');
                } else {
                  submit();
                }
                return;
              }
              setError(null);
              advance('contact');
            }}
            type="button"
          >
            {contactFirst && !questions.length && sending
              ? 'Sending…'
              : 'Continue'}{' '}
            <span aria-hidden>→</span>
          </button>
          <p className="mt-3.5 text-[13px] text-stone-600 leading-[1.55]">
            <BackLink onClick={() => setStep('property')} />
          </p>
        </div>
      )}

      {step === 'contact' && (
        <div>
          <StepLabel>Where can we reach you?</StepLabel>
          <input
            aria-label="Your name"
            className={INPUT}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            type="text"
            value={name}
          />
          <input
            aria-label="Phone"
            className={`${INPUT} mt-2.5`}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={contactFirst ? 'Phone, so we can call you' : 'Phone'}
            type="tel"
            value={phone}
          />
          <input
            aria-label="Email address"
            className={`${INPUT} mt-2.5`}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email, where the written offer goes"
            type="email"
            value={email}
          />
          {contactFirst ? null : (
            <textarea
              aria-label="Anything we should know? (optional)"
              className={`${INPUT} mt-2.5 resize-none`}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything we should know? (optional)"
              rows={2}
              value={notes}
            />
          )}
          <button
            className={PILL}
            disabled={sending}
            onClick={() => {
              if (!name.trim()) {
                setError('A name helps us know who to ask for.');
                return;
              }
              if (contactFirst && !isPhone(phone)) {
                setError('We need a phone number so we can call you back.');
                return;
              }
              if (!EMAIL_RE.test(email)) {
                setError(
                  'The written offer arrives by email, so we need a working address.'
                );
                return;
              }
              setError(null);
              if (contactFirst) {
                saveContact();
              } else {
                submit();
              }
            }}
            type="button"
          >
            {sending ? 'Sending…' : contactFirst ? 'Continue' : 'Send'}{' '}
            <span aria-hidden>→</span>
          </button>
          <p className="mt-3.5 text-[13px] text-stone-600 leading-[1.55]">
            No obligation, and no fees at any point.
            {contactFirst ? (
              ' A person reads every enquiry.'
            ) : (
              <>
                {' '}
                <BackLink onClick={() => setStep('condition')} />
              </>
            )}
          </p>
        </div>
      )}

      {step === 'questions' && (
        <div>
          <StepLabel>Last few questions</StepLabel>
          {questions.map((x, i) => (
            <div key={x.q}>
              <p
                className={`${i === 0 ? '' : 'mt-4 '}mb-2 text-[13px] text-stone-600`}
              >
                {x.prompt}
              </p>
              <div className="flex flex-wrap gap-2">
                {x.options.map((o) => (
                  <button
                    aria-pressed={answers[x.q] === o}
                    className={`${CHIP} ${answers[x.q] === o ? CHIP_ON : CHIP_OFF}`}
                    key={o}
                    onClick={() => setAnswers((a) => ({ ...a, [x.q]: o }))}
                    type="button"
                  >
                    {o}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button
            className={PILL}
            disabled={sending}
            onClick={() => {
              if (questions.some((x) => !answers[x.q])) {
                setError('Pick one answer for each question.');
                return;
              }
              setError(null);
              submit();
            }}
            type="button"
          >
            {sending ? 'Sending…' : 'Send'} <span aria-hidden>→</span>
          </button>
          <p className="mt-3.5 text-[13px] text-stone-600 leading-[1.55]">
            <BackLink onClick={() => setStep('condition')} />
          </p>
        </div>
      )}

      {step === 'done' && contactFirst && booking ? (
        // Ad page: the booking page is the next step, so it leads. The
        // 24-hour promise still stands underneath it (docs/BOOKING.md:
        // an extra, never a replacement).
        <div>
          <StepLabel>Enquiry received</StepLabel>
          <p className="font-semibold font-serif text-[19px] text-forest">
            Thank you. Now pick a time to talk.
          </p>
          <p className="mt-2.5 text-[13.5px] text-stone-600 leading-relaxed">
            Choose a time that suits you, and we will call you then.
          </p>
          <BookCallLink booking={booking} buttonOnly place="ad_page_form" />
          <p className="mt-4 border-[#EFE9DB] border-t pt-4 text-[13px] text-stone-600 leading-relaxed">
            Rather we called you? One of us will be in touch within 24 hours,
            Monday to Friday. No figure until we&rsquo;ve stood in the house;
            once we have, your written offer follows within two working days.
          </p>
        </div>
      ) : null}

      {step === 'done' && !(contactFirst && booking) && (
        <div>
          <StepLabel>Enquiry received</StepLabel>
          <p className="font-semibold font-serif text-[19px] text-forest">
            Thank you. We will be in touch.
          </p>
          <p className="mt-2.5 text-[13.5px] text-stone-600 leading-relaxed">
            One of us will come back to you within 24 hours, Monday to Friday,
            to talk through your situation and arrange a time to come and see
            the property. No figure until we&rsquo;ve stood in the house; once
            we have, your written offer follows within two working days.
          </p>
          <BookCallLink booking={booking} place="situation_offer_form" />
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-[2px] border border-wax/40 bg-wax/5 p-2.5 text-[13px] text-forest">
          {error}
        </p>
      )}

      <p className="mt-4 border-[#EFE9DB] border-t pt-4 font-serif text-[12.5px] text-stone-500 leading-[1.6]">
        Property Redress Scheme &middot; HMRC AML supervised
      </p>
    </div>
  );
}
