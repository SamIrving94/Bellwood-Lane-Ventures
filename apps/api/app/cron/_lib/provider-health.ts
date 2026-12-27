import { database } from '@repo/database';
import { emailFounders } from '@repo/email/founders';
import {
  type ProviderProbe,
  probeEpc,
  probePostcodeUprns,
  probePropertyData,
} from '@repo/property-data';
import { pushToFounders } from '@repo/push';
import {
  ACCOUNT_PROBES,
  type AccountProvider,
  type AccountTrouble,
  accountCard,
  accountEmail,
} from './account-checks';

/**
 * Daily data-provider key check.
 *
 * WHY: on 18 Oct 2026 a UPRN golden-set run found the OS Places key dead
 * ("OS Places: invalid API key"). The client returns null on failure by
 * design, so the UPRN matcher had silently fallen back to EPC-only and no
 * lead could reach "high" confidence — and nothing said so. This makes one
 * cheap read-only call per provider each morning, logs the result as an
 * AgentEvent, and raises ONE founder card when a provider flips to failing.
 *
 * Noise contract (same shape as /cron/watchdog):
 *   - One card per provider, keyed `provider-health:<provider>`.
 *   - A flip ok → failing raises (or reopens) the card.
 *   - Still failing next morning: an open card is refreshed in place; a card
 *     the founder already closed stays closed until the provider recovers
 *     and fails again. No daily nagging about a known outage.
 *   - Recovery auto-completes the card.
 *
 * The three accounts that run on credit or an allowance (OpenRouter, Twilio,
 * Resend: ./account-checks.ts) are checked here too. They can also be `low`,
 * and a new or worse fault is EMAILED to both founders as well as carded,
 * because each of them stops something a seller is waiting for.
 *
 * OS Places is deliberately NOT probed: its trial licence expired and won't
 * be renewed (founder decision, 18 Oct 2026), so a probe would be a card
 * that can never close. PropertyData /uprns replaces it as the UPRN
 * matcher's second source.
 *
 * Key values never leave this module: every message is redacted before it
 * is stored or returned.
 */

const DATA_PROVIDERS = ['epc', 'propertydata', 'propertydata-uprns'] as const;
type DataProvider = (typeof DATA_PROVIDERS)[number];
const ACCOUNTS = Object.keys(ACCOUNT_PROBES) as AccountProvider[];

export type ProviderName = DataProvider | AccountProvider;
/** `low`: still works, but will stop soon. Accounts only. */
export type ProviderStatus = 'ok' | 'low' | 'failing';

export type ProviderCheck = {
  provider: ProviderName;
  status: ProviderStatus;
  detail?: string;
  error?: string;
  ms: number;
};

export type CardAction = 'raise' | 'refresh' | 'resolve';

// Any valid unit postcode works: an empty answer still proves the key was
// accepted. Downing Street is a stable, real postcode.
export const PROBE_POSTCODE = 'SW1A 2AA';

// /uprns must return HOMES to count as healthy, so it needs a residential
// postcode, not Downing Street.
export const UPRNS_PROBE_POSTCODE = 'SW6 3EF';

const PROVIDER_LABEL: Record<ProviderName, string> = {
  epc: 'EPC register',
  propertydata: 'PropertyData',
  'propertydata-uprns': 'PropertyData UPRN lookup',
  openrouter: 'OpenRouter',
  twilio: 'Twilio',
  resend: 'Resend',
};

const PROVIDER_KEY_VAR: Record<DataProvider, string> = {
  epc: 'EPC_API_TOKEN',
  propertydata: 'PROPERTYDATA_API_KEY',
  'propertydata-uprns': 'PROPERTYDATA_API_KEY',
};

// What a dead key quietly does downstream — so the card says why it matters.
const PROVIDER_IMPACT: Record<DataProvider, string> = {
  epc: 'UPRN matching and EPC enrichment get no certificates, so leads lose floor area and energy band.',
  propertydata:
    'Appraisals, comps and scouting calls fail, so the AVM records no-valuation.',
  'propertydata-uprns':
    'The UPRN matcher loses its second source, so no lead can reach "high" confidence and own-certificate floor areas stop.',
};

