// Public deal-timeline page. No login. Anyone with the link sees every
// update in real time. This is the transparency moat made literal.

import { BookCallLink } from '@/components/book-call-link';
import { LogoLockup } from '@/components/brand';
import { replyPromise } from '@/lib/holiday';
import { stillToCome } from '@/lib/still-to-come';
import { brand } from '@repo/brand';
import { findBookedCall, formatUkTime } from '@repo/calendly/booking';
import { callOf } from '@repo/calendly/calls';
import { getSellerBookingLink } from '@repo/calendly/settings';
import { database } from '@repo/database';
import { cardOfQuote } from '@repo/database/pipeline';
import { SIGNED_OFFER_NOTIFIER } from '@repo/deal-updates';
import { cn } from '@repo/design-system/lib/utils';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { VendorReplyForm } from './vendor-reply-form';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const t = await database.trackToken.findUnique({
    where: { token },
    include: { quoteRequest: true, deal: true },
  });
  const property =
    t?.quoteRequest?.address ?? t?.deal?.address ?? 'your property';
  return {
    title: `${property}, step by step · Kept`,
    robots: 'noindex',
  };
}

/** The server's clock is not in the UK, so the zone is said out loud. */
const when = (d: Date, withTime = true) =>
  d.toLocaleString('en-GB', {
    dateStyle: 'long',
    ...(withTime ? { timeStyle: 'short' } : {}),
    timeZone: 'Europe/London',
  });

function formatGBP(pence: number) {
  return `£${Math.round(pence / 100).toLocaleString('en-GB')}`;
}

