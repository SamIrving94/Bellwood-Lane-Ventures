import { APP_PAGES } from './pages';
import type { AskAnswer } from './plan';

/**
 * The answer that needs no model: "pipeline", "open settings", "go to
 * scout". Instant, free, and the fallback when the model is down. Returns
 * null when the question needs real thought.
 */

const OPEN_WORDS =
  /^(?:please\s+)?(?:open|show(?:\s+me)?|go\s+to|take\s+me\s+to|view)?\s*(?:the\s+|my\s+)?/i;

const ALIASES: Record<string, string> = {
  pipeline: '/pipeline',
  board: '/pipeline',
  today: '/',
  home: '/',
  'catch up': '/catch-up',
  'coming up': '/coming-up',
  diary: '/coming-up',
  inbox: '/inbox',
  scout: '/leads',
  leads: '/leads',
  auctions: '/auctions',
  'email log': '/deals/email-log',
  emails: '/deals/email-log',
  enquiries: '/quotes',
  'enquiry log': '/quotes',
  'marketing report': '/reports/marketing',
  settings: '/settings',
  'phone app': '/settings/phone',
  alerts: '/settings/phone',
  notifications: '/settings/phone',
  messages: '/settings/messages',
  booking: '/settings/booking',
  investors: '/investors',
  book: '/book',
  "what's new": '/changelog',
  changelog: '/changelog',
};

export function quickAnswer(question: string): AskAnswer | null {
  const q = question
    .trim()
    .replace(/[?.!]+$/, '')
    .replace(OPEN_WORDS, '')
    .replace(/\s+page$/i, '')
    .trim()
    .toLowerCase();
  if (!q || q.split(/\s+/).length > 3) {
    return null;
  }
  const path =
    ALIASES[q] ?? APP_PAGES.find((p) => p.name.toLowerCase() === q)?.path;
  if (!path) {
    return null;
  }
  const name = APP_PAGES.find((p) => p.path === path)?.name ?? q;
  return {
    reply: `Opening ${name}.`,
    open: { path, name, now: true },
    cardIds: [],
    proposals: [],
    view: null,
  };
}
