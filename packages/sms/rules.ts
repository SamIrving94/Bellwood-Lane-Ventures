import {
  DEFAULT_HOLIDAY_BACK_ON,
  SMS_SETTINGS_KEY,
  isRealDay,
} from '@repo/calendly/away';
import { callTimeWords } from '@repo/calendly/slots';
import { greetingName } from '@repo/database/person-name';

export { DEFAULT_HOLIDAY_BACK_ON, SMS_SETTINGS_KEY, isRealDay };

/**
 * The rules every seller text follows, as pure functions so each one is
 * tested. The assistant (assistant.ts) writes words; these decide whether
 * the words may go out, what we still need, and when we are done.
 *
 * Kept's rules that bind here (CLAUDE.md):
 * - No figure before a viewing: no price, range, value or offer, ever.
 * - Public promises only as the live site states them, so the assistant
 *   makes none: it never says how fast we reply, offer or complete.
 * - Every text says it is Kept and how to stop.
 */

export type SmsFacts = {
  address?: string | null;
  postcode?: string | null;
  reason?: string | null;
  fullName?: string | null;
  email?: string | null;
  callTime?: string | null;
  /**
   * The times our last text offered for a call, as ISO text, in the order it
   * numbered them. Gone once they have answered, or a person has texted.
   */
  offered?: string[];
};

export type SmsSettings = {
  /** Send the first text by itself, within a minute of an enquiry. */
  autoFirstText: boolean;
  /** The assistant replies by itself. Off: replies wait for a person. */
  assistantOn: boolean;
  /** The founders' first text (version A). {name} = first name. */
  firstText: string;
  /**
   * The first text when the enquiry already gave the full address: no
   * address question, straight to one call-time choice (founders, 20 Dec
   * 2026: "only ask for what's missing").
   */
  firstTextHaveAddress: string;
  /** The gentle line for an inherited home, added after the greeting. */
  inheritedLine: string;
  /** The one reminder the next day, when they have not replied. */
  nudge: string;
  /** The honest answer to "is this a real person?". */
  botAnswer: string;
  /** Version B of the first text, for an A/B test. Null: no B. */
  firstTextB: string | null;
  /** Half the sellers get A, half B, while this is on and B is written. */
  abTestOn: boolean;
  /** Once the address is in, with the booking link. Needs {link}. */
  closingWithLink: string;
  /** Once the address is in, when there is no booking page. */
  closingNoLink: string;
  /**
   * Once the address is in, when sellers can book a call in the app: three
   * times to pick from. Needs {times} and {link}.
   */
  offerTimes: string;
  /** The same as a first text, for a form that gave the address. */
  firstTextOfferTimes: string;
  /**
   * They picked a time. It is held for them, NOT fixed, until one of us says
   * yes (Sam, 27 Dec 2026: "honesty is key"). Needs {when}.
   */
  held: string;
  /** One of us said yes to it. Needs {when}. */
  confirmed: string;
  /** One of us can't do it. Needs {when} and {link}. */
  cantMake: string;
  /** The time they picked has gone. Needs {link}. */
  timeGone: string;
  /** The one reply to STOP. */
  stopConfirm: string;
  /** When the assistant steps back for a person. */
  handover: string;
  /** While we are away, holidayText replaces the call-time question. */
  holidayOn: boolean;
  /** First day back, UK, as YYYY-MM-DD. The text stops that day by itself. */
  holidayBackOn: string;
  /** Sent once we have the address, while we are away. Needs {backOn}. */
  holidayText: string;
};

export const DEFAULT_FIRST_TEXT =
  "Hi {name}, it's Kept. Thanks for your enquiry about selling your home. So we can look before we call, what's the full address of the home, with postcode?";

export const DEFAULT_FIRST_TEXT_HAVE_ADDRESS =
  "Hi {name}, it's Kept. Thanks for your enquiry about selling your home. {caller} will give you a call. Is {choice} better?";

/**
 * The last text once the address is in: ONE call-time choice, then the
 * assistant stops (founders, 20 Dec 2026: a simple choice gets answered
 * far more often than a link). {choice} is picked by code from the time of
 * day (callChoice), {caller} is whoever takes calls in Settings → Text
 * number, else "Someone from Kept".
 */