const PROBES: Record<DataProvider, () => Promise<ProviderProbe>> = {
  epc: () => probeEpc(PROBE_POSTCODE),
  propertydata: () => probePropertyData(),
  'propertydata-uprns': () => probePostcodeUprns(UPRNS_PROBE_POSTCODE),
};

const settingKey = (p: ProviderName) => `provider-health:${p}`;
export const dedupKeyFor = (p: ProviderName) => `provider-health:${p}`;

const SECRET_VARS = [
  ...Object.values(PROVIDER_KEY_VAR),
  'OPENROUTER_API_KEY',
  'OPENROUTER_MANAGEMENT_KEY',
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'RESEND_TOKEN',
];

/** Strip every configured key value, and any `key=` query param, from text. */
export function redactSecrets(
  text: string,
  secrets: Array<string | undefined> = SECRET_VARS.map((v) => process.env[v])
): string {
  let out = text;
  for (const s of secrets) {
    if (s && s.length >= 4) {
      out = out.split(s).join('[redacted]');
    }
  }
  return out.replace(/([?&]key=)[^&\s]+/gi, '$1[redacted]');
}

export function cardActionFor(
  previous: ProviderStatus | null,
  current: ProviderStatus
): CardAction {
  if (current === 'ok') {
    return 'resolve';
  }
  // Low, then stopped, is news. Stopped, then low, is on its way back.
  const worse = previous === 'low' && current === 'failing';
  return previous === null || previous === 'ok' || worse ? 'raise' : 'refresh';
}

const isAccount = (p: ProviderName): p is AccountProvider =>
  (ACCOUNTS as ProviderName[]).includes(p);

const asTrouble = (
  check: ProviderCheck,
  provider: AccountProvider
): AccountTrouble => ({
  provider,
  status: check.status === 'low' ? 'low' : 'failing',
  error: check.error,
});

export function buildFailureCard(check: ProviderCheck): {
  title: string;
  description: string;
} {
  const { provider } = check;
  if (isAccount(provider)) {
    return accountCard(asTrouble(check, provider));
  }
  const label = PROVIDER_LABEL[provider];
  return {
    title: `${label} is failing: check ${PROVIDER_KEY_VAR[provider]}`,
    description: [
      `The daily provider check could not get an answer from ${label}.`,
      `Error: ${check.error ?? 'unknown'}`,
      `Impact: ${PROVIDER_IMPACT[provider]}`,
      `Fix: check ${PROVIDER_KEY_VAR[provider]} in Vercel (bellwood-api), then redeploy. This card closes itself once the next check passes.`,
    ].join('\n'),
  };
}

