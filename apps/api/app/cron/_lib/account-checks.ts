import { smsConfig } from '@repo/sms/twilio';

/**
 * Can the three services that run on credit or an allowance still do their
 * job: OpenRouter (all AI), Twilio (seller texts), Resend (our emails)?
 *
 * WHY: on 24 Dec 2026 the database plan ran out with nobody told. These three
 * could stop the same way: a first text that Twilio refuses is only a line in
 * a log. /cron/provider-health asks each one every morning and emails both
 * founders the first time something is low or broken.
 *
 * What it cannot see:
 *   - OpenRouter shows the account's credit only to a "management" key
 *     (OPENROUTER_MANAGEMENT_KEY, optional). Without one we still find an
 *     empty account, by asking for one tiny paid answer, but not a low one.
 *   - Resend prints how much is USED, never the plan's limit. Only free
 *     accounts get the daily figure, so that is how we know the free limits
 *     apply. A free day that fills up after the morning check is not seen.
 */

export type AccountProvider = 'openrouter' | 'twilio' | 'resend';

export type AccountProbe =
  | { status: 'ok'; detail: string }
  | { status: 'low'; error: string }
  | {
      status: 'failing';
      error: string;
      /** No clear answer (timeout, 5xx): worth one more try before an alarm. */
      unsure?: boolean;
    };

/** Below this many dollars of AI credit, say so. */
export const LOW_AI_CREDIT = 5;
/** Below this much Twilio balance (in the account's currency), say so. */
export const LOW_TEXT_BALANCE = 5;
/** Resend's free plan, sent and received together. Say so at 80%. */
export const FREE_EMAILS = { day: 100, month: 3000 };
const NEARLY_FULL = 0.8;

const TIMEOUT_MS = 8000;
const RETRY_AFTER_MS = 3000;
const OPENROUTER = 'https://openrouter.ai/api/v1';
/** One of the cheapest models in the fallback chain (packages/ai/routing.ts). */
const PROBE_MODEL = 'deepseek/deepseek-v4-flash';

type Reply = { status: number; headers: Headers; body: unknown };

async function ask(url: string, init: RequestInit = {}): Promise<Reply> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return {
    status: res.status,
    headers: res.headers,
    body: await res.json().catch(() => null),
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null;

/** A field of a JSON object, or undefined when there is no such thing. */
const field = (body: unknown, name: string): unknown =>
  isRecord(body) ? body[name] : undefined;

/** A real number out of a number or a numeric string. Null for all else. */
function amount(value: unknown): number | null {
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

const refused = (name: string, status: number): AccountProbe => ({
  status: 'failing',
  error: `${name} answered ${status}`,
  unsure: status === 429 || status >= 500,
});

/** What is left, judged against the point where we want to be told. */
function judge(left: number, floor: number, words: string): AccountProbe {
  if (left <= 0) {
    return { status: 'failing', error: `Nothing left: ${words}` };
  }
  return left < floor
    ? { status: 'low', error: `Running low: ${words}` }
    : { status: 'ok', detail: words };
}

export async function probeOpenRouter(): Promise<AccountProbe> {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key) {
    return { status: 'failing', error: 'OPENROUTER_API_KEY is not set' };
  }
  const bearer = (k: string) => ({ Authorization: `Bearer ${k}` });

  const info = await ask(`${OPENROUTER}/key`, { headers: bearer(key) });
  if (info.status !== 200) {
    return refused('OpenRouter', info.status);
  }

  // The key can be fine with nothing in the account, so ask for an answer
  // that costs money. 402 is OpenRouter's "no credit". Anything else that
  // goes wrong here is about this one model, not about our money.
  const paid = await ask(`${OPENROUTER}/chat/completions`, {
    method: 'POST',
    headers: { ...bearer(key), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: PROBE_MODEL,
      max_tokens: 16,
      messages: [{ role: 'user', content: 'Say OK.' }],
    }),
  }).catch(() => null);
  if (paid?.status === 402) {
    return { status: 'failing', error: 'OpenRouter says there is no credit' };
  }

  // A key can have its own spending cap. Null means it has none.
  const capLeft = amount(field(field(info.body, 'data'), 'limit_remaining'));
  if (capLeft !== null && capLeft < LOW_AI_CREDIT) {
    return judge(
      capLeft,
      LOW_AI_CREDIT,
      `$${capLeft.toFixed(2)} left on this key's spending cap`
    );
  }

  const managementKey = process.env.OPENROUTER_MANAGEMENT_KEY?.trim();
  if (managementKey) {
    const credits = await ask(`${OPENROUTER}/credits`, {
      headers: bearer(managementKey),
    }).catch(() => null);
    const data = field(credits?.body, 'data');
    const bought = amount(field(data, 'total_credits'));
    const used = amount(field(data, 'total_usage'));
    if (bought !== null && used !== null) {
      const left = bought - used;
      return judge(left, LOW_AI_CREDIT, `$${left.toFixed(2)} of AI credit`);
    }
    return { status: 'ok', detail: 'Works. The credit left could not be read' };
  }
  return paid?.status === 200
    ? { status: 'ok', detail: 'Works. The credit left is not visible to us' }
    : { status: 'ok', detail: 'Key works. The paid test gave no clear answer' };
}