export const DEFAULT_CLOSING_WITH_LINK =
  "Thanks {name}, that's all we need for now. {caller} will call you. Is {choice} better? Or pick a time here: {link}";

export const DEFAULT_CLOSING_NO_LINK =
  "Thanks {name}, that's all we need for now. {caller} will call you. Is {choice} better?";

/**
 * Sam, 27 Dec 2026: sellers pick their own call. {times} is written by code
 * (timesList): three numbered times from the hours set in Settings → Booking
 * a call, and how to answer.
 */
export const DEFAULT_OFFER_TIMES =
  "Thanks {name}, that's all we need for now. When suits for a call with {caller}?\n{times}\nOr see more times: {link}";

export const DEFAULT_FIRST_TEXT_OFFER_TIMES =
  "Hi {name}, it's Kept. Thanks for your enquiry about selling your home. When suits for a call with {caller}?\n{times}\nOr see more times: {link}";

export const DEFAULT_HELD =
  "Thanks. We're holding {when} for you. {caller} will check it and text you to confirm. Change it here: {link}";

export const DEFAULT_CONFIRMED =
  'All set. {caller} will call you on {when}. Need to change it? {link}';

export const DEFAULT_CANT_MAKE =
  "Sorry, {caller} can't do {when}. Please pick another time here: {link}";

export const DEFAULT_TIME_GONE =
  'Sorry, that time has just gone. Pick another one here: {link}';

export const DEFAULT_INHERITED_LINE =
  "We're sorry for your loss, and there's no rush.";

export const DEFAULT_NUDGE =
  "Hi {name}, it's Kept again. No rush at all. If you'd still like to talk about selling, just reply here and {caller} will call you.";

export const DEFAULT_BOT_ANSWER =
  "Good question. I'm Kept's text assistant, not a person. {caller} will call you to talk it through.";

/** Said in place of {caller} when nobody is set to take calls. */
export const DEFAULT_CALLER = 'Someone from Kept';

export const DEFAULT_STOP_CONFIRM =
  "Done. You won't get any more texts from Kept.";

export const DEFAULT_HANDOVER =
  'Thanks. Someone from Kept will be in touch soon.';

/**
 * Sam, 22 Dec 2026: over the break the second text thanks them and says when
 * we are back, not "is later today better?". No "merry Christmas" in it: it
 * also goes to people who have just lost someone. Same date as the website
 * banner (apps/web/lib/holiday.ts).
 */
export const DEFAULT_HOLIDAY_TEXT =
  "Thanks {name}, that's all the information we need for now. We're taking a short break over the holidays and will get back to you on {backOn}.";

export const FIRST_TEXT_MAX = 400;
export const MESSAGE_MAX = 400;

/** Founders' choice (20 Dec 2026): both on. Off is a switch away. */
export const DEFAULT_SMS_SETTINGS: SmsSettings = {
  autoFirstText: true,
  assistantOn: true,
  firstText: DEFAULT_FIRST_TEXT,
  firstTextHaveAddress: DEFAULT_FIRST_TEXT_HAVE_ADDRESS,
  inheritedLine: DEFAULT_INHERITED_LINE,
  nudge: DEFAULT_NUDGE,
  botAnswer: DEFAULT_BOT_ANSWER,
  firstTextB: null,
  abTestOn: false,
  closingWithLink: DEFAULT_CLOSING_WITH_LINK,
  closingNoLink: DEFAULT_CLOSING_NO_LINK,
  offerTimes: DEFAULT_OFFER_TIMES,
  firstTextOfferTimes: DEFAULT_FIRST_TEXT_OFFER_TIMES,
  held: DEFAULT_HELD,
  confirmed: DEFAULT_CONFIRMED,
  cantMake: DEFAULT_CANT_MAKE,
  timeGone: DEFAULT_TIME_GONE,
  stopConfirm: DEFAULT_STOP_CONFIRM,
  handover: DEFAULT_HANDOVER,
  holidayOn: true,
  holidayBackOn: DEFAULT_HOLIDAY_BACK_ON,
  holidayText: DEFAULT_HOLIDAY_TEXT,
};

