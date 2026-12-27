import { brand } from '@repo/brand';

const LAST_SLASH = /\/$/;

/**
 * The public site, for links we send people. In production always our own
 * domain, never NEXT_PUBLIC_WEB_URL: that still names the old host (see
 * getWebOrigin in @repo/deal-updates). A preview links to itself.
 */
export function webUrl(): string {
  const url =
    process.env.VERCEL_ENV === 'production'
      ? brand.url
      : process.env.NEXT_PUBLIC_WEB_URL || 'http://localhost:3001';
  return url.replace(LAST_SLASH, '');
}
