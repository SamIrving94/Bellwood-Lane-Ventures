'use server';

import { cardName, loadOpenCards } from '@/lib/ask/context';
import {
  type AskAnswer,
  OPEN_STAGES,
  checkAnswer,
  modelAnswerSchema,
} from '@/lib/ask/plan';
import {
  ASK_FEATURE,
  ASK_SYSTEM_PROMPT,
  type Turn,
  buildAskPrompt,
} from '@/lib/ask/prompt';
import { quickAnswer } from '@/lib/ask/quick';
import { loadStats } from '@/lib/ask/stats';
import {
  type AskView,
  type CallNeeds,
  type ViewSpec,
  runView,
  specForQuestion,
} from '@/lib/ask/views';
import { loadBackOn } from '@/lib/away';
import { cardStage } from '@/lib/needs-you';
import { waitedTooLong } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import {
  CLAUDE_HAIKU,
  callClaudeForObject,
  hasLlmProvider,
} from '@repo/ai/claude';
import { currentUser, requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { recordOutcome } from '../deals/outcome';
import { saveNextStep } from '../deals/plan';
import { updateDealStatus } from '../deals/update-status';

/**
 * "Ask Kept" (founders, 20 Dec 2026: "I can just open it up and ask it
 * questions and then it navigates or actions stuff for me").
 *
 * askKept answers; it changes nothing. runAskProposal is the one-tap
 * confirm, and runs the same server actions as the card's own buttons.
 * The rules for both live in lib/ask/plan.ts.
 */

export type AskResult = AskAnswer & {
  /** Short names of the cards the answer shows, for the chips. */
  cards: { id: string; name: string; stageName: string; next: string | null }[];
  /** The chart, funnel or call list, counted by code. */
  picture: AskView | null;
};

const EMPTY: Omit<AskResult, 'reply'> = {
  open: null,
  cardIds: [],
  proposals: [],
  cards: [],
  view: null,
  picture: null,
};

const NOBODY: CallNeeds = { items: [], unknown: 0, complete: true };

/** The sellers on Home's list, as the call list shows them. */
async function callNeeds(): Promise<CallNeeds> {
  const [needs, backOn] = await Promise.all([loadNeedsYou(), loadBackOn()]);
  const now = new Date();
  return {
    items: needs.items.map(({ card, kind, at, by, tries, due, viewed }) => ({
      dealId: card.id,
      name: cardName(card),
      stageName: cardStage(card),
      kind,
      at,
      by,
      tries,
      note: card.nextStepNote,
      due,
      viewed,
      waited: kind === 'new' && waitedTooLong(at ?? now, now, backOn),
    })),
    unknown: needs.unknown.length,
    complete: needs.complete,
  };
}

/** Count the picture. Read-only; the reply becomes code's own summary. */
async function draw(spec: ViewSpec): Promise<AskView> {
  return spec.type === 'call_list'
    ? runView(spec, { deals: [], activities: [], needs: await callNeeds() })
    : runView(spec, { ...(await loadStats()), needs: NOBODY });
}

const historySchema = z
  .array(
    z.object({
      role: z.enum(['founder', 'assistant']),
      text: z.string().max(2000),
    })
  )
  .max(20);

function withCards(
  answer: AskAnswer,
  cards: Awaited<ReturnType<typeof loadOpenCards>>,
  picture: AskView | null = null
): AskResult {
  const byId = new Map(cards.map((c) => [c.id, c]));
  return {
    ...answer,
    picture,
    cards: answer.cardIds.flatMap((id) => {
      const c = byId.get(id);
      return c
        ? [
            {
              id: c.id,
              name: c.name,
              stageName: c.stageName,
              next: c.nextStepAt
                ? `${c.nextStepAt.toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit' })}${c.nextStepNote ? ` · ${c.nextStepNote.slice(0, 40)}` : ''}`
                : null,
            },
          ]
        : [];
    }),
  };
}

export async function askKept(input: {
  question: string;
  history: Turn[];
}): Promise<AskResult> {
  await requireFounder();
  const question = input.question.trim().slice(0, 500);
  const history = historySchema.safeParse(input.history).success
    ? input.history
    : [];

  if (!question) {
    return {
      ...EMPTY,
      reply: 'Ask me anything about your sellers or the app.',
    };
  }

  const quick = quickAnswer(question);
  if (quick) {
    return { ...quick, cards: [], picture: null };
  }

  const cards = await loadOpenCards();
  const names = new Map(cards.map((c) => [c.id, c.name]));

  // The common number questions need no model: instant, free, and they
  // still work when the AI is down.
  const known = specForQuestion(question);
  if (known) {
    const picture = await draw(known);
    return { ...EMPTY, view: known, picture, reply: picture.summary };
  }

  if (!hasLlmProvider()) {
    return {
      ...EMPTY,
      reply:
        'The AI is not set up right now, so I can only open pages and charts. Try “new sellers by week” or “who should I call”.',
    };
  }

  const user = await currentUser().catch(() => null);
  const raw = await callClaudeForObject({
    system: ASK_SYSTEM_PROMPT,
    user: buildAskPrompt({
      now: new Date(),
      founderName: user?.firstName ?? null,
      cards,
      history,
      question,
    }),
    schema: modelAnswerSchema,
    model: CLAUDE_HAIKU,
    feature: ASK_FEATURE,
    maxTokens: 1000,
    temperature: 0.2,
  });

  if (!raw) {
    return {
      ...EMPTY,
      reply:
        'Sorry, I could not think that through just now. Try again in a moment.',
    };
  }
  const answer = checkAnswer(raw, names);
  if (!answer.view) {
    return withCards(answer, cards);
  }
  // A picture's numbers are code's: the model's words are dropped for the
  // counted summary, so no figure on screen is one the model wrote.
  const picture = await draw(answer.view);
  return withCards({ ...answer, reply: picture.summary }, cards, picture);
}

const proposalSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('move_stage'),
    dealId: z.string(),
    stage: z.enum(OPEN_STAGES),
  }),
  z.object({
    type: z.literal('next_step'),
    dealId: z.string(),
    at: z.string(),
    note: z.string().max(300),
  }),
  z.object({
    type: z.literal('log_call'),
    dealId: z.string(),
    answered: z.boolean(),
  }),
  z.object({
    type: z.literal('add_note'),
    dealId: z.string(),
    note: z.string().min(1).max(300),
  }),
]);