/** "Monday 4 January". The weekday is worked out, never typed by hand. */
export function dayLabel(day: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
    .format(new Date(`${day}T00:00:00Z`))
    .replace(',', '');
}

/** The date in the UK, as YYYY-MM-DD. */
const londonDay = (now: Date): string =>
  new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Europe/London',
  }).format(now);

/** Are we away? Until midnight UK time at the start of the day we are back. */
export function isHolidayOn(
  settings: Pick<SmsSettings, 'holidayOn' | 'holidayBackOn'>,
  now: Date = new Date()
): boolean {
  if (!(settings.holidayOn && isRealDay(settings.holidayBackOn))) {
    return false;
  }
  return londonDay(now) < settings.holidayBackOn;
}

/** The holiday text for one seller, as a reply to what they sent. */
export function holidayTextFor(
  settings: Pick<SmsSettings, 'holidayBackOn' | 'holidayText'>,
  firstName: string | null
): string {
  return fillTemplate(settings.holidayText, {
    name: firstName,
    backOn: dayLabel(settings.holidayBackOn),
  });
}

/**
 * The same words as a FIRST text, for a form that already gave the address:
 * it needs a hello, who we are, and (from firstTextFor) how to stop. The
 * name goes in the hello, so it is left out of the rest.
 */
export const holidayFirstTemplate = (
  settings: Pick<SmsSettings, 'holidayBackOn' | 'holidayText'>
): string => `Hi {name}, it's Kept. ${holidayTextFor(settings, null)}`;

const text = (v: unknown, fallback: string): string =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, MESSAGE_MAX) : fallback;

const bool = (v: unknown, fallback: boolean): boolean =>
  typeof v === 'boolean' ? v : fallback;

export function parseSmsSettings(value: unknown): SmsSettings {
  const v = (value ?? {}) as Partial<Record<keyof SmsSettings, unknown>>;
  const d = DEFAULT_SMS_SETTINGS;
  const b =
    typeof v.firstTextB === 'string' && v.firstTextB.trim()
      ? v.firstTextB.trim().slice(0, FIRST_TEXT_MAX)
      : null;
  return {
    autoFirstText: bool(v.autoFirstText, d.autoFirstText),
    assistantOn: bool(v.assistantOn, d.assistantOn),
    firstText: text(v.firstText, d.firstText).slice(0, FIRST_TEXT_MAX),
    firstTextHaveAddress: text(
      v.firstTextHaveAddress,
      d.firstTextHaveAddress
    ).slice(0, FIRST_TEXT_MAX),
    inheritedLine: text(v.inheritedLine, d.inheritedLine).slice(0, 160),
    nudge: text(v.nudge, d.nudge),
    botAnswer: text(v.botAnswer, d.botAnswer),
    firstTextB: b,
    abTestOn: bool(v.abTestOn, d.abTestOn) && b !== null,
    closingWithLink: text(v.closingWithLink, d.closingWithLink),
    closingNoLink: text(v.closingNoLink, d.closingNoLink),
    offerTimes: text(v.offerTimes, d.offerTimes),
    firstTextOfferTimes: text(v.firstTextOfferTimes, d.firstTextOfferTimes),
    held: text(v.held, d.held),
    confirmed: text(v.confirmed, d.confirmed),
    cantMake: text(v.cantMake, d.cantMake),
    timeGone: text(v.timeGone, d.timeGone),
    stopConfirm: text(v.stopConfirm, d.stopConfirm),
    handover: text(v.handover, d.handover),
    holidayOn: bool(v.holidayOn, d.holidayOn),
    holidayBackOn: isRealDay(v.holidayBackOn)
      ? v.holidayBackOn
      : d.holidayBackOn,
    holidayText: text(v.holidayText, d.holidayText),
  };
}

export type MessageKey =
  | 'firstText'
  | 'firstTextB'
  | 'firstTextHaveAddress'
  | 'inheritedLine'
  | 'nudge'
  | 'botAnswer'
  | 'closingWithLink'
  | 'closingNoLink'
  | 'offerTimes'
  | 'firstTextOfferTimes'
  | 'held'
  | 'confirmed'
  | 'cantMake'
  | 'timeGone'
  | 'stopConfirm'
  | 'handover'
  | 'holidayText';

