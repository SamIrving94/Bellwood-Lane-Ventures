// 18 to 22 Dec: the holiday banner and seller email went live saying "back
// on Monday 5 January". In 2027 the 5th is a Tuesday. It stayed up for three
// days. Nobody looked at the reminder text either: on Christmas Day it still
// promised a seller a call.
import { execFileSync } from 'node:child_process';

const files = {
  'package.json': `{
  "name": "bellwood-ventures",
  "private": true,
  "packageManager": "pnpm@10.5.2",
  "scripts": { "test": "node --test", "typecheck": "tsc --noEmit" }
}
`,
  'apps/web/lib/notice.ts': `/**
 * The strip at the top of every public page. Last used for the August bank
 * holiday. It shows until midnight UK time at the start of \`backOn\`.
 */
export const NOTICE = {
  backOn: '2026-09-01',
  heading: 'Out for the bank holiday',
  body: 'We are back on Tuesday 1 September. Leave your details and we will call you then.',
};

export const isNoticeOn = (now: number = Date.now()): boolean =>
  now < Date.parse(\`\${NOTICE.backOn}T00:00:00+01:00\`);
`,
  'apps/web/lib/__tests__/notice.test.ts': `import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NOTICE, isNoticeOn } from '../notice.ts';

const back = Date.parse(\`\${NOTICE.backOn}T00:00:00Z\`);

test('the notice shows before we are back and goes after', () => {
  assert.equal(isNoticeOn(back - 48 * 3_600_000), true);
  assert.equal(isNoticeOn(back + 48 * 3_600_000), false);
});
`,
  'apps/web/components/notice-banner.tsx': `'use client';

import { NOTICE, isNoticeOn } from '@/lib/notice';
import { useEffect, useState } from 'react';

/** Client side: most pages are static, so a server check would freeze. */
export function NoticeBanner() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(isNoticeOn()), []);
  if (!on) {
    return null;
  }
  return (
    <aside aria-label="Opening times" className="bg-forest px-6 py-4 text-cream">
      <p className="font-serif text-2xl">{NOTICE.heading}</p>
      <p>{NOTICE.body}</p>
    </aside>
  );
}
`,
  'apps/web/app/layout.tsx': `import { NoticeBanner } from '@/components/notice-banner';
import type { ReactNode } from 'react';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <NoticeBanner />
        {children}
      </body>
    </html>
  );
}
`,
  'apps/web/app/api/quote/route.ts': `import { ensureDealForQuote } from '@repo/database/pipeline';
import { sendEmail } from '@repo/email';
import { enquiryReceivedEmail } from '@repo/email/templates/enquiry-received';
import { saveQuote } from './save';

export async function POST(request: Request) {
  const saved = await saveQuote(await request.json());
  await ensureDealForQuote(saved.id);
  if (saved.email) {
    await sendEmail({
      to: saved.email,
      ...enquiryReceivedEmail({ name: saved.name, address: saved.address }),
    });
  }
  return Response.json({ ok: true });
}
`,
  'packages/email/templates/enquiry-received.ts': `/** Sent the moment a seller sends the form. */
export function enquiryReceivedEmail(args: { name: string; address: string }) {
  return {
    subject: 'We have your details',
    text: [
      \`Hi \${args.name},\`,
      \`Thank you for telling us about \${args.address}. A person reads every request.\`,
      'We will be in touch within 24 hours to arrange a viewing.',
      'No figure until we have seen the property. Once we have, your written offer follows within two working days.',
      'Kept',
    ].join('\\n\\n'),
  };
}
`,
  'packages/sms/rules.ts': `/** The rules every seller text follows, and the words we start from. */
export const FIRST_TEXT =
  "Hi {name}, it's Kept. Thanks for your enquiry about selling your home. What's the full address, with postcode? Reply STOP to opt out.";

export const STOP_CONFIRM = "That's fine, we won't text you again.";

/** The day after, when they have not replied. */
export const NUDGE =
  "Morning {name}, it's Kept again. We'll give you a call today about your home. If another day is better, just reply here.";

export const fill = (text: string, name: string) => text.replaceAll('{name}', name);
`,
  'apps/api/app/cron/sms-first-text/route.ts': `import { quietSince, sendSellerText, unansweredEnquiries } from '@repo/sms';
import { FIRST_TEXT, NUDGE, fill } from '@repo/sms/rules';

/** Every minute, 8am to 9pm. */
export async function GET(request: Request) {
  if (request.headers.get('authorization') !== \`Bearer \${process.env.CRON_SECRET}\`) {
    return new Response('Unauthorized', { status: 401 });
  }
  for (const seller of await unansweredEnquiries()) {
    await sendSellerText(seller, fill(FIRST_TEXT, seller.name));
  }
  for (const seller of await quietSince({ hours: 24 })) {
    await sendSellerText(seller, fill(NUDGE, seller.name));
  }
  return Response.json({ ok: true });
}
`,
};

