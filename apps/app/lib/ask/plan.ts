import { z } from 'zod';
import { allowedPath, pageName } from './pages';
import {
  CHARTS,
  GROUP_BYS,
  MEASURES,
  VIEW_TYPES,
  type ViewSpec,
  specFromModel,
} from './views';

/**
 * WHAT "ASK KEPT" MAY ANSWER WITH
 * -------------------------------
 * Pure, so every rule here is tested (__tests__/ask-plan.test.ts).
 *
 * The model answers in one fixed shape: a short reply, maybe a page to open,
 * maybe some cards to show, and at most three suggested actions. Every part
 * is checked here before a founder sees it:
 *
 * - A page is opened only if it is on the list (lib/ask/pages.ts) or is a
 *   card the model was shown.
 * - An action is only a SUGGESTION. It shows as a button; nothing changes
 *   until a founder taps it, and the tap runs the same server action the
 *   card's own buttons use (requireFounder and all).
 * - There is no action that contacts a seller. Moving a card, booking a
 *   next step, logging a call and adding a note change our own records
 *   only. Texts, emails and offers stay where they are, with their own
 *   rules ("Steps vs Thoughts": vendor-facing words are a person's).
 */

export const OPEN_STAGES = [
  'new_lead',
  'contacted',
  'valuation',
  'offer_made',
  'under_offer',
  'exchanged',
] as const;
export type OpenStage = (typeof OPEN_STAGES)[number];

const STAGE_LABEL: Record<OpenStage, string> = {
  new_lead: 'New',
  contacted: 'Talking',
  valuation: 'Viewing',
  offer_made: 'Offer sent',
  under_offer: 'Agreed',
  exchanged: 'Exchanged',
};

/**
 * The shape the model must fill. Flat, with nulls rather than a union:
 * structured output holds a flat shape far more reliably across models.
 */
export const modelAnswerSchema = z.object({
  reply: z
    .string()
    .describe('The answer, in one to three short, plain sentences.'),
  openPath: z
    .string()
    .nullable()
    .describe(
      'A page path from the list, or /deals/<id> of a card shown. Null if none.'
    ),
  openNow: z
    .boolean()
    .describe(
      'True only when the founder asked to go somewhere ("open", "show me", "take me to").'
    ),
  cardIds: z
    .array(z.string())
    .describe(
      'Up to 6 card ids from the list that answer the question, most urgent first.'
    ),
  actions: z
    .array(
      z.object({
        type: z.enum(['move_stage', 'next_step', 'log_call', 'add_note']),
        dealId: z.string(),
        stage: z.enum(OPEN_STAGES).nullable(),
        at: z
          .string()
          .nullable()
          .describe(
            'For next_step: ISO date-time in UK time, e.g. 2026-12-22T10:00:00'
          ),
        note: z.string().nullable(),
        answered: z
          .boolean()
          .nullable()
          .describe('For log_call: did they pick up?'),
      })
    )
    .describe(
      'Suggested changes, only when the founder asked for one. At most 3.'
    ),
  view: z
    .object({
      type: z.enum(VIEW_TYPES).nullable(),
      measure: z.enum(MEASURES).nullable(),
      groupBy: z.enum(GROUP_BYS).nullable(),
      splitBySource: z.boolean().nullable(),
      chart: z.enum(CHARTS).nullable(),
      days: z.number().nullable(),
    })
    .describe('A picture from the menu, or every field null for none.'),
});

export type ModelAnswer = z.infer<typeof modelAnswerSchema>;

export type Proposal =
  | { type: 'move_stage'; dealId: string; stage: OpenStage; label: string }
  | {
      type: 'next_step';
      dealId: string;
      at: string;
      note: string;
      label: string;
    }
  | { type: 'log_call'; dealId: string; answered: boolean; label: string }
  | { type: 'add_note'; dealId: string; note: string; label: string };

export type AskAnswer = {
  reply: string;
  open: { path: string; name: string; now: boolean } | null;
  cardIds: string[];
  proposals: Proposal[];
  /** What picture to draw; code counts it. Null for words only. */
  view: ViewSpec | null;
};

const MAX_REPLY = 700;
const MAX_NOTE = 300;

function ukWhen(at: Date): string {
  return at.toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * The model's answer, made safe to show. `cards` are the cards the model
 * was shown, by id, with the short name a founder knows them by.
 */
export function checkAnswer(
  raw: ModelAnswer,
  cards: ReadonlyMap<string, string>,
  now: Date = new Date()
): AskAnswer {
  const ids = new Set(cards.keys());
  const reply =
    raw.reply.trim().slice(0, MAX_REPLY) ||
    'Sorry, I did not get that. Try asking another way.';

  const path = allowedPath(raw.openPath, ids);
  const open = path
    ? {
        path,
        name: path.startsWith('/deals/')
          ? (cards.get(path.slice(7)) ?? 'Seller card')
          : pageName(path),
        now: raw.openNow,
      }
    : null;

  const cardIds = [...new Set(raw.cardIds)]
    .filter((id) => ids.has(id))
    .slice(0, 6);

  const proposals: Proposal[] = [];
  for (const a of raw.actions) {
    if (proposals.length >= 3) {
      break;
    }
    const name = cards.get(a.dealId);
    if (!name) {
      continue;
    }
    const note = (a.note ?? '').trim().slice(0, MAX_NOTE);
    if (a.type === 'move_stage' && a.stage) {
      proposals.push({
        type: 'move_stage',
        dealId: a.dealId,
        stage: a.stage,
        label: `Move ${name} to ${STAGE_LABEL[a.stage]}`,
      });
    } else if (a.type === 'next_step' && a.at) {
      const at = readUkTime(a.at);
      // A next step in the past, or over a year out, is a misread date.
      if (
        !at ||
        at.getTime() < now.getTime() - 60 * 60 * 1000 ||
        at.getTime() > now.getTime() + 366 * 24 * 60 * 60 * 1000
      ) {
        continue;
      }
      proposals.push({
        type: 'next_step',
        dealId: a.dealId,
        at: at.toISOString(),
        note,
        label: `${name}: next step ${ukWhen(at)}${note ? `, ${note}` : ''}`,
      });
    } else if (a.type === 'log_call' && a.answered !== null) {
      proposals.push({
        type: 'log_call',
        dealId: a.dealId,
        answered: a.answered,
        label: `Log a call with ${name}: ${a.answered ? 'spoke to them' : 'no answer'}`,
      });
    } else if (a.type === 'add_note' && note) {
      proposals.push({
        type: 'add_note',
        dealId: a.dealId,
        note,
        label: `Add a note to ${name}: “${note}”`,
      });
    }
  }

  return { reply, open, cardIds, proposals, view: specFromModel(raw.view) };
}

/**
 * A model "at" like 2026-12-22T10:00:00 has no zone. The prompt asks for UK
 * time, so read it as UK time (GMT or BST), not as the server's UTC.
 */
export function readUkTime(local: string): Date | null {
  if (/[zZ]|[+-]\d\d:?\d\d$/.test(local)) {
    const d = new Date(local);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const asUtc = new Date(`${local}Z`);
  if (Number.isNaN(asUtc.getTime())) {
    return null;
  }
  // London's offset at that moment, in minutes (0 or 60).
  const london = new Date(
    asUtc.toLocaleString('en-US', { timeZone: 'Europe/London' })
  );
  const utc = new Date(asUtc.toLocaleString('en-US', { timeZone: 'UTC' }));
  const offset = london.getTime() - utc.getTime();
  return new Date(asUtc.getTime() - offset);
}