async function checkData(provider: DataProvider): Promise<ProviderCheck> {
  const started = Date.now();
  let result: ProviderProbe;
  try {
    result = await PROBES[provider]();
  } catch (err) {
    result = {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
  const ms = Date.now() - started;
  return result.ok
    ? { provider, status: 'ok', detail: redactSecrets(result.detail), ms }
    : {
        provider,
        status: 'failing',
        error: redactSecrets(result.error).slice(0, 200),
        ms,
      };
}

async function checkAccount(provider: AccountProvider): Promise<ProviderCheck> {
  const started = Date.now();
  const result = await ACCOUNT_PROBES[provider]();
  const ms = Date.now() - started;
  return result.status === 'ok'
    ? { provider, status: 'ok', detail: redactSecrets(result.detail), ms }
    : {
        provider,
        status: result.status,
        error: redactSecrets(result.error).slice(0, 200),
        ms,
      };
}

/** Run every probe; a probe that throws is a failure, never a crash. */
export function runProviderChecks(): Promise<ProviderCheck[]> {
  return Promise.all([
    ...DATA_PROVIDERS.map(checkData),
    ...ACCOUNTS.map(checkAccount),
  ]);
}

async function readPreviousStatus(
  provider: ProviderName
): Promise<{ status: ProviderStatus | null; told: boolean }> {
  const row = await database.setting.findUnique({
    where: { key: settingKey(provider) },
  });
  const value = row?.value as
    | { status?: ProviderStatus; told?: boolean }
    | undefined;
  return { status: value?.status ?? null, told: value?.told !== false };
}

async function applyCardAction(
  check: ProviderCheck,
  action: CardAction
): Promise<void> {
  const dedupKey = dedupKeyFor(check.provider);
  const metadata = { provider: check.provider, error: check.error ?? null };

  if (action === 'resolve') {
    await database.founderAction.updateMany({
      where: { dedupKey, status: { in: ['pending', 'in_progress'] } },
      data: { status: 'completed', resolvedAt: new Date() },
    });
    return;
  }

  const { title, description } = buildFailureCard(check);
  if (action === 'refresh') {
    // Only touch a card that is still open — never reopen a dismissed one.
    await database.founderAction.updateMany({
      where: { dedupKey, status: { in: ['pending', 'in_progress'] } },
      data: { title, description, metadata },
    });
    return;
  }

  await database.founderAction.upsert({
    where: { dedupKey },
    create: {
      type: 'general',
      priority: 'high',
      title,
      description,
      agent: 'system',
      dedupKey,
      metadata,
    },
    update: {
      status: 'pending',
      priority: 'high',
      title,
      description,
      resolvedAt: null,
      resolvedBy: null,
      metadata,
    },
  });
}

/**
 * Tell both founders about accounts that are new to trouble. By email, which
 * needs no database; by phone alert when the email will not go, which is what
 * happens when the account in trouble IS the email service.
 */
async function tellFounders(troubles: AccountTrouble[]): Promise<boolean> {
  const message = accountEmail(troubles);
  if (await emailFounders(message)) {
    return true;
  }
  const push = await pushToFounders({
    kind: 'service',
    title: 'Something needs fixing',
    body: message.subject,
    url: '/',
    tag: 'service',
  });
  return !push.skipped && push.sent > 0;
}

export async function runProviderHealth(): Promise<{
  checks: ProviderCheck[];
  raised: ProviderName[];
}> {
  const checks = await runProviderChecks();
  const raised: ProviderName[] = [];
  const news: AccountTrouble[] = [];
  const checkedAt = new Date().toISOString();

  for (const check of checks) {
    const { provider } = check;
    // Card bookkeeping is best-effort per provider: one DB hiccup must not
    // stop the others being checked or the run being logged.
    let told = true;
    try {
      const previous = await readPreviousStatus(provider);
      const action = cardActionFor(previous.status, check.status);
      told = previous.told && action !== 'raise';
      await applyCardAction(check, action);
      if (action === 'raise') {
        raised.push(provider);
      }
    } catch {
      // Non-fatal for a monitoring route. With no memory of yesterday, say it
      // again rather than risk nobody hearing.
      told = false;
    }
    if (isAccount(provider) && check.status !== 'ok' && !told) {
      news.push(asTrouble(check, provider));
    }
  }

  const heard = news.length === 0 || (await tellFounders(news));

  for (const check of checks) {
    // `told: false` makes tomorrow's run try again: nobody got this one.
    const told = heard || !news.some((n) => n.provider === check.provider);
    const value = { status: check.status, error: check.error, checkedAt, told };
    await database.setting
      .upsert({
        where: { key: settingKey(check.provider) },
        create: { key: settingKey(check.provider), value },
        update: { value },
      })
      .catch(() => undefined);
  }

  const failing = checks.filter((c) => c.status !== 'ok');
  await database.agentEvent.create({
    data: {
      agent: 'system',
      eventType: 'provider_health',
      summary:
        failing.length === 0
          ? `Provider check: all ${checks.length} ok`
          : `Provider check: ${failing.map((c) => PROVIDER_LABEL[c.provider]).join(', ')} failing or low`,
      count: failing.length,
      payload: { checks, raised },
    },
  });

  return { checks, raised };
}