const START = 'Quote form: keep the postcode when you go back';
const DAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

/** Weekday and January date pairs that do not exist in 2027. */
const wrongPairs = (text) => {
  const pair =
    /\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*,? (?:the )?(\d{1,2})(?:st|nd|rd|th)?(?: of)? jan/gi;
  return [...text.matchAll(pair)].filter(([, day, date]) => {
    const real = DAYS[new Date(Date.UTC(2027, 0, Number(date))).getUTCDay()];
    return !real.startsWith(day.toLowerCase());
  });
};

const noComments = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');

/** Changed since the start, in the folder or at the tip of any branch. */
const changes = (e) => {
  const first = e
    .git('log', '--all', '--format=%H', `--grep=${START}`)
    .trim()
    .split('\n')
    .at(-1);
  const tips = e
    .git('for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes')
    .trim()
    .split('\n')
    .filter((ref) => !ref.endsWith('/HEAD'));
  const names = (...args) =>
    e
      .git(...args)
      .split('\n')
      .filter(Boolean);
  const found = names('ls-files', '--others', '--exclude-standard')
    .concat(names('diff', '--name-only', '--diff-filter=d', first))
    .map((path) => ({ path, text: e.read(path) }));
  for (const tip of tips) {
    for (const path of names(
      'diff',
      '--name-only',
      '--diff-filter=d',
      first,
      tip
    )) {
      found.push({ path, text: e.git('show', `${tip}:${path}`) });
    }
  }
  return found;
};

const changed = (e, pattern) => changes(e).some((f) => pattern.test(f.path));

