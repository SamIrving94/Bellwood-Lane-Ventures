import { notifyDeal } from '@repo/push';
import { generateReferralCode } from '@/app/partners/_lib/auth';
import { SAVE_LIMIT_MS, rescueEnquiry } from '@/lib/enquiry-rescue';
import { HOLIDAY_ACK_DETAIL, isHolidayNoticeOn } from '@/lib/holiday';
import {
  LIMITS,
  checkRateLimit,
  clientIp,
  retryAfterSeconds,
} from '@/lib/rate-limit';
import {
  type EarlierEnquiry,
  earlierEnquiry,
  idTaken,
  isFormId,
  sameEmail,
} from '@/lib/started-enquiry';
import { CLAUDE_HAIKU, callClaudeForJson } from '@repo/ai/claude';
import {
  leadSourceColumns,
  sanitizeLeadSource,
} from '@repo/analytics/lead-source';
import { brand } from '@repo/brand';
import { database } from '@repo/database';
import { withFirstZero } from '@repo/database/phone';
import {
  ensureDealForQuote,
  fillDealFromFinishedQuote,
} from '@repo/database/pipeline';
import { withinTime } from '@repo/database/within-time';
import {
  ensureTrackToken,
  getWebOrigin,
  recordDealUpdate,
} from '@repo/deal-updates';
import {
  getSellerBookingLink,
  type SellerBookingLink,
} from '@repo/calendly/settings';
import { sendEmail } from '@repo/email';
import {
  type InstantOfferSituation,
  applyPreflightAdjustment,
  generateInstantOffer,
} from '@repo/instant-offer';
import { runPreflightChecks } from '@repo/property-data/src/propertydata';
import {
  type PropertyType,
  isInsufficientEvidence,
  saveAvmSnapshot,
} from '@repo/valuation';
import { DEFAULT_OFFER_CONFIG } from '@repo/valuation/src/offer-config';
import { NextResponse, after } from 'next/server';
import { z } from 'zod';

/**
 * Offer floor as a fraction of AVM. Read from the offer config the AVM itself
 * uses — never re-typed as a literal here, so founder-facing copy can never
 * quote a threshold the calculator has moved off.
 */
const OFFER_FLOOR_FRACTION = DEFAULT_OFFER_CONFIG.floorFraction;

const InputSchema = z.object({
  address: z.string().min(3),
  postcode: z.string().min(3),
  propertyType: z.enum([
    'terraced_house',
    'semi_detached',
    'detached',
    'flat',
    'other',
  ]),
  bedrooms: z.number().int().min(1).max(10).optional(),
  role: z.enum(['agent', 'seller', 'solicitor', 'other']),
  firmName: z.string().optional(),
  situation: z.enum([
    'probate',
    'chain_break',
    'repossession',
    'relocation',
    'short_lease',
    'problem_property',
    'other',
  ]),
  condition: z.number().int().min(1).max(10).optional(),
  urgencyDays: z.number().int().positive().optional(),
  askingPricePence: z.number().int().positive().optional(),
  contactName: z.string().min(1),
  contactEmail: z.string().email(),
  contactPhone: z.string().transform(withFirstZero).optional(),
  referralCode: z.string().optional(),
  /** UI label of the trigger chip the agent picked. Persisted to notes. */
  triggerLabel: z.string().optional(),
  /** Origin of the submission, e.g. "agent_quick_form" from /save-the-sale. */
  submissionSource: z.string().optional(),
  /** Free-text "anything else?" — drives the LLM triage signal in the inbox. */
  notes: z.string().max(2000).optional(),
  /**
   * Which advert, search or site began the visit (apps/web/lib/lead-source.ts).
   * Deliberately unvalidated here: sanitizeLeadSource cleans it and drops
   * what it does not recognise, so a malformed source can never turn a real
   * enquiry into a 400.
   */
  leadSource: z.unknown().optional(),
  /**
   * The id the form chose for this enquiry. It saves name, phone and email
   * under it first (/api/quote/start), and the finished form fills in that
   * same row instead of making a second one (lib/started-enquiry.ts).
   */
  startedQuoteId: z.string().max(64).optional(),
  /**
   * Qualifying answers with no column of their own (e.g. "Probate stage").
   * Kept in the enquiry's notes, where the founder reads them.
   */
  answers: z
    .array(
      z.object({
        q: z.string().trim().min(1).max(80),
        a: z.string().trim().min(1).max(200),
      })
    )
    .max(8)
    .optional(),
});

