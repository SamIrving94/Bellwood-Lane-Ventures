/**
 * The jobs AI does for Kept, by the name each has in the code, as you would
 * say them. And what a model costs, so the page can say what we spend. Pure,
 * and tested (__tests__/ai-jobs.test.ts).
 */

const JOBS: Record<string, string> = {
  agent_outreach_draft: 'Emails to estate agents',
  ask_kept: 'Ask Kept',
  auction_lot_extract: 'Reading auction lots',
  avm_worst_misses: 'Finding what our worst valuations share',
  blog_compliance_audit: 'Checking an article is safe to publish',
  blog_draft: 'Writing articles',
  comp_rationale: 'Saying why a value is what it is',
  deal_email_digest: 'A short read of each email',
  dealbreaker_screen: 'Spotting homes you never buy',
  deep_appraisal: 'Deep valuations',
  feedback_insight_extraction: 'Learning from your notes on homes',
  founder_desk: 'The morning list for the two of you',
  guide_topic_pick: 'Choosing the next guide',
  ig_post_draft: 'Instagram posts',
  ig_post_draft_catchup: 'Instagram posts we missed',
  linkedin_topics: 'Ideas for LinkedIn',
  listing_motivation_read: 'Reading why somebody is selling',
  morning_briefing: 'The morning email',
  offer_narrative: 'The words in an offer',
  overnight_analyst: 'Overnight research on homes',
  paid_ad_copy: 'Advert words',
  pipeline_card_summary: 'The one-line read on each card',
  probate_pdf_extract: 'Reading probate papers',
  property_vision: 'Looking at photos of homes',
  save_the_sale_triage: 'Sorting sales that fell through',
  scoring_rationale: 'Saying why a home scored what it did',
  sms_assistant: 'Texting with sellers',
  solicitor_outreach: 'Letters to solicitors',
  vendor_reply_triage: 'Sorting replies from sellers',
  whatsapp_parse: 'Reading pasted WhatsApp messages',
};

export const jobName = (feature: string): string =>
  JOBS[feature] ??
  feature.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

const TRIED = '__shadow';
const STAND_IN = '_via_fallback';

/** Where a call belongs, and whether it was only the model we are trying. */
export const jobOf = (feature: string) => ({
  job: feature.replace(TRIED, '').replace(STAND_IN, ''),
  tried: feature.includes(TRIED),
});

const VENDOR = /^[^/]+\//;
const CLAUDE = /^claude-([a-z]+)-(\d+)(?:[.-](\d+))?$/;

/** "anthropic/claude-sonnet-4.5" is "Claude Sonnet 4.5". */
export function modelName(id: string): string {
  const own = id.replace(VENDOR, '');
  const claude = CLAUDE.exec(own);
  if (!claude) {
    return own;
  }
  const [, kind = '', big, small] = claude;
  const name = kind.replace(/^./, (c) => c.toUpperCase());
  return `Claude ${name} ${small ? `${big}.${small}` : big}`;
}

type Price = { in: number; out: number };

const CLAUDE_PRICES: Record<string, Price> = {
  'haiku-4-5': { in: 1, out: 5 },
  'sonnet-4-5': { in: 3, out: 15 },
  'sonnet-5': { in: 2, out: 10 },
  'opus-4-7': { in: 15, out: 75 },
  'opus-5': { in: 5, out: 25 },
};

/**
 * Dollars for a million tokens. From openrouter.ai's model pages and the
 * Anthropic price list, September 2026.
 */
const PRICES: Record<string, Price> = {
  'qwen/qwen3-235b-a22b-2507': { in: 0.0875, out: 0.35 },
  'deepseek/deepseek-v4-flash': { in: 0.05, out: 0.16 },
  'z-ai/glm-5.2': { in: 0.4875, out: 1.56 },
  'moonshotai/kimi-k2.6': { in: 0.5795, out: 2.44 },
  'meta-llama/llama-4-maverick': { in: 0.2, out: 0.696 },
  'minimax/minimax-m3': { in: 0.3, out: 1.2 },
  'qwen/qwen3.8-27b': { in: 0.15, out: 2 },
};

/** One we do not know counts as this: dear, so we never say too little. */
const UNKNOWN: Price = { in: 3, out: 15 };

const priceOf = (id: string): Price => {
  const claude = id.replace(VENDOR, '').replace(/^claude-/, '');
  return PRICES[id] ?? CLAUDE_PRICES[claude.replace('.', '-')] ?? UNKNOWN;
};

export type Used = { model: string; in: number; out: number };

/** About what these calls cost, in dollars. */
export const costOf = (used: Used[]): number =>
  used.reduce((sum, u) => {
    const price = priceOf(u.model);
    return sum + (u.in * price.in + u.out * price.out) / 1_000_000;
  }, 0);

const DOLLARS = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

/** "$1.20", and never "$0.00" for something that cost a little. */
export const dollars = (amount: number): string => {
  if (amount > 0 && amount < 0.01) {
    return 'under 1 cent';
  }
  return DOLLARS.format(amount);
};
