/**
 * WHAT A PUSH ALERT SAYS
 * ----------------------
 * Pure, so it is tested without a browser or a database.
 *
 * An alert shows on a locked phone, where anyone nearby can read it. So it
 * carries the least that still tells a founder what to do: what happened,
 * the seller's FIRST name and the postcode's first half. Never a phone
 * number, an email address, a full address, a price or the text of a
 * message. Tapping it opens the card, or the conversation when there is one
 * to answer, behind sign-in.
 */

export type AlertKind =
  | 'new_lead'
  | 'seller_email'
  | 'seller_text'
  | 'call_booked'
  /** A service we pay for needs fixing. Cannot be switched off. */
  | 'service'
  | 'test';

/** The kinds that are about a card. */
export type DealAlertKind = Exclude<AlertKind, 'service' | 'test'>;

/** The kinds a founder can switch off, in the order Settings shows them. */
export const ALERT_CHOICES: {
  kind: DealAlertKind;
  label: string;
}[] = [
  { kind: 'new_lead', label: 'New leads' },
  { kind: 'seller_text', label: 'Texts from sellers' },
  { kind: 'seller_email', label: 'Emails on a card' },
  { kind: 'call_booked', label: 'Calls booked' },
];

/** Setting key holding one founder's switched-off kinds. */
export const alertPrefsKey = (userId: string) => `push.alerts.${userId}`;

/** The kinds a stored Setting value switches off. Anything odd: none. */
export function readOffKinds(value: unknown): AlertKind[] {
  const off = (value as { off?: unknown } | null)?.off;
  if (!Array.isArray(off)) {
    return [];
  }
  const known = new Set<string>(ALERT_CHOICES.map((c) => c.kind));
  return off.filter(
    (k): k is AlertKind => typeof k === 'string' && known.has(k)
  );
}

export type PushAlert = {
  kind: AlertKind;
  title: string;
  body: string;
  /** A path in the dashboard, opened when the alert is tapped. */
  url: string;
  /**
   * Alerts with the same tag replace each other on the phone, so five
   * emails on one card are one alert, not five.
   */
  tag: string;
};

export type AlertDeal = {
  id: string;
  sellerName: string | null;
  postcode: string | null;
};

/** "Margaret Smith" → "Margaret". Titles and initials are skipped. */
export function firstName(full: string | null | undefined): string | null {
  if (!full) {
    return null;
  }
  const words = full
    .trim()
    .split(/\s+/)
    .filter((w) => !/^(mr|mrs|ms|miss|dr|mx)\.?$/i.test(w))
    .filter((w) => w.replace(/\./g, '').length > 1);
  const first = words[0];
  if (!first || /[@\d]/.test(first)) {
    // Looks like an email or a number, not a name: show nothing.
    return null;
  }
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** "SE9 1AB" → "SE9". Anything that is not a UK postcode → null. */
export function outwardCode(
  postcode: string | null | undefined
): string | null {
  if (!postcode) {
    return null;
  }
  const compact = postcode.toUpperCase().replace(/\s+/g, '');
  const match = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})?$/.exec(compact);
  return match ? match[1] : null;
}

function who(deal: AlertDeal): string {
  const name = firstName(deal.sellerName);
  const area = outwardCode(deal.postcode);
  if (name && area) {
    return `${name}, ${area}`;
  }
  return name ?? area ?? 'a seller';
}

/**
 * The alert for a card. `via` says where a new lead came from, in plain
 * words ("website form", "Meta form").
 */
export function alertFor(
  kind: DealAlertKind,
  deal: AlertDeal,
  opts: { via?: string } = {}
): PushAlert {
  const url = `/deals/${deal.id}`;
  /** Every text and email with them, and the box to answer in. */
  const thread = `/inbox/seller/${deal.id}`;
  const person = who(deal);
  switch (kind) {
    case 'new_lead':
      return {
        kind,
        title: 'New lead',
        body: opts.via ? `${person} · ${opts.via}` : person,
        url,
        tag: `lead-${deal.id}`,
      };
    case 'seller_email':
      return {
        kind,
        title: 'New email',
        body: `About ${person}`,
        url: thread,
        tag: `email-${deal.id}`,
      };
    case 'seller_text':
      return {
        kind,
        title: 'New text',
        body: `${person} sent a text`,
        url: thread,
        tag: `text-${deal.id}`,
      };
    case 'call_booked':
      return {
        kind,
        title: 'Call booked',
        body: `${person} booked a call`,
        url,
        tag: `call-${deal.id}`,
      };
    default: {
      const never: never = kind;
      throw new Error(`Unknown alert kind ${String(never)}`);
    }
  }
}

/** A text from a number that is on no card. It opens "Whose is this?". */
export const unknownTextAlert = (threadId: string): PushAlert => ({
  kind: 'seller_text',
  title: 'New text',
  body: 'From a number we do not know',
  url: `/inbox/number/${threadId}`,
  tag: `text-${threadId}`,
});

export const TEST_ALERT: PushAlert = {
  kind: 'test',
  title: 'Kept alerts are on',
  body: 'This phone will get new leads and seller replies.',
  url: '/pipeline',
  tag: 'test',
};

/** A short label for the device list, from the browser's user agent. */
export function deviceLabel(userAgent: string | null | undefined): string {
  const ua = userAgent ?? '';
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Mac OS X/.test(ua)
          ? 'Mac'
          : /Windows/.test(ua)
            ? 'Windows'
            : 'Device';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : null;
  return browser && os !== 'iPhone' && os !== 'iPad' ? `${os}, ${browser}` : os;
}