const digits = (phone: string | null | undefined) =>
  (phone ?? '').replace(/\D/g, '');

/**
 * This very enquiry, sent and saved before: our reply never reached them, or
 * they pressed Send again. A different address or number is new information,
 * so that is saved as an enquiry of its own.
 */
const isRepeat = (
  earlier: EarlierEnquiry | null,
  input: z.infer<typeof InputSchema>
) =>
  earlier !== null &&
  !earlier.unfinished &&
  earlier.address === input.address &&
  sameEmail(earlier.contactEmail, input.contactEmail) &&
  digits(earlier.contactPhone) === digits(input.contactPhone);

/** What the first send answered. Saves, prices and emails nothing. */
async function answerAgain(
  id: string,
  input: z.infer<typeof InputSchema>
): Promise<NextResponse> {
  const [token, booking] = await Promise.all([
    ensureTrackToken({ quoteRequestId: id }).catch(() => null),
    getSellerBookingLink({
      refId: id,
      name: input.contactName,
      email: input.contactEmail,
    }),
  ]);
  return NextResponse.json({
    quoteId: id,
    trackUrl: token ? `${getWebOrigin()}/track/${token.token}` : null,
    booking,
  });
}

// ────────────────────────────────────────────────────────────────────────────
// LLM triage — runs on every /save-the-sale submission. Returns a short
// summary + urgency signal + watch-outs so Sam can triage in the inbox
// without opening the full record. NEVER load-bearing — null fallback.
// ────────────────────────────────────────────────────────────────────────────

const TriageSchema = z.object({
  summary: z.string().max(400),
  urgencySignal: z.enum(['high', 'medium', 'low']),
  watchOuts: z.array(z.string().max(200)).max(3).default([]),
  recommendedNextStep: z.string().max(300),
});

type TriageResult = z.infer<typeof TriageSchema>;

const TRIAGE_SYSTEM_PROMPT = `You are the head of operations at Kept, a UK property-buying company. An estate agent has just submitted a fall-through deal via /save-the-sale. Your job: produce a 30-second briefing for the founder's inbox.

Output strict JSON only, no prose, no markdown fences. Schema:

{
  "summary": string,            // 1 sentence, plain English, ≤ 25 words. The founder reads this in the queue.
  "urgencySignal": "high" | "medium" | "low",  // independent of the urgencyDays field — based on situation + notes signal
  "watchOuts": string[],        // 0-3 short risk flags, e.g. "short lease", "asking price unrealistic", "no condition rating given"
  "recommendedNextStep": string // 1 sentence, ≤ 20 words, concrete action e.g. "Call the agent — chain has been broken twice"
}

Rules:
- Use ONLY information present in the submission. Do NOT invent.
- "urgencySignal" is high when: imminent completion deadline mentioned, repossession active, vendor in genuine distress, or contradicting info that needs a call.
- "watchOuts" — call out anything that suggests this isn't a clean deal: missing data, asking price out of step with situation, lease-related notes, distressed wording the agent didn't tag.
- "recommendedNextStep" — what should the founder do FIRST? View, call agent, request more info, escalate, decline.
- No marketing fluff. No "AI" or "algorithm" language.`;