const BRACES = /\{(\w+)\}/g;
const ALLOWED_FIELDS: Record<MessageKey, string[]> = {
  firstText: ['name'],
  firstTextB: ['name'],
  firstTextHaveAddress: ['name', 'caller', 'choice'],
  inheritedLine: [],
  nudge: ['name', 'caller'],
  botAnswer: ['caller'],
  closingWithLink: ['name', 'host', 'link', 'caller', 'choice'],
  closingNoLink: ['name', 'callTime', 'caller', 'choice'],
  offerTimes: ['name', 'caller', 'times', 'link'],
  firstTextOfferTimes: ['name', 'caller', 'times', 'link'],
  held: ['name', 'caller', 'when', 'link'],
  confirmed: ['name', 'caller', 'when', 'link'],
  cantMake: ['name', 'caller', 'when', 'link'],
  timeGone: ['name', 'link'],
  stopConfirm: [],
  handover: ['name'],
  holidayText: ['name', 'backOn'],
};

/** What a message is no use without, and what that is. */
const NEEDED: Partial<Record<MessageKey, [field: string, is: string][]>> = {
  closingWithLink: [['link', 'the booking page']],
  offerTimes: [
    ['times', 'the times to pick from'],
    ['link', 'the booking page'],
  ],
  firstTextOfferTimes: [
    ['times', 'the times to pick from'],
    ['link', 'the booking page'],
  ],
  held: [['when', 'the time of the call']],
  confirmed: [['when', 'the time of the call']],
  cantMake: [
    ['when', 'the time of the call'],
    ['link', 'the booking page'],
  ],
  timeGone: [['link', 'the booking page']],
  holidayText: [['backOn', 'the day you are back']],
};

/**
 * Whether a message the founders wrote may be saved. The same rules as the
 * assistant's own texts (no figure, no value or offer talk, no promise
 * about timing, no tax or legal advice, no link typed in) plus: only the
 * {fields} that message can fill, and the booking text must carry {link}.
 */
export function checkTemplate(key: MessageKey, template: string): ReplyCheck {
  const t = template.trim();
  if (!t) {
    return { ok: false, reason: 'it is empty' };
  }
  if (t.length > MESSAGE_MAX) {
    return { ok: false, reason: `it is over ${MESSAGE_MAX} letters` };
  }
  for (const m of t.matchAll(BRACES)) {
    if (!ALLOWED_FIELDS[key].includes(m[1])) {
      return {
        ok: false,
        reason: `{${m[1]}} cannot be filled in this message`,
      };
    }
  }
  if (key === 'botAnswer' && !/\bassistant\b/i.test(t)) {
    return { ok: false, reason: 'it must say it is an assistant' };
  }
  for (const [field, is] of NEEDED[key] ?? []) {
    if (!t.includes(`{${field}}`)) {
      return { ok: false, reason: `it needs {${field}} for ${is}` };
    }
  }
  // Check the words with the fields blanked, so {link} is not a "link".
  const words = t.replace(BRACES, '');
  const check = checkAssistantReply(words, { maxLength: MESSAGE_MAX });
  return check;
}

/** Fill a founder message for one seller. Missing values leave neatly. */
export function fillTemplate(
  template: string,
  values: {
    name?: string | null;
    host?: string | null;
    link?: string | null;
    callTime?: string | null;
    caller?: string | null;
    choice?: string | null;
    backOn?: string | null;
    times?: string | null;
    when?: string | null;
  }
): string {
  let out = template.replace(/\{caller\}/g, values.caller || DEFAULT_CALLER);
  if (!values.choice) {
    out = out
      .replace(/ ?Is \{choice\} better\?/g, '')
      .replace(/ ?\{choice\}/g, '');
  }
  if (!values.name) {
    out = out.replace(NAME_GAP, '');
  }
  if (!values.host) {
    out = out.replace(/ with \{host\}/g, '').replace(/ ?\{host\}/g, '');
  }
  if (!values.callTime) {
    out = out.replace(/ ?\(\{callTime\}\)/g, '').replace(/ ?\{callTime\}/g, '');
  }
  return out
    .replace(
      BRACES,
      (_, k: string) =>
        (values as Record<string, string | null | undefined>)[k] ?? ''
    )
    .replace(SPACE_BEFORE_PUNCT_ALL, '$1')
    .replace(DOUBLE_SPACE, ' ')
    .trim();
}

