import {
  getRewrittenUrl,
  unstable_getResponseFromNextConfig as sendThrough,
  unstable_doesMiddlewareMatch as signInCheckRuns,
} from 'next/experimental/testing/server';
import { describe, expect, it, vi } from 'vitest';
import { GET } from '../app/api/no-such-file/route';
import { config } from '../middleware';
import nextConfig from '../next.config';

vi.mock('@/env', () => ({ env: {} }));
vi.mock('@repo/observability/next-config', () => ({
  withLogging: (settings: unknown) => settings,
}));
vi.mock('@repo/auth/middleware', () => ({
  authMiddleware: (check: unknown) => check,
  clerkClient: vi.fn(),
}));
vi.mock('@repo/security/middleware', () => ({
  noseconeMiddleware: vi.fn(),
  noseconeOptions: {},
}));

const checked = (url: string) => signInCheckRuns({ config, nextConfig, url });

const sentTo = async (url: string) => {
  const answer = await sendThrough({
    url: `https://kept.test${url}`,
    nextConfig,
  });
  const to = getRewrittenUrl(answer);
  return to && new URL(to).pathname;
};

const ENDINGS = [
  ...['html', 'htm', 'css', 'js', 'webmanifest', 'ico', 'svg', 'png', 'gif'],
  ...['jpg', 'jpeg', 'webp', 'ttf', 'woff', 'woff2'],
  ...['csv', 'doc', 'docx', 'xls', 'xlsx', 'zip'],
];

describe('an address with nothing there', () => {
  it.each([
    '/_vercel/insights/script.js',
    '/apple-touch-icon-120x120.png',
    '/deals/favicon.ico',
    ...ENDINGS.map((ending) => `/missing.${ending}`),
  ])(
    '%s is a file: a plain "not found", and nobody is asked who they are',
    async (url) => {
      expect(checked(url)).toBe(false);
      expect(await sentTo(url)).toBe('/api/no-such-file');
    }
  );

  it.each([
    '/',
    '/pipeline',
    '/nothing-here',
    '/deals/cmy58b8hz00627d3gj7ykf3eb',
    // Each has a file ending in the middle: .doc, .js, .gif.
    '/inbox/j.docherty%40example.co.uk',
    '/inbox/a.jsmith%40example.com',
    '/inbox/m.gifford%40example.com',
    // A download of our own can be called anything.
    '/api/homes.csv',
  ])('%s is ours: the sign-in check runs first', async (url) => {
    expect(checked(url)).toBe(true);
    expect(await sentTo(url)).toBeNull();
  });

  it('leaves Next and the PostHog script to answer for themselves', async () => {
    expect(await sentTo('/_next/static/chunks/gone.js')).toBeNull();
    expect(await sentTo('/ingest/static/array.js')).toBe('/static/array.js');
  });

  it('says so with a 404', () => {
    expect(GET().status).toBe(404);
  });
});