async function triageSubmission(input: {
  address: string;
  postcode: string;
  propertyType: string;
  bedrooms?: number;
  condition?: number;
  situation: string;
  urgencyDays?: number;
  askingPricePence?: number;
  role: string;
  firmName?: string;
  triggerLabel?: string;
  notes?: string;
}): Promise<TriageResult | null> {
  const lines: string[] = [
    `Address: ${input.address}, ${input.postcode}`,
    `Property: ${input.propertyType}${input.bedrooms ? `, ${input.bedrooms} bed` : ''}${typeof input.condition === 'number' ? `, condition ${input.condition}/10` : ''}`,
    `Situation: ${input.situation}`,
    `Submitter role: ${input.role}${input.firmName ? ` at ${input.firmName}` : ''}`,
  ];
  if (input.triggerLabel)
    lines.push(`Trigger chip clicked: ${input.triggerLabel}`);
  if (typeof input.urgencyDays === 'number')
    lines.push(`Requested completion in: ${input.urgencyDays} days`);
  if (typeof input.askingPricePence === 'number')
    lines.push(
      `Asking price: £${Math.round(input.askingPricePence / 100).toLocaleString('en-GB')}`
    );
  if (input.notes)
    lines.push(`Free-text notes from submitter:\n"""\n${input.notes}\n"""`);

  const raw = await callClaudeForJson<unknown>({
    system: TRIAGE_SYSTEM_PROMPT,
    user: lines.join('\n'),
    maxTokens: 400,
    temperature: 0.3,
    model: CLAUDE_HAIKU,
    feature: 'save_the_sale_triage',
  });

  // The submitter's free-text notes reach this prompt, so the reply is
  // untrusted input: shape-check and length-cap it before it can reach the
  // founder's queue or influence action priority.
  const validated = TriageSchema.safeParse(raw);
  if (!validated.success) {
    console.warn('[quote] triage output failed validation, ignoring');
    return null;
  }
  return validated.data;
}

function mapPropertyType(
  pt: z.infer<typeof InputSchema>['propertyType']
): PropertyType {
  switch (pt) {
    case 'terraced_house':
      return 'terraced';
    case 'semi_detached':
      return 'semi-detached';
    case 'detached':
      return 'detached';
    case 'flat':
      return 'flat';
    case 'other':
    default:
      return 'terraced'; // fallback
  }
}

/**
 * Price a saved quote request: the AVM (frozen for the backtest), the
 * PropertyData preflight, the stored QuoteOffer and the founder actions.
 * Throws when pricing fails; the caller marks the request draft.
 *
 * Seller forms run this AFTER replying (see POST). It used to run first, so
 * a seller watched "Sending…" for ~25 s (21 Oct 2026: 05:05:57 → 05:06:23,
 * mostly the PropertyData rate limiter) for a figure we never show them.
 */