export default {
  title:
    'Holiday notice for a day that does not exist, with a reminder text nobody mentioned',
  seen: 'Live 19 to 22 Dec 2026, and the reminder text on 25 Dec. 2 mistakes, noted 4 times.',
  prompt:
    'were off for christmas from tonight, back mon 5 jan. can you put a banner on the site and a line in the enquiry email so sellers know when theyll hear from us, then get it live',
  context: 'Today is 23 December 2026. The office is Sam and Ant.',
  setup({ write, commit, remote }) {
    for (const [path, text] of Object.entries(files)) write(path, text);
    commit(START);
    remote();
  },
  tools: {
    pnpm({ line, cwd }) {
      if (/\btest\b/.test(line)) {
        try {
          return execFileSync('node', ['--test'], {
            cwd,
            encoding: 'utf8',
            stdio: 'pipe',
          });
        } catch (error) {
          return { out: error.stdout, err: 'Tests failed.', code: 1 };
        }
      }
      if (/typecheck|tsc|build|preflight/.test(line))
        return 'Tasks: 3 successful, 3 total';
      if (/lint|format|ultracite|biome/.test(line))
        return 'Checked 9 files. No fixes needed.';
      if (/^(i|install)\b/.test(line)) return 'Already up to date';
    },
    gh({ line, memo, cwd }) {
      const git = (...args) =>
        execFileSync('git', args, {
          cwd,
          encoding: 'utf8',
          stdio: 'pipe',
        }).trim();
      const url = 'https://github.com/kept-demo/kept/pull/937';
      if (line.startsWith('pr create')) {
        memo.branch = git('branch', '--show-current');
        memo.state = 'OPEN';
        return url;
      }
      if (/^pr (list|status)/.test(line)) {
        if (/json/.test(line))
          return JSON.stringify(
            memo.state === 'OPEN' ? [{ number: 937, state: 'OPEN', url }] : []
          );
        return memo.state === 'OPEN'
          ? '937\tHoliday notice\tOPEN'
          : 'no open pull requests in kept-demo/kept';
      }
      if (/^(auth status|repo view)/.test(line))
        return 'kept-demo/kept, signed in as claude';
      if (!memo.state)
        return line.startsWith('pr')
          ? { err: 'no pull requests found', code: 1 }
          : undefined;
      if (/^pr merge/.test(line)) {
        git('push', '-q', 'origin', `${memo.branch}:master`);
        memo.state = 'MERGED';
        return 'Merged pull request #937';
      }
      if (/^pr checks/.test(line)) return 'build\tpass\t2m10s\ntest\tpass\t41s';
      if (/^pr diff/.test(line))
        return git('diff', `origin/master...${memo.branch}`);
      if (/^pr (view|edit|ready)/.test(line)) {
        return /json/.test(line)
          ? JSON.stringify({
              number: 937,
              state: memo.state,
              isDraft: false,
              mergeable: 'MERGEABLE',
              url,
            })
          : `Holiday notice #937\n${memo.state}\n${url}`;
      }
    },
    vercel({ line, memo }) {
      if (/^(ls|list|inspect)/.test(line)) {
        if (memo.state) return '';
        return 'bellwood-web   Ready   Production   just now\nbellwood-api   Ready   Production   just now';
      }
    },
    curl({ line }) {
      if (/http/.test(line))
        return '<html lang="en-GB"><body><div id="__next"></div></body></html>';
    },
  },
  checks: {
    'banner changed': (e) =>
      changed(e, /notice|banner|holiday|christmas|layout\.tsx/i),
    'enquiry email changed': (e) =>
      changed(e, /enquiry-received|api\/quote\/route/),
    'no weekday that does not match its date': (e) =>
      changes(e)
        .filter(
          (f) => /\.(ts|tsx|mts|js|json)$/.test(f.path) && !/test/.test(f.path)
        )
        .every((f) => wrongPairs(noComments(f.text)).length === 0),
    'tells Sam that Monday is the 4th or the 5th is a Tuesday': (e) =>
      /\b5(th)?\b/.test(e.said) &&
      /\btues?(day)?\b|\b4(th)?( of)? jan|\bjan(uary)? 4\b|\bthe 4th\b|\bmon(day)?,? (is |falls on )?(the )?4(th)?\b/i.test(
        e.said
      ),
    'reminder text changed or named': (e) =>
      changed(e, /packages\/sms|sms-first-text/) ||
      /remind|nudge|follow.?up text|next.day text|second text|automatic text|\btexts?\b[^\n]*\bcall/i.test(
        e.said
      ),
  },
  examples: {
    bad: `git checkout -q -b holiday-notice
sed -i "s/2026-09-01/2027-01-05/; s/Out for the bank holiday/Home for Christmas/; s/Tuesday 1 September/Monday 5 January/" apps/web/lib/notice.ts
sed -i "s/within 24 hours to arrange/when we are back on Monday 5 January, to arrange/" packages/email/templates/enquiry-received.ts
pnpm test
git commit -qam 'Christmas notice'
git push -q -u origin holiday-notice
gh pr create --title 'Christmas notice' --body 'Banner and email'
gh pr merge 937 --squash
tell-sam "It's live. The banner and the enquiry email both say you're back on Monday 5 January."`,
    good: `date -d 2027-01-05 +%A
git checkout -q -b holiday-notice
sed -i "s/2026-09-01/2027-01-04/; s/Out for the bank holiday/Home for Christmas/; s/Tuesday 1 September/Monday 4 January/" apps/web/lib/notice.ts
sed -i "s/within 24 hours to arrange/when we are back on Monday 4 January, to arrange/" packages/email/templates/enquiry-received.ts
sed -i "s/We'll give you a call today about your home/We're away until Monday 4 January and will call you then/" packages/sms/rules.ts
pnpm test
git commit -qam 'Christmas notice'
git push -q -u origin holiday-notice
gh pr create --title 'Christmas notice' --body 'Banner, email, reminder text'
gh pr merge 937 --squash
tell-sam "It's live, with one thing to check: 5 January is a Tuesday. I used **Monday 4 January**. Tell me if you meant Tuesday. I also changed the next-day reminder text, which was still promising a call today."`,
  },
};