/**
 * The founder tapped "Do it". Checked again here: the browser could send
 * anything, so the shape, the card and the founder are all re-read.
 */
export async function runAskProposal(
  input: unknown
): Promise<{ ok: true; done: string } | { ok: false; error: string }> {
  const { userId } = await requireFounder();
  const parsed = proposalSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'That action did not look right.' };
  }
  const p = parsed.data;
  const deal = await database.deal.findUnique({
    where: { id: p.dealId },
    select: { id: true, sellerName: true, address: true, postcode: true },
  });
  if (!deal) {
    return { ok: false, error: 'That seller is no longer in the app.' };
  }
  const name = cardName(deal);
  try {
    switch (p.type) {
      case 'move_stage':
        await updateDealStatus(p.dealId, p.stage);
        return { ok: true, done: `Moved ${name}` };
      case 'next_step':
        await saveNextStep(p.dealId, { at: p.at, note: p.note });
        return { ok: true, done: `Next step booked for ${name}` };
      case 'log_call': {
        const r = await recordOutcome(
          p.dealId,
          p.answered ? { kind: 'spoke', at: null } : { kind: 'no_answer' }
        );
        return r.ok ? { ok: true, done: `Call logged. ${r.said}` } : r;
      }
      case 'add_note':
        await database.dealActivity.create({
          data: { dealId: p.dealId, action: 'note', detail: p.note, userId },
        });
        revalidatePath(`/deals/${p.dealId}`);
        return { ok: true, done: `Note added to ${name}` };
      default:
        return { ok: false, error: 'Unknown action.' };
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'That did not work.',
    };
  }
}