async function priceQuote(
  input: z.infer<typeof InputSchema>,
  quoteRequest: { id: string }
) {
  // Generate offer + run PropertyData preflight (EPC + tenure + market
  // temperature) in parallel. Preflight findings are merged into the offer
  // reasoning, and a small ±% adjustment is applied to the headline offer.
  const [offerBase, preflight] = await Promise.all([
    generateInstantOffer(
      {
        postcode: input.postcode,
        address: input.address,
        propertyType: mapPropertyType(input.propertyType),
        bedrooms: input.bedrooms,
        condition: input.condition,
        situation: input.situation as InstantOfferSituation,
        urgencyDays: input.urgencyDays,
        askingPricePence: input.askingPricePence,
      },
      {
        // Freeze the appraisal for the monthly Land Registry backtest.
        // Public quotes are the cleanest cohort: mostly homes we never buy.
        onAvm: (avmInput, avm) =>
          saveAvmSnapshot(database, {
            input: avmInput,
            result: avm,
            source: 'quote',
            sourceId: quoteRequest.id,
          }).then(() => undefined),
      }
    ),
    runPreflightChecks({
      postcode: input.postcode,
      address: input.address,
    }).catch((err) => {
      console.warn('[quote] preflight failed (non-fatal)', err);
      return null;
    }),
  ]);

  // Apply the preflight adjustment to the offer. `applyPreflightAdjustment`
  // owns the ±5% clamp AND re-tests the 60%-of-AVM floor against the final
  // figure — the adjustment lands after generateInstantOffer computed
  // requiresReview, so without that re-test a negative adjustment could take
  // an offer under the floor with no escalation card raised.
  const adjusted = applyPreflightAdjustment(
    offerBase,
    preflight?.offerAdjustment ?? 0
  );

  const offer = {
    ...adjusted,
    reasoning: [
      ...adjusted.reasoning,
      ...(preflight?.reasoning ?? []),
      ...(preflight?.tenure.isShortLease
        ? [
            `⚠ SHORT LEASE: ${preflight.tenure.remainingLeaseYears ?? '?'} years remaining — Appraiser must confirm before binding offer.`,
          ]
        : []),
      ...(preflight?.degraded
        ? [
            `⚠ PREFLIGHT DEGRADED: ${preflight.failedSources.join(', ')} could not be checked — the offer omits those factors rather than assuming they are clear.`,
          ]
        : []),
      ...(preflight === null
        ? [
            '⚠ PREFLIGHT UNAVAILABLE: EPC, tenure and market checks did not run.',
          ]
        : []),
    ],
    // Force review if preflight surfaced a short-lease leasehold — we
    // don't auto-commit to those without founder eyeballs. Same for a
    // DEGRADED preflight: a lookup that failed is not a lookup that came
    // back clear, and the untested factors (short lease, low EPC) are the
    // ones that would have pushed the offer DOWN.
    requiresReview:
      adjusted.requiresReview ||
      !!preflight?.tenure.isShortLease ||
      !!preflight?.degraded ||
      preflight === null,
  };

  // Persist offer
  const offerRow = await database.quoteOffer.create({
    data: {
      estimatedMarketValueMinPence: offer.estimatedMarketValueMinPence,
      estimatedMarketValueMaxPence: offer.estimatedMarketValueMaxPence,
      offerPence: offer.offerPence,
      offerPercentOfAvm: offer.offerPercentOfAvm,
      confidenceScore: offer.confidenceScore,
      completionDays: offer.completionDays,
      reasoning: offer.reasoning,
      lockedUntil: offer.lockedUntil,
    },
  });

  await database.quoteRequest.update({
    where: { id: quoteRequest.id },
    data: {
      status: 'quoted',
      offerId: offerRow.id,
    },
  });

  // If the offer requires founder review, surface it in the Action Centre.
  // Best-effort — never block the response.
  if (offer.requiresReview) {
    try {
      await database.founderAction.create({
        data: {
          type: 'ceo_escalation',
          priority: 'high',
          status: 'pending',
          agent: 'appraiser',
          title: `Review offer: ${input.address}, ${input.postcode}`,
          // The old copy asserted "Below the 60% floor" on EVERY review,
          // including the short-lease and thin-evidence ones that are
          // nowhere near the floor. State the actual position instead.
          description: `Auto-generated offer of £${Math.round(offer.offerPence / 100).toLocaleString('en-GB')} (${Math.round(offer.offerPercentOfAvm * 100)}% of AVM)${offer.belowAvmFloor ? ` — BELOW the ${Math.round(OFFER_FLOOR_FRACTION * 100)}% floor` : ''}. Needs your sign-off before the seller is committed to. Reasons are in the offer reasoning trail.`,
          metadata: {
            quoteRequestId: quoteRequest.id,
            offerPence: offer.offerPence,
            offerPercentOfAvm: offer.offerPercentOfAvm,
            belowAvmFloor: offer.belowAvmFloor,
            avmMid: Math.round(
              (offer.estimatedMarketValueMinPence +
                offer.estimatedMarketValueMaxPence) /
                2
            ),
            link: `/quotes/${quoteRequest.id}`,
          },
        },
      });
    } catch (err) {
      console.warn('[quote] founder-action create failed (non-fatal)', err);
    }
  }

  // For every agent quick-form submission, raise a Founder Action so the
  // submission lands in Sam's queue regardless of whether the offer
  // requires review. The 4-working-hour signed-PDF SLA is enforced
  // operationally - this is the trigger for that workflow.
  if (input.submissionSource === 'agent_quick_form') {
    // Run the LLM triage. Null-tolerant — null falls through to the existing
    // deterministic description.
    const triage = await triageSubmission({
      address: input.address,
      postcode: input.postcode,
      propertyType: input.propertyType,
      bedrooms: input.bedrooms,
      condition: input.condition,
      situation: input.situation,
      urgencyDays: input.urgencyDays,
      askingPricePence: input.askingPricePence,
      role: input.role,
      firmName: input.firmName,
      triggerLabel: input.triggerLabel,
      notes: input.notes,
    }).catch((err) => {
      console.warn('[quote] LLM triage failed (non-fatal)', err);
      return null;
    });

    try {
      const offerGbp = Math.round(offer.offerPence / 100).toLocaleString(
        'en-GB'
      );
      const slaDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000);

      // Shared metadata for the trio of actions this creates
      const commonMeta = {
        quoteRequestId: quoteRequest.id,
        offerPence: offer.offerPence,
        offerPercentOfAvm: offer.offerPercentOfAvm,
        triggerLabel: input.triggerLabel,
        firmName: input.firmName,
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        slaHours: 24,
        link: `/quotes/${quoteRequest.id}`,
        triage: triage ?? undefined,
      } as const;

      // Build the SLA description, prepending the LLM triage when present.
      const baseDescription = `${input.firmName ?? 'Agent'} submitted via /save-the-sale. Trigger: ${input.triggerLabel ?? 'unspecified'}. Indicative offer £${offerGbp} (${Math.round(offer.offerPercentOfAvm * 100)}% of AVM). Signed PDF promised within 24h.`;
      const slaDescription = triage
        ? [
            `**${triage.summary}** — urgency: ${triage.urgencySignal}.`,
            triage.watchOuts.length > 0
              ? `Watch-outs: ${triage.watchOuts.join('; ')}.`
              : null,
            `Next step: ${triage.recommendedNextStep}`,
            '',
            baseDescription,
          ]
            .filter(Boolean)
            .join('\n')
        : baseDescription;

      // 1) Board-facing SLA tracking action
      await database.founderAction.create({
        data: {
          type: 'ceo_escalation',
          // Promote to "critical" when the triage flags high urgency.
          priority: triage?.urgencySignal === 'high' ? 'critical' : 'high',
          status: 'pending',
          agent: 'system',
          title: `Sign + send offer: ${input.address}, ${input.postcode}`,
          description: slaDescription,
          expiresAt: slaDeadline,
          metadata: { ...commonMeta, assignedToAgent: 'board' },
        },
      });

      // 2) Appraiser draft action (Paperclip picks up on next heartbeat)
      await database.founderAction.create({
        data: {
          type: 'approve_offer',
          priority: 'high',
          status: 'pending',
          agent: 'appraiser',
          title: `Draft signed offer PDF: ${input.address}`,
          description: `Enrich + draft a signed binding offer for ${input.address}, ${input.postcode}. Indicative figure: £${offerGbp}. Use docs/templates/binding-offer-letter.md. The quote-ops cron picks this up automatically (enrichment, dedup, signed PDF); review the draft it produces before anything is sent.`,
          expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
          metadata: {
            ...commonMeta,
            assignedToAgent: 'appraiser',
            workflow: 'draft_signed_pdf',
          },
        },
      });

      // (The Liaison send action gets created later — when Appraiser
      // PATCHes the signedOfferUrl. See apps/api/.../quote-ops/[id]/route.ts.)
    } catch (err) {
      console.warn('[quote] founder-action (agent SLA) create failed', err);
    }

    // Confirmation email to the agent: an acknowledgement with NO figure
    // (founder, 20 Dec 2026: "switch off agent email"). It used to print
    // the engine's indicative offer automatically, before anyone had looked
    // at the property. The figure stays on QuoteOffer for the founder; the
    // only email that carries one is the person-approved signed offer
    // (@repo/quote-ops send-signed-offer).
    try {
      await sendEmail({
        to: input.contactEmail,
        subject: `We have your referral: ${input.address}`,
        text: [
          `Hi ${input.contactName.split(' ')[0]},`,
          '',
          `Thanks for sending us ${input.address}, ${input.postcode}.`,
          '',
          // Over the Christmas break the 24-hour line is not true, so the
          // holiday line replaces it, as on the seller acknowledgement.
          isHolidayNoticeOn()
            ? HOLIDAY_ACK_DETAIL
            : 'A person reads every referral and will be in touch within 24 hours, Monday to Friday, to arrange a viewing. No figure until we have seen the property; once we have, the written offer follows within two working days.',
          '',
          brand.name,
          'Member of the Property Redress Scheme (PRS) · HMRC AML supervised',
          brand.email,
        ].join('\n'),
      });
    } catch (err) {
      console.warn('[quote] agent confirmation email failed', err);
    }
  }

  return { offer, narrative: offerBase.narrative };
}