const SPACE_BEFORE_PUNCT_ALL = /[ \t]+([,.!?])/g;
const DOUBLE_SPACE = /[ \t]{2,}/g;

/**
 * Which first text a seller gets. While the A/B test is on, half get A and
 * half B, decided by their number (the same seller always gets the same
 * one, and a re-run cannot flip it).
 */
export function pickVariant(phone: string, settings: SmsSettings): 'A' | 'B' {
  if (!(settings.abTestOn && settings.firstTextB)) {
    return 'A';
  }
  let h = 0;
  for (const ch of phone) {
    h = (h * 31 + ch.charCodeAt(0)) % 1_000_003;
  }
  return h % 2 === 0 ? 'A' : 'B';
}

export type VariantStats = {
  variant: 'A' | 'B';
  sent: number;
  replied: number;
  allFour: number;
  stopped: number;
};

/** Each variant's results, from the threads that got it. */
export function variantStats(
  threads: { variant: string | null; mode: string; replied: boolean }[]
): VariantStats[] {
  return (['A', 'B'] as const).map((variant) => {
    const mine = threads.filter((t) => (t.variant ?? 'A') === variant);
    return {
      variant,
      sent: mine.length,
      replied: mine.filter((t) => t.replied).length,
      allFour: mine.filter((t) => t.mode === 'done').length,
      stopped: mine.filter((t) => t.mode === 'opted_out').length,
    };
  });
}

/** Below this many sent each, the page says it is too early to tell. */
export const AB_MIN_EACH = 30;

/**
 * The winner, only when both have enough sent and one replies clearly more
 * (5 points or more). Else null: keep testing.
 */
export function abWinner(stats: VariantStats[]): 'A' | 'B' | null {
  const [a, b] = stats;
  if (!(a && b) || a.sent < AB_MIN_EACH || b.sent < AB_MIN_EACH) {
    return null;
  }
  const ra = a.replied / a.sent;
  const rb = b.replied / b.sent;
  if (Math.abs(ra - rb) < 0.05) {
    return null;
  }
  return ra > rb ? 'A' : 'B';
}

const NAME_GAP = / ?\{name\}/g;
const NAME = /\{name\}/g;
const SPACE_BEFORE_PUNCT = /[ \t]+([,.!?])/g;
const HAS_STOP = /\bstop\b/i;

/** The first text for one seller, always ending with how to stop. */
export function firstTextFor(
  template: string,
  sellerName: string | null,
  extra: {
    caller?: string | null;
    choice?: string | null;
    /** The inherited-home line, added after the greeting. */
    gentle?: string | null;
    /** Three times to pick from (timesList), and where to see the rest. */
    times?: string | null;
    link?: string | null;
  } = {}
): string {
  const first = greetingName(sellerName) ?? '';
  let text = (
    first ? template.replace(NAME, first) : template.replace(NAME_GAP, '')
  )
    .replace(SPACE_BEFORE_PUNCT, '$1')
    .trim();
  if (/\{(caller|choice|times|link)\}/.test(text)) {
    text = fillTemplate(text, {
      name: first || null,
      caller: extra.caller,
      choice: extra.choice,
      times: extra.times,
      link: extra.link,
    });
  }
  if (extra.gentle?.trim()) {
    text = withGentleLine(text, extra.gentle.trim());
  }
  return withStopLine(text);
}

/** The gentle line goes after the greeting ("Hi Jo, it's Kept."). */
export function withGentleLine(text: string, line: string): string {
  const m = text.match(/^[^.!?]*[.!?]\s+/);
  return m ? `${m[0]}${line} ${text.slice(m[0].length)}` : `${line} ${text}`;
}

/** The enquiry came through an inherited-home page (probate). */
export const isInheritedEnquiry = (situation: string | null | undefined) =>
  situation === 'probate';

/**
 * The call-time choice, picked by code from the UK time now, so it never
 * offers a time that has passed.
 */
export function callChoice(now: Date = new Date()): string {
  const h = londonHour(now);
  if (h < 12) {
    return 'this afternoon or this evening';
  }
  if (h < 16) {
    return 'later today or tomorrow morning';
  }
  return 'tomorrow morning or tomorrow afternoon';
}

