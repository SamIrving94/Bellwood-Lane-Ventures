// Public deal-timeline page. No login. Anyone with the link sees every
// update in real time. This is the transparency moat made literal.

import { BookCallLink } from '@/components/book-call-link';
import { findBookedCall, formatUkTime } from '@repo/calendly/booking';
import { callOf } from '@repo/calendly/calls';
import { getSellerBookingLink } from '@repo/calendly/settings';
import { database } from '@repo/database';
import { cardOfQuote } from '@repo/database/pipeline';
import { SIGNED_OFFER_NOTIFIER } from '@repo/deal-updates';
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
    title: `Live timeline · ${property} · Kept`,
    robots: 'noindex',
  };
}

const KIND_LABEL: Record<string, string> = {
  quote_requested: 'Quote received',
  offer_sent: 'Offer issued',
  offer_accepted: 'Offer accepted',
  offer_declined: 'Offer declined',
  offer_expired: 'Offer expired',
  solicitor_instructed: 'Solicitor instructed',
  searches_ordered: 'Searches ordered',
  survey_scheduled: 'Survey scheduled',
  survey_completed: 'Survey completed',
  enquiries_raised: 'Enquiries raised',
  enquiries_resolved: 'Enquiries resolved',
  exchange_target_set: 'Exchange target',
  exchanged: 'Contracts exchanged',
  completion_target_set: 'Completion target',
  completed: 'Completion confirmed',
  delay: 'Delay',
  founder_review: 'Founder review',
  resale_listed: 'Resale listed',
  note: 'Update',
};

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

  return (
    <main className="min-h-screen bg-cream px-6 py-16 md:px-12 md:py-24">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/instant-offer"
          className="inline-flex items-center gap-2 font-serif text-[13px] text-stone-500 transition hover:text-leaf"
        >
          <span aria-hidden>←</span> wearekept.co.uk
        </Link>

        <p className="mt-12 font-serif text-[13px] text-leaf">
          Live timeline · transparent
        </p>
        <h1
          className="mt-3 font-semibold font-serif text-forest leading-[1.05] tracking-[-0.025em]"
          style={{ fontSize: 'clamp(36px, 5vw, 56px)' }}
        >
          {property?.address ?? 'Your sale'}
        </h1>
        {property && (
          <p className="mt-2 font-mono text-[12px] text-stone-500">
            {property.postcode}
          </p>
        )}

        {/* Headline offer card */}
        {offer && (
          <div className="mt-10 rounded-2xl border-2 border-leaf/40 bg-soft p-7">
            <p className="font-serif text-[13px] text-stone-500">Cash offer</p>
            <p className="mt-2 font-semibold font-serif text-[48px] text-forest leading-none tracking-[-0.025em] md:text-[64px]">
              {formatGBP(offer.offerPence)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 font-mono text-[12px]">
              <span className="text-stone-500">
                Locked until{' '}
                {offer.lockedUntil.toLocaleString('en-GB', {
                  dateStyle: 'long',
                  timeStyle: 'short',
                })}
              </span>
              <span className="text-stone-300">·</span>
              <span className="text-forest">
                Target {offer.completionDays} days to completion
              </span>
            </div>
          </div>
        )}

        {pickedAhead && !offerSentByPerson && (
          <div className="mt-10 rounded-2xl border-2 border-leaf/40 bg-soft p-7">
            <p className="font-serif text-[13px] text-leaf">
              {pickedAhead.record.status === 'confirmed'
                ? 'Your call is confirmed'
                : 'We are holding this time for you'}
            </p>
            <p className="mt-2 font-semibold font-serif text-[28px] text-forest leading-tight">
              {formatUkTime(new Date(pickedAhead.record.at))}
            </p>
            <p className="mt-3 text-[14px] text-stone-600 leading-relaxed">
              {pickedAhead.record.status === 'confirmed'
                ? 'We will ring you then.'
                : 'It is not fixed yet. We still have to check it and confirm.'}{' '}
              <Link href={`/call/${token}`} className="text-leaf underline">
                Change or cancel it
              </Link>
            </p>
          </div>
        )}

        {bookedCall && callStillAhead && !offerSentByPerson && (
          <div className="mt-10 rounded-2xl border-2 border-leaf/40 bg-soft p-7">
            <p className="font-serif text-[13px] text-leaf">
              Your call is booked
            </p>
            <p className="mt-2 font-semibold font-serif text-[28px] text-forest leading-tight">
              {bookedWhen ?? 'See your invite for the time'}
            </p>
            {bookedWhen && (
              <p className="mt-1 font-mono text-[12px] text-stone-500">
                UK time
              </p>
            )}
            <p className="mt-3 text-[14px] text-stone-600 leading-relaxed">
              The invite is in your email. Need to change it? Use that invite.
              This page catches up within half an hour.
            </p>
          </div>
        )}

        {booking && (
          <div className="mt-10 rounded-2xl border border-stone-200 bg-white p-7">
            <p className="font-serif text-[13px] text-leaf">Next step</p>
            <p className="mt-2 font-semibold font-serif text-[22px] text-forest">
              A call to talk it through
            </p>
            <p className="mt-2 text-[14px] text-stone-600 leading-relaxed">
              We will be in touch within 24 hours, Monday to Friday. If you
              would rather pick the time, book it here.
            </p>
            <BookCallLink booking={booking} place="track_page" buttonOnly />
          </div>
        )}

        {/* Live status pill */}
        <div className="mt-10 flex items-center gap-3">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf-dark opacity-70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-leaf-dark" />
          </span>
          <span className="font-serif text-[13px] text-stone-600">
            Live · refresh any time to see new events
          </span>
        </div>

        {/* Timeline */}
        <ol className="mt-10 space-y-0 border-stone-200 border-l-2">
          {updates.length === 0 ? (
            <li className="ml-6 py-6 text-sm text-stone-500">
              No updates yet. New events will appear here as the deal
              progresses.
            </li>
          ) : (
            updates.map((u, i) => (
              <li
                key={u.id}
                className={`relative ml-6 ${i === 0 ? 'pb-8' : 'py-8'}`}
              >
                <span
                  className={`-left-[33px] absolute top-8 flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                    i === 0
                      ? 'border-leaf bg-leaf'
                      : 'border-stone-300 bg-cream'
                  }`}
                >
                  {i === 0 && (
                    <span className="block h-1.5 w-1.5 rounded-full bg-white" />
                  )}
                </span>
                <p className="font-serif text-[13px] text-leaf">
                  {KIND_LABEL[u.kind] ?? u.kind}
                </p>
                <h2 className="mt-2 font-semibold font-serif text-2xl leading-tight">
                  {u.title}
                </h2>
                {u.detail && (
                  <p className="mt-3 text-[15px] text-stone-700 leading-relaxed">
                    {u.detail}
                  </p>
                )}
                <p className="mt-3 font-mono text-[11px] text-stone-500">
                  {u.createdAt.toLocaleString('en-GB', {
                    dateStyle: 'long',
                    timeStyle: 'short',
                  })}
                </p>
              </li>
            ))
          )}
        </ol>

        <hr className="my-16 border-stone-200" />

        <section>
          <p className="font-serif text-[13px] text-stone-500">
            Why this page exists
          </p>
          <p className="mt-4 text-[15px] text-stone-700 leading-relaxed">
            Most cash buyers go silent between offer and completion. We
            don&rsquo;t. Every party in the chain — seller, agent, solicitor —
            sees this same timeline at the same moment.
          </p>
          <p className="mt-4 text-[15px] text-stone-700 leading-relaxed">
            If anything looks wrong, reply to any of our emails or contact{' '}
            <a
              href="mailto:sam@wearekept.co.uk"
              className="text-leaf underline"
            >
              sam@wearekept.co.uk
            </a>{' '}
            — or use the form below.
          </p>

          <VendorReplyForm token={token} />
        </section>

        <p className="mt-12 font-serif text-[13px] text-stone-400">
          Kept · Property Redress Scheme (PRS) · HMRC AML supervised
        </p>
      </div>
    </main>
  );
}
