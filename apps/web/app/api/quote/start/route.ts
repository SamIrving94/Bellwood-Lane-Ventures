import { notifyDeal } from '@repo/push';
import { SAVE_LIMIT_MS, rescueEnquiry } from '@/lib/enquiry-rescue';
import {
  earlierEnquiry,
  idTaken,
  isFormId,
  sameEmail,
} from '@/lib/started-enquiry';
import {
  LIMITS,
  checkRateLimit,
  clientIp,
  retryAfterSeconds,
} from '@/lib/rate-limit';
import {
  leadSourceColumns,
  sanitizeLeadSource,
} from '@repo/analytics/lead-source';
import { database } from '@repo/database';
import { withFirstZero } from '@repo/database/phone';
import {
  ADDRESS_NOT_GIVEN,
  correctContactOnDeal,
  ensureDealForQuote,
} from '@repo/database/pipeline';
import { withinTime } from '@repo/database/within-time';
import { NextResponse, after } from 'next/server';
import { z } from 'zod';

/**
 * The first screen of every seller form (situation pages, /sell, /inherited):
 * name, phone and email,
 * all required, saved the moment the seller presses Continue.
 *
 * Why (founder, 13 Dec 2026): Meta instant forms gave us an email and
 * nothing else, so a lead could not be called. Asking for contact details
 * FIRST, and saving them straight away, means a seller who stops at the
 * property questions still leaves a number we can ring.
 *
 * What it saves: a QuoteRequest in `draft`, with no address (the same
 * "Address not given yet" a Meta lead has; never a guessed one), and its
 * pipeline card. No email goes to the seller here: they get the usual
 * "We have your details" email when they finish (/api/quote, which fills
 * in this same row via `startedQuoteId`).
 *
 * The form chooses the row's id (lib/started-enquiry.ts), so sending this
 * again, or with a corrected number, changes the row it made the first time.
 */

const InputSchema = z.object({
  contactName: z.string().trim().min(1).max(200),
  contactEmail: z.string().trim().email().max(320),
  contactPhone: z
    .string()
    .trim()
    .min(7)
    .max(40)
    .refine((p) => p.replace(/\D/g, '').length >= 10, 'Not a phone number')
    .transform(withFirstZero),
  situation: z.enum([
    'probate',
    'chain_break',
    'repossession',
    'relocation',
    'short_lease',
    'problem_property',
    'other',
  ]),
  triggerLabel: z.string().max(200).optional(),
  submissionSource: z.string().max(100).optional(),
  leadSource: z.unknown().optional(),
  startedQuoteId: z.string().max(64).optional(),
});

export async function POST(request: Request) {
  const ip = clientIp(request) ?? 'anonymous';
  const ipLimit = await checkRateLimit(LIMITS.quoteByIp, `ip:${ip}`);
  if (!ipLimit.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      {
        status: 429,
        headers: { 'Retry-After': retryAfterSeconds(ipLimit.resetAt) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const parsed = InputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const input = parsed.data;

  const earlier = await earlierEnquiry(
    input.startedQuoteId,
    input.contactEmail
  );
  // Finished already: this is an old send turning up late.
  if (earlier && !earlier.unfinished) {
    return NextResponse.json({ quoteId: earlier.id });
  }

  // Not for the same enquiry again: a shaky signal must not use up the tries
  // the finished form needs. A new email address on it does count.
  const emailLimit =
    earlier && sameEmail(earlier.contactEmail, input.contactEmail)
      ? null
      : await checkRateLimit(
          LIMITS.quoteByEmail,
          `email:${input.contactEmail.toLowerCase()}`
        );
  if (emailLimit && !emailLimit.ok) {
    return NextResponse.json(
      { error: 'Too many requests for this email address.' },
      {
        status: 429,
        headers: { 'Retry-After': retryAfterSeconds(emailLimit.resetAt) },
      }
    );
  }

  const notes = [
    input.triggerLabel ? `Trigger: ${input.triggerLabel}` : null,
    input.submissionSource ? `Source: ${input.submissionSource}` : null,
    'Gave contact details on the website form. Address not given yet: if the form is not finished, ask on the call.',
  ]
    .filter(Boolean)
    .join('\n');

  if (earlier) {
    try {
      await withinTime(
        database.quoteRequest.update({
          where: { id: earlier.id },
          data: {
            contactName: input.contactName,
            contactEmail: input.contactEmail,
            contactPhone: input.contactPhone,
          },
          select: { id: true },
        }),
        SAVE_LIMIT_MS
      );
    } catch (err) {
      // The new number may be the only right one, so it goes by email.
      console.error('[quote/start] DB update failed', err);
      await rescueEnquiry(input, 'started');
      return NextResponse.json(
        { error: 'Could not save your details. Please try again.' },
        { status: 500 }
      );
    }
    after(async () => {
      try {
        await correctContactOnDeal(database, earlier.id);
      } catch (err) {
        console.warn('[quote/start] card contact not corrected', err);
      }
    });
    return NextResponse.json({ quoteId: earlier.id });
  }

  let quoteId: string;
  try {
    const quote = await withinTime(
      database.quoteRequest.create({
        data: {
          id: isFormId(input.startedQuoteId) ? input.startedQuoteId : undefined,
          source: 'public_web',
          role: 'seller',
          contactName: input.contactName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          address: ADDRESS_NOT_GIVEN,
          postcode: '',
          sellerSituation: input.situation,
          notes,
          status: 'draft',
        },
        select: { id: true },
      }),
      SAVE_LIMIT_MS
    );
    quoteId = quote.id;
  } catch (err) {
    if (idTaken(err) && input.startedQuoteId) {
      return NextResponse.json({ quoteId: input.startedQuoteId });
    }
    console.error('[quote/start] DB create failed', err);
    // Email their details to the founders instead. Still a failure to the
    // form, which carries on without an id: the last screen sends everything.
    await rescueEnquiry(input, 'started');
    return NextResponse.json(
      { error: 'Could not save your details. Please try again.' },
      { status: 500 }
    );
  }

  const visitSource = sanitizeLeadSource(input.leadSource);
  if (visitSource) {
    try {
      await database.quoteRequestSource.create({
        data: { quoteRequestId: quoteId, ...leadSourceColumns(visitSource) },
      });
    } catch (err) {
      console.warn('[quote/start] lead source not saved (non-fatal)', err);
    }
  }

  // The pipeline card, after the reply (the pipeline-sync cron is the
  // safety net, as for every enquiry).
  after(async () => {
    try {
      const card = await ensureDealForQuote(database, quoteId);
      // A brand-new card buzzes the founders' phones (docs/PHONE-APP.md).
      // Never fatal; skips when push is not set up.
      if (card.outcome === 'created') {
        await notifyDeal('new_lead', card.dealId, { via: 'website form' });
      }
    } catch (err) {
      console.warn(
        '[quote/start] pipeline card failed (sweep will retry)',
        err
      );
    }
  });

  return NextResponse.json({ quoteId });
}