export default async function TrackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const trackToken = await database.trackToken.findUnique({
    where: { token },
    include: {
      quoteRequest: { include: { offer: true } },
      deal: true,
    },
  });

  if (!trackToken) notFound();

  // Bump view count + last viewed
  await database.trackToken
    .update({
      where: { id: trackToken.id },
      data: {
        viewCount: { increment: 1 },
        lastViewedAt: new Date(),
      },
    })
    .catch(() => undefined);

  const updates = await database.dealUpdate.findMany({
    where: {
      OR: [
        trackToken.quoteRequestId
          ? { quoteRequestId: trackToken.quoteRequestId }
          : { id: '__none__' },
        trackToken.dealId ? { dealId: trackToken.dealId } : { id: '__none__' },
      ],
      visibility: 'public',
    },
    orderBy: { createdAt: 'desc' },
  });

  const property = trackToken.quoteRequest
    ? {
        address: trackToken.quoteRequest.address,
        postcode: trackToken.quoteRequest.postcode,
      }
    : trackToken.deal
      ? {
          address: trackToken.deal.address,
          postcode: trackToken.deal.postcode,
        }
      : null;

  // Show the figure only once a person has approved and sent the offer.
  // Before that the quote is an internal draft (founder no-figure rule).
  const offerSentByPerson = updates.some(
    (u) => u.kind === 'offer_sent' && u.notifiedBy === SIGNED_OFFER_NOTIFIER
  );
  const offer = offerSentByPerson ? trackToken.quoteRequest?.offer : null;

  const accepted = updates.find((u) => u.kind === 'offer_accepted');
  const done = updates.some((u) => u.kind === 'completed');
  const heldStill = offer ? offer.lockedUntil.getTime() > Date.now() : false;
  const ahead = stillToCome(updates);

  // "Book a call" while it is still early: an enquiry with no offer sent and
  // no call already booked. Null when no booking page is switched on for
  // sellers (Settings → Booking), so the page reads as before.
  const quoteRequest = trackToken.quoteRequest;
  // A call already booked (logged from Ant's calendar or Calendly): shown
  // as its own card at the top, so the seller sees it before anything else.
  const bookedCall = quoteRequest ? findBookedCall(updates) : null;
  const bookedMeta = (bookedCall?.metadata ?? {}) as Record<string, unknown>;
  const bookedStart =
    typeof bookedMeta.startTime === 'string'
      ? new Date(bookedMeta.startTime)
      : null;
  const bookedWhen =
    bookedStart && !Number.isNaN(bookedStart.getTime())
      ? formatUkTime(bookedStart)
      : null;
  const callStillAhead =
    !bookedStart || bookedStart.getTime() > Date.now() - 60 * 60 * 1000;

  // A time they picked on our own page: held until one of us says yes.
  const dealId =
    trackToken.dealId ??
    (quoteRequest
      ? await cardOfQuote(database, quoteRequest.id).catch(() => null)
      : null);
  const picked = dealId
    ? await callOf(database, dealId).catch(() => null)
    : null;
  const pickedAhead =
    picked && new Date(picked.record.at).getTime() > Date.now() ? picked : null;

  const booking =
    quoteRequest && !offerSentByPerson && !bookedCall && !pickedAhead
      ? await getSellerBookingLink({
          refId: quoteRequest.id,
          quoteRequestId: quoteRequest.id,
          name: quoteRequest.contactName,
          email: quoteRequest.contactEmail,
        })
      : null;

  const squash = (x: string) => x.replace(/\s/g, '').toUpperCase();
  const postcodeToShow =
    property && !squash(property.address).includes(squash(property.postcode))
      ? property.postcode
      : null;

  return (
    <>
      <header className="border-hair border-b bg-cream">
        <div className="mx-auto flex min-h-16 max-w-[46rem] items-center px-5">
          <LogoLockup href="/sell" />
        </div>
      </header>
      <main
        className="mx-auto max-w-[46rem] px-5 pt-8 pb-16 md:pt-12"
        id="main"
      >
        <p className="t-body">Your sale, step by step</p>
        <h1 className="t-title mt-1 break-words text-forest">
          {property?.address ?? 'Your sale'}
        </h1>
        {postcodeToShow && <p className="t-body mt-1">{postcodeToShow}</p>}

        {offer && (
          <section className="mt-8 rounded-[4px] border border-hair bg-white p-6 sm:p-8">
            <h2 className="font-semibold text-[1rem] text-forest">
              Our cash offer
            </h2>
            <p className="mt-1 font-bold font-serif text-[clamp(2.75rem,2rem+4vw,4rem)] text-forest leading-none tracking-[-0.025em]">
              {formatGBP(offer.offerPence)}
            </p>
            <p className="t-body mt-4">
              {accepted
                ? `You accepted it on ${when(accepted.createdAt, false)}.`
                : heldStill
                  ? `We hold it until ${when(offer.lockedUntil)}.`
                  : `We held it until ${when(offer.lockedUntil)}. Still thinking? Write to us below.`}
            </p>
            {!done && (
              <>
                {/* An aim, never a promise: searches and the other solicitor are
                not in our hands (founder, 27 Dec 2026: no false view of how
                long things take). */}
                <p className="t-body mt-1">
                  We aim to complete {offer.completionDays} days after you
                  accept. The legal work can take longer. If it does, we will
                  tell you here.
                </p>
              </>
            )}
          </section>
        )}

        {pickedAhead && !offerSentByPerson && (
          <section className="mt-8 rounded-[4px] border border-hair bg-white p-6 sm:p-8">
            <h2 className="font-semibold text-[1rem] text-forest">
              {pickedAhead.record.status === 'confirmed'
                ? 'Your call is confirmed'
                : 'We are holding this time for you'}
            </h2>
            <p className="t-title mt-1 text-forest">
              {formatUkTime(new Date(pickedAhead.record.at))}
            </p>
            <p className="t-body mt-3">
              {pickedAhead.record.status === 'confirmed'
                ? 'We will ring you then.'
                : 'It is not fixed yet. We still have to check it and confirm.'}{' '}
              <Link className="link" href={`/call/${token}`}>
                Change or cancel it
              </Link>
            </p>
          </section>
        )}

        {bookedCall && callStillAhead && !offerSentByPerson && (
          <section className="mt-8 rounded-[4px] border border-hair bg-white p-6 sm:p-8">
            <h2 className="font-semibold text-[1rem] text-forest">
              Your call is booked
            </h2>
            <p className="t-title mt-1 text-forest">
              {bookedWhen ?? 'See your invite for the time'}
            </p>
            {bookedWhen && <p className="t-body">UK time</p>}
            <p className="t-body mt-3">
              The invite is in your email. Need to change it? Use that invite.
              This page catches up within half an hour.
            </p>
          </section>
        )}

        {booking && (
          <section className="mt-8 rounded-[4px] border border-hair bg-white p-6 sm:p-8">
            <h2 className="t-sub text-forest">
              Next: a call to talk it through
            </h2>
            <p className="t-body mt-2">
              We will be in touch {replyPromise()}. If you would rather pick the
              time, book it here.
            </p>
            <BookCallLink booking={booking} buttonOnly place="track_page" />
          </section>
        )}

        <h2 className="t-sub mt-12 text-forest">What has happened so far</h2>
        {updates.length === 0 ? (
          <p className="t-body mt-3">
            Nothing yet. Each step will show here as it happens.
          </p>
        ) : (
          <ol className="mt-6">
            {updates.map((u, i) => (
              <li className="relative flex gap-4 pb-8 last:pb-0" key={u.id}>
                {i < updates.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-3 bottom-[-0.75rem] left-[0.5625rem] w-0.5 bg-leaf"
                  />
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative mt-1.5 h-5 w-5 shrink-0 rounded-full border-2 border-leaf',
                    i === 0 ? 'bg-cream p-[0.1875rem]' : 'bg-leaf'
                  )}
                >
                  {i === 0 && (
                    <span className="block h-full w-full rounded-full bg-leaf" />
                  )}
                </span>
                <div className="min-w-0">
                  <h3 className="t-sub text-forest">{u.title}</h3>
                  <p className="t-small mt-0.5">{when(u.createdAt)}</p>
                  {u.detail && (
                    <p className="t-body mt-2 whitespace-pre-line">
                      {u.detail}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        <p className="t-small mt-6">
          Newest first. Come back to this page any time to see where things are.
        </p>

        {ahead.length > 0 && (
          <>
            <h2 className="t-sub mt-12 text-forest">Still to come</h2>
            <ol className="mt-5 grid gap-3">
              {ahead.map((step) => (
                <li className="t-body flex gap-4" key={step}>
                  <span
                    aria-hidden="true"
                    className="mt-1 h-5 w-5 shrink-0 rounded-full border-2 border-edge"
                  />
                  {step}
                </li>
              ))}
            </ol>
          </>
        )}

        <section className="mt-14 border-hair border-t pt-10">
          <h2 className="t-sub text-forest">Ask us anything</h2>
          <p className="t-body mt-2 max-w-[60ch]">
            Anyone with this link sees the same page at the same time: you, your
            solicitor, an agent if there is one. That includes the price, once
            there is one, so share it only with people you trust.
          </p>
          <p className="t-body mt-3">
            If something looks wrong, or you want to know more, write to us here
            or at{' '}
            <a className="link" href={`mailto:${brand.email}`}>
              {brand.email}
            </a>
            .
          </p>
          <VendorReplyForm promise={replyPromise()} token={token} />
          <p className="t-small mt-3">
            <Link className="link" href="/legal/privacy">
              How we use what you tell us
            </Link>
          </p>
        </section>

        <p className="t-small mt-14 border-hair border-t pt-6">
          Kept &middot; Property Redress Scheme (PRS) &middot; HMRC AML
          supervised
        </p>
      </main>
    </>
  );
}
