const PHONE = /iPhone|iPod|Android.*Mobile/i;

/**
 * A phone, going by what its browser says about itself. Only good for leaving
 * out work a small screen would never show: the layout itself goes by the
 * room there is.
 */
export const isPhone = (userAgent: string | null): boolean =>
  PHONE.test(userAgent ?? '');
