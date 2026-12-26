import { withFirstZero } from '@repo/database/phone';

/**
 * UK mobile numbers in the one form texts need: +447XXXXXXXXX. Landlines
 * cannot get texts, so they come back null, and so does anything that is
 * not clearly a UK mobile. Never guessed: null means "do not text".
 */
const NON_DIGITS = /\D/g;

export function ukMobileE164(phone: string | null | undefined): string | null {
  if (!phone) {
    return null;
  }
  let d = withFirstZero(phone).replace(NON_DIGITS, '');
  if (d.startsWith('00')) {
    d = d.slice(2);
  }
  if (d.startsWith('0')) {
    d = `44${d.slice(1)}`;
  }
  if (d.startsWith('440')) {
    // +44 (0)7... written with the 0 kept in.
    d = `44${d.slice(3)}`;
  }
  return /^447\d{9}$/.test(d) ? `+${d}` : null;
}

/** The last 10 digits, for matching a number however it was typed. */
export function phoneKey(phone: string | null | undefined): string | null {
  const d = (phone ?? '').replace(NON_DIGITS, '');
  return d.length >= 10 ? d.slice(-10) : null;
}
