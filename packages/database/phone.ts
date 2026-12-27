const NOT_A_DIGIT = /\D/g;
const LOST_ZERO = /^7\d{9}$/;

/**
 * "7700 900123": a UK mobile typed without its first 0. About 1 seller in 20
 * types it that way (25 Dec 2026: 2 of the 38 numbers we held). One of them
 * got no text from us, and could not be rung from their card.
 *
 * Ten digits that start with a 7 are nothing else on a UK form, so this puts
 * the 0 back. Anything else comes back exactly as it was typed.
 */
export const withFirstZero = (phone: string): string => {
  const digits = phone.replace(NOT_A_DIGIT, '');
  return LOST_ZERO.test(digits) ? `0${digits}` : phone;
};