export async function probeTwilio(): Promise<AccountProbe> {
  const config = smsConfig();
  if (!config) {
    return { status: 'failing', error: 'The Twilio settings are not all set' };
  }
  const { accountSid, authToken } = config;
  const login = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
  const reply = await ask(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Balance.json`,
    { headers: { Authorization: `Basic ${login}` } }
  );
  if (reply.status !== 200) {
    // 20005 is Twilio's "account not active", which is what an empty one is.
    return field(reply.body, 'code') === 20005
      ? { status: 'failing', error: 'Twilio has stopped the account' }
      : refused('Twilio', reply.status);
  }
  const left = amount(field(reply.body, 'balance'));
  if (left === null) {
    return { status: 'failing', error: 'Twilio gave no balance', unsure: true };
  }
  const currency = field(reply.body, 'currency');
  return judge(
    left,
    LOW_TEXT_BALANCE,
    `${left.toFixed(2)} ${typeof currency === 'string' ? currency : ''}`.trim()
  );
}

export async function probeResend(): Promise<AccountProbe> {
  const key = process.env.RESEND_TOKEN?.trim();
  if (!key) {
    return { status: 'failing', error: 'RESEND_TOKEN is not set' };
  }
  const reply = await ask('https://api.resend.com/domains', {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (reply.status !== 200) {
    const name = field(reply.body, 'name');
    if (name === 'restricted_api_key') {
      return {
        status: 'ok',
        detail: 'Key works. It can only send, so usage is not visible to us',
      };
    }
    if (name === 'daily_quota_exceeded' || name === 'monthly_quota_exceeded') {
      return { status: 'failing', error: 'The email allowance is used up' };
    }
    return refused('Resend', reply.status);
  }

  const today = amount(reply.headers.get('x-resend-daily-quota'));
  const month = amount(reply.headers.get('x-resend-monthly-quota'));
  if (today === null) {
    return {
      status: 'ok',
      detail:
        month === null ? 'Key works' : `Key works. ${month} emails this month`,
    };
  }
  const words = `${today} of ${FREE_EMAILS.day} emails today, ${month ?? 'unknown'} of ${FREE_EMAILS.month} this month`;
  const share = Math.max(
    today / FREE_EMAILS.day,
    (month ?? 0) / FREE_EMAILS.month
  );
  return judge(1 - share, 1 - NEARLY_FULL, words);
}

/** One more try when there was no clear answer: a blip is not an alarm. */
export async function askTwice(
  probe: () => Promise<AccountProbe>,
  pauseMs = RETRY_AFTER_MS
): Promise<AccountProbe> {
  const once = (): Promise<AccountProbe> =>
    probe().catch((err) => ({
      status: 'failing',
      error: err instanceof Error ? err.message : String(err),
      unsure: true,
    }));
  const first = await once();
  if (first.status !== 'failing' || !first.unsure) {
    return first;
  }
  await new Promise((resolve) => setTimeout(resolve, pauseMs));
  return once();
}

export const ACCOUNT_PROBES: Record<
  AccountProvider,
  () => Promise<AccountProbe>
> = {
  openrouter: () => askTwice(probeOpenRouter),
  twilio: () => askTwice(probeTwilio),
  resend: () => askTwice(probeResend),
};

type Words = { name: string; stops: string; fix: string };

const WORDS: Record<AccountProvider, Words> = {
  openrouter: {
    name: 'AI (OpenRouter)',
    stops:
      'With no credit, the AI features stop: the replies to sellers’ texts, and the summaries on cards.',
    fix: 'Open https://openrouter.ai/settings/credits, add credit, and turn on auto top-up.',
  },
  twilio: {
    name: 'Texts (Twilio)',
    stops:
      'With no balance, new sellers get no first text and calls to our number are not put through.',
    fix: 'Open https://console.twilio.com, go to Billing, add money, and turn on auto recharge.',
  },
  resend: {
    name: 'Email (Resend)',
    stops:
      'When the allowance is used up, the app sends no email: not to sellers, and not to you.',
    fix: 'Open https://resend.com/settings/billing and pick a bigger plan.',
  },
};

export type AccountTrouble = {
  provider: AccountProvider;
  status: 'low' | 'failing';
  error?: string;
};

const KEY_TROUBLE = /answered 40[13]|not (all )?set$/;

const headline = ({ provider, status }: AccountTrouble) =>
  `${WORDS[provider].name} ${status === 'low' ? 'is running low' : 'is not working'}`;

export function accountCard(trouble: AccountTrouble): {
  title: string;
  description: string;
} {
  const { stops, fix: topUp } = WORDS[trouble.provider];
  // A refused or missing key is not fixed by paying more.
  const fix = KEY_TROUBLE.test(trouble.error ?? '')
    ? 'The key is the problem, not the money. Tell Claude "the key is not working", and name the service.'
    : topUp;
  return {
    title: headline(trouble),
    description: [
      `What we saw: ${trouble.error ?? 'no answer'}.`,
      stops,
      `To fix it: ${fix}`,
      'This card closes itself once the next morning check passes.',
    ].join('\n'),
  };
}

export function accountEmail(troubles: AccountTrouble[]): {
  subject: string;
  text: string;
} {
  return {
    subject: troubles.map(headline).join('. '),
    text: [
      ...troubles.flatMap((t) => {
        const { title, description } = accountCard(t);
        return [title, '', description, ''];
      }),
      'We check every morning. You get this email once, and again if it gets worse.',
    ].join('\n'),
  };
}