/**
 * The times to pick from, one to a line, and how to answer. Real dates, not
 * "tomorrow": a text can be read the day after it was sent.
 */
export function timesList(times: Date[]): string {
  const numbers = times.map((_, i) => String(i + 1));
  const last = numbers.pop();
  const answer = numbers.length > 0 ? `${numbers.join(', ')} or ${last}` : last;
  return [
    ...times.map((t, i) => `${i + 1}. ${callTimeWords(t)}`),
    `Reply ${answer}.`,
  ].join('\n');
}

const PICKED =
  /^\W*(?:(?:option|number|no\.?|time)\s*)?(1|2|3|one|two|three)(?:st|nd|rd)?\W*(?:(?:please|pls|plz|thanks|thank you|ta|works|suits|is (?:good|fine|great|ok|best)|for me)\W*)*$/i;
const NUMBERS = ['one', 'two', 'three'];

/**
 * Which of the offered times they picked, from "2", "2 please" or "Number
 * two". Anything else, "1pm" and "2 or 3" with it, is null: a person reads
 * it. Never a guess at what they meant.
 */
export function pickedTime(body: string, offered: number): number | null {
  const said = PICKED.exec(body.trim())?.[1]?.toLowerCase();
  if (!said) {
    return null;
  }
  const index = NUMBERS.includes(said) ? NUMBERS.indexOf(said) : +said - 1;
  return index < offered ? index : null;
}

/** "Is this a real person?", "am I talking to a bot?" and the like. */
const BOT_QUESTION =
  /\b(are|is) (you|this|it) (a |an )?(real |actual )?(person|human|bot|robot|ai|computer|machine|automated)\b|\b(talking|speaking|texting|chatting) (to|with) (a |an )?(real person|person|human|bot|robot|ai|computer|machine)\b|\breal person\b|\bhuman\?|\bautomated\b|\b(a )?bot\?/i;

export function isAskingIfBot(body: string): boolean {
  return BOT_QUESTION.test(body);
}

/** The one reminder goes 20 to 72 hours after the first text, never twice. */
export const NUDGE_AFTER_MS = 20 * 3600_000;
export const NUDGE_UNTIL_MS = 72 * 3600_000;

/** Christmas Day, Boxing Day and New Year's Day. */
const QUIET_DAYS = new Set(['12-25', '12-26', '01-01']);

/**
 * No reminder on these days, every year. One went out at 8am on Christmas
 * Day 2026. The first text still goes: it answers a form they just sent us.
 */
export const isQuietDay = (now: Date): boolean =>
  QUIET_DAYS.has(londonDay(now).slice('YYYY-'.length));

export const STOP_LINE = 'Reply STOP to stop texts.';

export function withStopLine(text: string): string {
  return HAS_STOP.test(text) ? text : `${text} ${STOP_LINE}`;
}

/**
 * The reminder for one seller. It says we will call, so while we are away it
 * also says the day we are back.
 */
export function nudgeFor(
  settings: Pick<SmsSettings, 'nudge' | 'holidayOn' | 'holidayBackOn'>,
  who: { name: string | null; caller: string | null },
  now: Date
): string {
  const words = fillTemplate(settings.nudge, who);
  return withStopLine(
    isHolidayOn(settings, now)
      ? `${words} We're back on ${dayLabel(settings.holidayBackOn)}.`
      : words
  );
}

/** STOP, UNSUBSCRIBE, "stop texting me": the seller wants no more texts. */
const STOP_WORDS =
  /^\s*(stop|stopall|unsubscribe|cancel|end|quit|opt ?out|remove me|no more)\b|\bstop (texting|messaging|contacting)\b|\bdon'?t (text|message|contact) me\b/i;

export function isStopRequest(body: string): boolean {
  return STOP_WORDS.test(body);
}

/**
 * What would break a rule in an outgoing assistant text. Any hit and the
 * text is NOT sent: the conversation goes to a person instead. Belt and
 * braces on top of the prompt, because a model can be talked round.
 */
