import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  founderVerdict,
  readFounderRule,
  usesOrgFallback,
} from '@repo/auth/founder-rule';
import { describe, expect, it } from 'vitest';
import { NOT_FOUNDER_REDIRECT, pathAccess } from '../lib/founder-gate';

const APP_DIR = join(__dirname, '..', 'app');

describe('pathAccess: which pages the middleware keeps for founders', () => {
  it('keeps every founder page folder for founders', () => {
    const folders = readdirSync(join(APP_DIR, '(authenticated)'), {
      withFileTypes: true,
    })
      .filter((entry) => entry.isDirectory() && entry.name !== 'components')
      .map((entry) => entry.name);
    expect(folders.length).toBeGreaterThan(10);
    for (const folder of folders) {
      expect(pathAccess(`/${folder}`), folder).toBe('founder');
      expect(pathAccess(`/${folder}/some-id`), folder).toBe('founder');
    }
    expect(pathAccess('/')).toBe('founder');
  });

  it('leaves the marketer report, sign-in and API routes open', () => {
    expect(pathAccess('/reports/marketing')).toBe('open');
    expect(pathAccess('/reports/marketing/export')).toBe('open');
    expect(pathAccess('/sign-in')).toBe('open');
    expect(pathAccess('/sign-in/factor-one')).toBe('open');
    expect(pathAccess('/sign-up')).toBe('open');
    expect(pathAccess('/api/upload')).toBe('open');
  });

  it('matches whole path segments only', () => {
    expect(pathAccess('/reports')).toBe('founder');
    expect(pathAccess('/reports/marketing-secret')).toBe('founder');
    expect(pathAccess('/apixyz')).toBe('founder');
    expect(pathAccess('/sign-input')).toBe('founder');
  });

  it('sends a non-founder to a page that is open, so it cannot loop', () => {
    expect(pathAccess(NOT_FOUNDER_REDIRECT)).toBe('open');
  });

  it('opens every marketer page the app has', () => {
    const walk = (dir: string, base: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        if (!entry.isDirectory()) {
          return entry.name === 'page.tsx' || entry.name === 'route.ts'
            ? [base || '/']
            : [];
        }
        return walk(join(dir, entry.name), `${base}/${entry.name}`);
      });
    const pages = walk(join(APP_DIR, '(marketing-view)'), '');
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages) {
      expect(pathAccess(page), page).toBe('open');
    }
  });
});

describe('founderVerdict: the rule requireFounder and the middleware share', () => {
  const session = { userId: 'user_a', orgId: null };

  it('falls back to organisation membership when no list is set', () => {
    const rule = readFounderRule({});
    expect(usesOrgFallback(rule)).toBe(true);
    expect(founderVerdict(rule, session)).toBe('not_founder');
    expect(founderVerdict(rule, { ...session, orgId: 'org_1' })).toBe(
      'founder'
    );
  });

  it('lets a listed user id in without looking up emails', () => {
    const rule = readFounderRule({
      FOUNDER_USER_IDS: ' user_b , user_a ',
      FOUNDER_EMAIL_ALLOWLIST: 'sam@example.com',
    });
    expect(founderVerdict(rule, session)).toBe('founder');
  });

  it('asks for emails only when the email list could decide', () => {
    const idsOnly = readFounderRule({ FOUNDER_USER_IDS: 'user_b' });
    expect(founderVerdict(idsOnly, session)).toBe('not_founder');

    const withEmails = readFounderRule({
      FOUNDER_EMAIL_ALLOWLIST: 'Sam@Example.com,ant@example.com',
    });
    expect(founderVerdict(withEmails, session)).toBe('need_emails');
    expect(
      founderVerdict(withEmails, session, ['other@x.com', 'SAM@example.com'])
    ).toBe('founder');
    expect(founderVerdict(withEmails, session, ['ben@example.com'])).toBe(
      'not_founder'
    );
    expect(founderVerdict(withEmails, session, [])).toBe('not_founder');
  });

  it('ignores organisation membership once a list is set', () => {
    const rule = readFounderRule({ FOUNDER_USER_IDS: 'user_b' });
    expect(founderVerdict(rule, { ...session, orgId: 'org_1' })).toBe(
      'not_founder'
    );
  });
});