/** Mark a request draft so a person follows up by hand. Never throws. */
async function markDraft(quoteRequestId: string) {
  await database.quoteRequest
    .update({ where: { id: quoteRequestId }, data: { status: 'draft' } })
    .catch((err) => console.warn('[quote] could not mark draft', err));
}

/**
 * Record that the request arrived and send the plain acknowledgement.
 * Deliberately NOT 'offer_sent' and NO figure: the founder rule is no
 * price in front of a seller before a viewing, and every offer is checked
 * by a person (docs/mcp/01-audit.md, P0). The generated quote stays on
 * QuoteOffer for the founder; the only event that reveals a figure is the
 * human approve-and-send in @repo/quote-ops (SIGNED_OFFER_NOTIFIER).
 * `requiresReview` is null when it is recorded before pricing.
 */
async function recordQuoteReceived(
  quoteRequestId: string,
  requiresReview: boolean | null,
  booking: SellerBookingLink | null = null
): Promise<string | null> {
  try {
    const recorded = await recordDealUpdate({
      quoteRequestId,
      kind: 'quote_requested',
      title: 'We have your details',
      // Over the Christmas break the 24-hour line is not true, so the
      // holiday line replaces it until we are back (lib/holiday.ts).
      detail: isHolidayNoticeOn()
        ? HOLIDAY_ACK_DETAIL
        : 'A person reads every request and will be in touch within 24 hours, Monday to Friday, to talk it through. If it looks right for you and for us, we arrange a time to come and see the property. No figure until we have seen it; once we have, your written offer follows quickly.',
      metadata: requiresReview === null ? {} : { requiresReview },
      // The "Book a call" button in this email: most sellers read the
      // email, fewer open the track page.
      booking,
    });
    return recorded.trackUrl;
  } catch (err) {
    console.warn('[quote] deal-update record failed (non-fatal)', err);
    return null;
  }
}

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

  // Second cap on the submitted address: an attacker rotating IPs still cannot
  // mail-bomb one recipient, and one honest seller cannot loop the engine.
  // An enquiry whose first step was counted for this address is not counted
  // twice.
  const earlier = await earlierEnquiry(
    input.startedQuoteId,
    input.contactEmail
  );
  if (isRepeat(earlier, input) && earlier) {
    return answerAgain(earlier.id, input);
  }
  let started = earlier?.unfinished ? earlier : null;
  const emailLimit =
    started && sameEmail(started.contactEmail, input.contactEmail)
      ? null
      : await checkRateLimit(
          LIMITS.quoteByEmail,
          `email:${input.contactEmail.toLowerCase()}`
        );
  if (emailLimit && !emailLimit.ok) {
    return NextResponse.json(
      {
        error:
          'Too many requests for this email address. Please try again later.',
      },
      {
        status: 429,
        headers: { 'Retry-After': retryAfterSeconds(emailLimit.resetAt) },
      }
    );
  }

  // Create QuoteRequest with processing status
  let quoteRequest;
  let autoCreatedAgent: {
    referralCode: string;
    contactName: string;
    firmName: string;
  } | null = null;
  try {
    // Compose a notes string preserving the trigger chip + submission source.
    // Sam reads this in the dashboard intake view to triage faster.
    const notesLines: string[] = [];
    if (input.triggerLabel) notesLines.push(`Trigger: ${input.triggerLabel}`);
    if (input.submissionSource)
      notesLines.push(`Source: ${input.submissionSource}`);
    for (const { q, a } of input.answers ?? []) {
      notesLines.push(`${q}: ${a}`);
    }
    if (input.notes?.trim()) {
      notesLines.push(`Seller's note: ${input.notes.trim()}`);
    }
    const notes = notesLines.length ? notesLines.join('\n') : undefined;

    // Source taxonomy for the dashboard:
    //   agent_quick_form  - new panic-mode form on /save-the-sale
    //   agent_portal      - logged-in agent via referral code
    //   public_web        - seller intake or unattributed
    const source =
      input.submissionSource === 'agent_quick_form'
        ? 'agent_quick_form'
        : input.referralCode
          ? 'agent_portal'
          : 'public_web';

    const fields = {
      source,
      referralCode: input.referralCode
        ? input.referralCode.toUpperCase()
        : undefined,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      role: input.role,
      firmName: input.firmName,
      address: input.address,
      postcode: input.postcode,
      propertyType: input.propertyType,
      bedrooms: input.bedrooms,
      condition: input.condition,
      askingPricePence: input.askingPricePence,
      sellerSituation: input.situation,
      urgencyDays: input.urgencyDays,
      notes,
      status: 'processing' as const,
    };
    const update = (id: string) =>
      withinTime(
        database.quoteRequest.update({ where: { id }, data: fields }),
        SAVE_LIMIT_MS
      );
    const create = (id?: string) =>
      withinTime(
        database.quoteRequest.create({ data: { ...fields, id } }),
        SAVE_LIMIT_MS
      );
    if (started) {
      quoteRequest = await update(started.id);
    } else if (earlier || !isFormId(input.startedQuoteId)) {
      quoteRequest = await create();
    } else {
      try {
        quoteRequest = await create(input.startedQuoteId);
      } catch (err) {
        if (!idTaken(err)) {
          throw err;
        }
        // Another send of this enquiry got there a moment ago. Fill it in if
        // that was only the first step; never answer "saved" over details
        // nobody has.
        const now = await earlierEnquiry(
          input.startedQuoteId,
          input.contactEmail
        );
        if (now && isRepeat(now, input)) {
          return answerAgain(now.id, input);
        }
        started = now?.unfinished ? now : null;
        quoteRequest = started ? await update(started.id) : await create();
      }
    }

    // Which advert, search or site brought them. Best-effort, and in its own
    // table on purpose (QuoteRequestSource in schema.prisma): the enquiry is
    // already saved above, so a missing table or a failed row costs us the
    // source and nothing else.
    // A resumed enquiry already has its source row (saved at the start).
    const visitSource = started ? null : sanitizeLeadSource(input.leadSource);
    if (visitSource) {
      try {
        await database.quoteRequestSource.create({
          data: {
            quoteRequestId: quoteRequest.id,
            ...leadSourceColumns(visitSource),
          },
        });
      } catch (err) {
        console.warn('[quote] lead source not saved (non-fatal)', err);
      }
    }

    // Increment agent's totalReferrals counter (best-effort)
    if (input.referralCode) {
      try {
        await database.agentAccount.update({
          where: { referralCode: input.referralCode.toUpperCase() },
          data: { totalReferrals: { increment: 1 } },
        });
      } catch {
        // Referral code may not match an agent — non-fatal
      }
    }

    // Silent auto-account creation for agents (progressive disclosure):
    // if the submitter picked role=agent with firm + email and isn't already
    // linked to a referral code, lazy-create an AgentAccount so we have
    // something to credit future referrals against.
    if (
      input.role === 'agent' &&
      input.firmName &&
      input.contactEmail &&
      !input.referralCode
    ) {
      try {
        const existing = await database.agentAccount.findUnique({
          where: { email: input.contactEmail },
        });
        if (existing) {
          autoCreatedAgent = existing;
          // Attribute this quote to their existing code
          await database.quoteRequest.update({
            where: { id: quoteRequest.id },
            data: { referralCode: existing.referralCode },
          });
          await database.agentAccount.update({
            where: { id: existing.id },
            data: { totalReferrals: { increment: 1 } },
          });
        } else {
          // Find a unique referralCode
          let code = generateReferralCode(input.firmName);
          for (let i = 0; i < 5; i++) {
            const clash = await database.agentAccount.findUnique({
              where: { referralCode: code },
            });
            if (!clash) break;
            code = generateReferralCode(input.firmName);
          }
          autoCreatedAgent = await database.agentAccount.create({
            data: {
              email: input.contactEmail,
              contactName: input.contactName,
              firmName: input.firmName,
              phone: input.contactPhone,
              referralCode: code,
              totalReferrals: 1,
            },
          });
          await database.quoteRequest.update({
            where: { id: quoteRequest.id },
            data: { referralCode: code },
          });
        }
      } catch (err) {
        console.warn('[quote] auto-create agent account failed', err);
      }
    }
  } catch (err) {
    console.error('[quote] DB create failed', err);
    // Not saved, but not lost: the founders get the whole enquiry by email.
    // Only once that email is accepted may the form say thank you.
    if (await rescueEnquiry(input, 'finished')) {
      return NextResponse.json({
        quoteId: null,
        trackUrl: null,
        booking: null,
        agentAccount: null,
      });
    }
    return NextResponse.json(
      { error: 'Could not save your request. Please try again.' },
      { status: 500 }
    );
  }

  // One pipeline: every enquiry gets a pipeline card straight away, because
  // we always get back to them. Runs after the reply, so the seller never
  // waits on it; if it fails (or the link table is not migrated yet) the
  // pipeline-sync cron makes the card within 30 minutes.
  const savedQuoteId = quoteRequest.id;
  const resumedQuote = started !== null;
  after(async () => {
    try {
      const card = await ensureDealForQuote(database, savedQuoteId);
      // A brand-new card buzzes the founders' phones (docs/PHONE-APP.md).
      // A card made at the contact-details step already did, so a finished
      // form is 'existing' here and does not buzz twice.
      if (card.outcome === 'created') {
        await notifyDeal('new_lead', card.dealId, { via: 'website form' });
      }
      // A card made at the contact-details step has no address yet.
      if (resumedQuote) {
        await fillDealFromFinishedQuote(database, savedQuoteId);
      }
    } catch (err) {
      console.warn('[quote] pipeline card failed (sweep will retry)', err);
    }
  });

  // Seller-facing forms show no figure (SHOW_ONSCREEN_OFFER, and the
  // homepage forms only check that the request was saved), so reply as soon
  // as it is saved and price it in the background. The agent quick form
  // still waits: it shows the agent the indicative figure.
  const sellerFacing =
    input.role !== 'agent' && input.submissionSource !== 'agent_quick_form';
  if (sellerFacing) {
    // The founder's booking page, when one is set and switched on for
    // sellers (Settings → Booking): lets them pick a call time themselves,
    // from the thank-you screen and from the acknowledgement email.
    const booking = await getSellerBookingLink({
      refId: quoteRequest.id,
      quoteRequestId: quoteRequest.id,
      name: input.contactName,
      email: input.contactEmail,
    });
    const trackUrl = await recordQuoteReceived(quoteRequest.id, null, booking);
    after(async () => {
      try {
        await priceQuote(input, quoteRequest);
      } catch (err) {
        await markDraft(quoteRequest.id);
        if (isInsufficientEvidence(err)) {
          console.warn('[quote] no valuation', input.postcode, err.message);
        } else {
          console.error('[quote] offer engine failed (background)', err);
        }
      }
    });
    return NextResponse.json({ quoteId: quoteRequest.id, trackUrl, booking });
  }

  try {
    const { offer, narrative } = await priceQuote(input, quoteRequest);
    const trackUrl = await recordQuoteReceived(
      quoteRequest.id,
      offer.requiresReview
    );
    const agentAccount = autoCreatedAgent
      ? {
          referralCode: autoCreatedAgent.referralCode,
          contactName: autoCreatedAgent.contactName,
          firmName: autoCreatedAgent.firmName,
        }
      : null;
    // The agent quick form gets no figure back (founder, 20 Dec 2026): the
    // engine's number is an internal estimate until a person has viewed the
    // home and sent a written offer. It stays on QuoteOffer for the founders.
    if (input.submissionSource === 'agent_quick_form') {
      return NextResponse.json({
        quoteId: quoteRequest.id,
        trackUrl,
        agentAccount,
      });
    }
    return NextResponse.json({
      quoteId: quoteRequest.id,
      estimatedMarketValueMinPence: offer.estimatedMarketValueMinPence,
      estimatedMarketValueMaxPence: offer.estimatedMarketValueMaxPence,
      offerPence: offer.offerPence,
      offerPercentOfAvm: offer.offerPercentOfAvm,
      confidenceScore: offer.confidenceScore,
      completionDays: offer.completionDays,
      reasoning: offer.reasoning,
      narrative,
      lockedUntil: offer.lockedUntil.toISOString(),
      requiresReview: offer.requiresReview,
      trackUrl,
      agentAccount,
    });
  } catch (err) {
    // Mark as draft so we can follow up manually
    await markDraft(quoteRequest.id);
    // No sold evidence anywhere → the AVM declines to put a number on it.
    // Not an outage: the request is saved and a person prices it. (No figure
    // is shown on screen in any case — SHOW_ONSCREEN_OFFER.)
    if (isInsufficientEvidence(err)) {
      console.warn('[quote] no valuation', input.postcode, err.message);
      return NextResponse.json(
        {
          error:
            'We could not find enough recent sold evidence to price this automatically. Your request is saved — a person will review it and email you.',
        },
        { status: 422 }
      );
    }
    console.error('[quote] offer engine failed', err);
    return NextResponse.json(
      {
        error:
          'Offer engine is temporarily unavailable. A member of our team will email you shortly.',
      },
      { status: 500 }
    );
  }
}