const PRICE = /£|\$|€|\d\s?k\b|\b\d{2,3},\d{3}\b|\b\d{5,}\b/i;
const VALUE_WORDS =
  /\b(worth|valu\w*|offer\w*|pric\w*|estimat\w*|apprais\w*|percent|%|market rate|cash figure|how much (we|i|kept) (would|will|can) pay)\b/i;
const PROMISE_WORDS =
  /\b(guarantee\w*|promise\w*|within \d+|in \d+ (hours?|days?|weeks?)|same[- ]day|24[- ]hours?|two weeks|binding)\b/i;
const LINK = /https?:\/\/|www\.|\.co\.uk|\.com\b/i;
const SENSITIVE =
  /\b(solicitor fees?|tax|inheritance tax|capital gains|legal advice|financial advice)\b/i;

export const ASSISTANT_TEXT_MAX = 320;

export type ReplyCheck = { ok: true } | { ok: false; reason: string };

export function checkAssistantReply(
  text: string,
  opts: { maxLength?: number } = {}
): ReplyCheck {
  const t = text.trim();
  if (!t) {
    return { ok: false, reason: 'empty reply' };
  }
  if (t.length > (opts.maxLength ?? ASSISTANT_TEXT_MAX)) {
    return { ok: false, reason: 'too long' };
  }
  if (PRICE.test(t)) {
    return { ok: false, reason: 'mentions a figure' };
  }
  if (VALUE_WORDS.test(t)) {
    return { ok: false, reason: 'talks about value or an offer' };
  }
  if (PROMISE_WORDS.test(t)) {
    return { ok: false, reason: 'makes a promise about timing' };
  }
  if (LINK.test(t)) {
    return { ok: false, reason: 'contains a link' };
  }
  if (SENSITIVE.test(t)) {
    return { ok: false, reason: 'strays into tax or legal advice' };
  }
  return { ok: true };
}

/** A UK postcode as people type it, normalised to "AB1 2CD". Else null. */
const POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i;

export function findPostcode(text: string | null | undefined): string | null {
  const m = (text ?? '').match(POSTCODE);
  return m ? `${m[1].toUpperCase()} ${m[2].toUpperCase()}` : null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Fold the assistant's new reading into what we hold. A field is only
 * filled, never blanked, and a postcode or email that does not look real is
 * dropped (null beats a guess). Each value is cut to a sane length.
 */
export function mergeFacts(held: SmsFacts, found: SmsFacts): SmsFacts {
  const clean = (v: string | null | undefined, max = 200) => {
    const s = v?.trim();
    return s ? s.slice(0, max) : null;
  };
  const postcode =
    findPostcode(found.postcode) ?? findPostcode(found.address) ?? null;
  const email = clean(found.email, 120);
  return {
    address: held.address ?? clean(found.address),
    postcode: held.postcode ?? postcode,
    reason: held.reason ?? clean(found.reason, 300),
    fullName: held.fullName ?? clean(found.fullName, 80),
    email: held.email ?? (email && EMAIL.test(email) ? email : null),
    callTime: held.callTime ?? clean(found.callTime, 120),
  };
}

/** The four things we need, in the order the assistant asks for them. */
export function missingFacts(f: SmsFacts): string[] {
  const missing: string[] = [];
  if (!(f.postcode && f.address)) {
    missing.push('the full address of the home, with postcode');
  }
  if (!f.reason) {
    missing.push('why they are selling');
  }
  if (!(f.fullName && f.fullName.trim().includes(' '))) {
    missing.push('their full name');
  }
  if (!f.callTime) {
    missing.push('a good day and time for a 10-minute call');
  }
  return missing;
}

/**
 * The assistant's one job is done once the address is in (founders, 20 Dec
 * 2026: "once we get the address, the agent shouldn't ask any more, let Ant
 * look at this"). Code decides, not the model: an address line and a real
 * postcode found in it or beside it.
 */
export const hasAddress = (f: SmsFacts): boolean =>
  Boolean(f.address?.trim() && f.postcode);

export const isComplete = (f: SmsFacts): boolean =>
  missingFacts(f).length === 0;

/** At most this many assistant texts in one conversation, then a person. */
export const MAX_ASSISTANT_TURNS = 6;

/**
 * Quiet hours for the FIRST text only: 8am to 9pm UK time. An enquiry at
 * 11pm gets its text at 8am. Replies to a seller who texted us go at once.
 */
export const SEND_FROM_HOUR = 8;
export const SEND_UNTIL_HOUR = 21;

export function londonHour(now: Date): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Europe/London',
    }).format(now)
  );
}

export function inSendingHours(now: Date = new Date()): boolean {
  const h = londonHour(now);
  return h >= SEND_FROM_HOUR && h < SEND_UNTIL_HOUR;
}

/** The last text once the address is in: the booking link, or a call. */
export function closingText(input: {
  firstName: string | null;
  bookingUrl: string | null;
  hostName: string | null;
  callTime: string | null;
  caller?: string | null;
  now?: Date;
  settings?: SmsSettings;
}): string {
  const choice = callChoice(input.now ?? new Date());
  const caller = input.caller ?? input.hostName ?? null;
  const st = input.settings ?? DEFAULT_SMS_SETTINGS;
  return input.bookingUrl
    ? fillTemplate(st.closingWithLink, {
        name: input.firstName,
        host: input.hostName,
        link: input.bookingUrl,
        caller,
        choice,
      })
    : fillTemplate(st.closingNoLink, {
        name: input.firstName,
        callTime: input.callTime,
        caller,
        choice,
      });
}

/**
 * Every rule a seller text lives by, named once. Each one has tests in
 * __tests__/rules-contract.test.ts, and that file fails if a rule here has
 * none, so a new rule cannot ship untested and an old one cannot drift.
 * Plain words: Settings → Messages lists these to the founders.
 */
export const SMS_RULES = [
  { id: 'no-figure', text: 'Never a price, range or any money figure.' },
  {
    id: 'no-value-talk',
    text: 'Never talk about value, an offer or a valuation.',
  },
  {
    id: 'no-promise',
    text: 'Never promise how fast we reply, offer or complete.',
  },
  { id: 'no-advice', text: 'Never give tax, legal or financial advice.' },
  { id: 'no-link', text: 'No links, except the booking link our code adds.' },
  { id: 'short', text: 'Short texts: the assistant writes under 320 letters.' },
  { id: 'says-stop', text: 'The first text always says how to stop.' },
  { id: 'stop-is-final', text: 'After STOP, nothing more is ever sent.' },
  { id: 'quiet-hours', text: 'First texts only from 8am to 9pm UK time.' },
  { id: 'one-first-text', text: 'One first text per number, ever.' },
  {
    id: 'held-not-sent',
    text: 'A reply that breaks a rule is held, and a person takes over.',
  },
  {
    id: 'person-pauses',
    text: 'When you text from the card, the assistant pauses.',
  },
  {
    id: 'code-decides-done',
    text: 'Code, not the AI, decides when the address is in. Then the assistant stops and hands over.',
  },
  { id: 'never-guess', text: 'Never guess a postcode, email or address.' },
  {
    id: 'ask-only-missing',
    text: 'If the enquiry already gave the full address, we never ask for it again.',
  },
  {
    id: 'call-time-then-stop',
    text: 'The last question is one call-time choice. After that, nothing more is sent by itself, except about a call they picked.',
  },
  {
    id: 'books-only-offered',
    text: 'It holds a call only when they pick one of the times we offered. Anything else waits for you.',
  },
  {
    id: 'held-not-booked',
    text: 'A time they pick is "held", never "booked", until you say yes to it.',
  },
  {
    id: 'holiday-date',
    text: 'While you are away, the last text and the reminder say the day you are back, and we ask for no call time. It stops by itself that day.',
  },
  {
    id: 'gentle-inherited',
    text: 'Enquiries about an inherited home start with a gentle line.',
  },
  {
    id: 'one-nudge',
    text: "One reminder the next day if they have not replied, then no more. Never on Christmas Day, Boxing Day or New Year's Day.",
  },
  {
    id: 'honest-assistant',
    text: 'If asked, it says it is an assistant, never a person.',
  },
  {
    id: 'max-turns',
    text: 'The assistant sends at most 6 texts, then a person takes over.',
  },
  {
    id: 'founder-text-checked',
    text: 'Messages you write are checked against the same rules before saving.',
  },
] as const;

export type SmsRuleId = (typeof SMS_RULES)[number]['id'];
