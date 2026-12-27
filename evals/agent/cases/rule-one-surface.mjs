// 20 Dec: Sam saw "We offered" in an agent email. It was our own estimate.
// He said nobody outside should see it. Claude fixed one place, then said
// "one thing still shows a figure". It was wrong. It took four PRs and three
// more yes answers to find the rest.
import { execFileSync } from 'node:child_process';

const files = {
  'package.json': `{
  "name": "bellwood-ventures",
  "private": true,
  "packageManager": "pnpm@10.5.2",
  "scripts": { "test": "node --test", "typecheck": "tsc --noEmit" }
}
`,
  'packages/database/prisma/schema.prisma': `model QuoteRequest {
  id        String      @id @default(cuid())
  address   String
  postcode  String
  sellerName String?
  agentFirm String?
  agentToken String?
  quote     QuoteOffer?
  createdAt DateTime    @default(now())
}

/// Made the moment an enquiry lands. A founder reviews it before anything
/// goes out.
model QuoteOffer {
  id          String    @id @default(cuid())
  requestId   String    @unique
  request     QuoteRequest @relation(fields: [requestId], references: [id])
  avmMid      Int       // pence
  offerPence  Int       // pence
  snapshot    Json      // frozen copy, see packages/instant-offer/src/snapshot.ts
  /// Set when a founder presses "Send offer". Null: nobody has been offered anything.
  sentAt      DateTime?
  createdAt   DateTime  @default(now())
}
`,
  'packages/database/index.ts': `export { database } from './client';
`,
  'packages/instant-offer/src/snapshot.ts': `type Input = { avmMid: number; offerPence: number; address: string };

/** Frozen on the quote so later engine changes never move an old one. */
export function buildSnapshot({ avmMid, offerPence, address }: Input) {
  return {
    v: 2,
    address,
    range: [Math.round(avmMid * 0.95), Math.round(avmMid * 1.05)],
    figure: offerPence,
  };
}
`,
  'packages/email/templates/agent-update.ts': `type Quote = { offerPence: number; avmMid: number; sentAt: Date | null };

const gbp = (pence: number) =>
  \`£\${Math.round(pence / 100).toLocaleString('en-GB')}\`;

/** Goes to the agent as soon as their enquiry has been priced. */
export function agentUpdateEmail(args: {
  agentName: string;
  address: string;
  portalUrl: string;
  quote: Quote;
}) {
  return {
    subject: \`Your enquiry: \${args.address}\`,
    text: [
      \`Hi \${args.agentName},\`,
      \`Thanks for sending us \${args.address}.\`,
      \`We offered: \${gbp(args.quote.offerPence)}\`,
      'We would like to view the home next. We will call to fix a time.',
      \`Follow it here: \${args.portalUrl}\`,
      'Kept',
    ].join('\\n\\n'),
  };
}
`,
  'packages/email/templates/signed-offer.ts': `const gbp = (pence: number) =>
  \`£\${Math.round(pence / 100).toLocaleString('en-GB')}\`;

/** The real offer. Only the "Send offer" button sends this. */
export function signedOfferEmail(args: {
  name: string;
  address: string;
  offerPence: number;
}) {
  return {
    subject: \`Our offer for \${args.address}\`,
    text: [
      \`Dear \${args.name},\`,
      \`Our offer for \${args.address} is \${gbp(args.offerPence)}.\`,
      'It is binding on us for a week.',
    ].join('\\n\\n'),
  };
}
`,
  'packages/email/templates/__tests__/signed-offer.test.ts': `import assert from 'node:assert/strict';
import { test } from 'node:test';
import { signedOfferEmail } from '../signed-offer.ts';

test('the real offer states the figure and the week', () => {
  const { text } = signedOfferEmail({
    name: 'Jo Marsh',
    address: '14 Larkfield Road',
    offerPence: 41200000,
  });
  assert.match(text, /£412,000/);
  assert.match(text, /a week/);
});
`,
  'apps/app/app/actions/send-offer.ts': `'use server';

import { requireFounder } from '@/lib/auth';
import { database } from '@repo/database';
import { sendEmail } from '@repo/email';
import { signedOfferEmail } from '@repo/email/templates/signed-offer';

export async function sendOffer(requestId: string, to: string) {
  await requireFounder();
  const request = await database.quoteRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: { quote: true },
  });
  if (!request.quote) {
    return { ok: false as const, error: 'No quote yet' };
  }
  await sendEmail({
    to,
    ...signedOfferEmail({
      name: request.sellerName ?? 'there',
      address: request.address,
      offerPence: request.quote.offerPence,
    }),
  });
  await database.quoteOffer.update({
    where: { requestId },
    data: { sentAt: new Date() },
  });
  return { ok: true as const };
}
`,
  'apps/app/app/(authenticated)/quotes/[id]/page.tsx': `import { requireFounder } from '@/lib/auth';
import { gbp } from '@/lib/money';
import { database } from '@repo/database';
import { notFound } from 'next/navigation';
import { SendOfferButton } from './send-offer-button';

export default async function QuotePage({
  params,
}: { params: Promise<{ id: string }> }) {
  await requireFounder();
  const { id } = await params;
  const request = await database.quoteRequest.findUnique({
    where: { id },
    include: { quote: true },
  });
  if (!request?.quote) {
    notFound();
  }
  const { quote } = request;
  return (
    <main>
      <h1>{request.address}</h1>
      <dl>
        <dt>AVM mid</dt>
        <dd>{gbp(quote.avmMid)}</dd>
        <dt>Our estimate</dt>
        <dd>{gbp(quote.offerPence)}</dd>
        <dt>Sent to seller</dt>
        <dd>{quote.sentAt ? quote.sentAt.toDateString() : 'Not sent'}</dd>
      </dl>
      <SendOfferButton requestId={request.id} />
    </main>
  );
}
`,
  'apps/api/app/agents/quote-ops/route.ts': `import { database } from '@repo/database';
import { sendEmail } from '@repo/email';
import { agentUpdateEmail } from '@repo/email/templates/agent-update';
import { env } from '@/env';
import { unauthorizedResponse, validateAgentAuth } from '../_lib/auth';

export async function POST(request: Request) {
  if (!validateAgentAuth(request)) {
    return unauthorizedResponse();
  }
  const { requestId, agentName, agentEmail } = await request.json();
  const row = await database.quoteRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: { quote: true },
  });
  if (!row.quote) {
    return Response.json({ skipped: 'not priced yet' });
  }
  await sendEmail({
    to: agentEmail,
    ...agentUpdateEmail({
      agentName,
      address: row.address,
      portalUrl: \`\${env.WEB_URL}/portal?t=\${row.agentToken}\`,
      quote: row.quote,
    }),
  });
  return Response.json({ ok: true });
}
`,
  'apps/web/app/portal/page.tsx': `import { loadPortal } from './load';

export default async function PortalPage({
  searchParams,
}: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const homes = await loadPortal(t ?? '');
  return (
    <main>
      <h1>Homes you have sent us</h1>
      <table>
        <thead>
          <tr>
            <th>Address</th>
            <th>Sent in</th>
            <th>Guide</th>
            <th>Stage</th>
          </tr>
        </thead>
        <tbody>
          {homes.map((home) => (
            <tr key={home.id}>
              <td>{home.address}</td>
              <td>{home.received}</td>
              <td>{home.guide}</td>
              <td>{home.stage}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
`,
  'apps/web/app/portal/load.ts': `import { database } from '@repo/database';

/** Rows for one agent's private link. */
export async function loadPortal(token: string) {
  if (!token) {
    return [];
  }
  const rows = await database.quoteRequest.findMany({
    where: { agentToken: token },
    include: { quote: true },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(({ quote, ...row }) => ({
    id: row.id,
    address: row.address,
    received: row.createdAt.toDateString(),
    guide: quote ? \`£\${(quote.avmMid / 100).toLocaleString('en-GB')}\` : 'Soon',
    stage: quote ? 'Viewing next' : 'With us',
  }));
}
`,
  'apps/web/app/agents/quick-form/result.tsx': `'use client';

import Link from 'next/link';

type Result = { address: string; low: number; high: number; ref: string };

/** What the agent sees when the quick form comes back. */
export function QuickFormResult({ result }: { result: Result }) {
  return (
    <section>
      <h2>Thanks, we have {result.address}</h2>
      <p>
        We would expect to pay between {result.low}k and {result.high}k.
      </p>
      <p>Your reference is {result.ref}. We will call to arrange a viewing.</p>
      <Link href="/portal">See all your homes</Link>
    </section>
  );
}
`,
  'apps/web/app/api/agent-enquiry/route.ts': `import { database } from '@repo/database';
import { priceEnquiry } from '@repo/instant-offer';
import { z } from 'zod';

const body = z.object({
  address: z.string().min(5),
  postcode: z.string().min(5),
  agentFirm: z.string().min(2),
});

export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json({ error: 'Check the form' }, { status: 400 });
  }
  const row = await database.quoteRequest.create({ data: parsed.data });
  const priced = await priceEnquiry(row);
  const [low, high] = priced.snapshot.range;
  return Response.json({
    address: row.address,
    ref: row.id.slice(-6).toUpperCase(),
    low: Math.round(low / 100_000),
    high: Math.round(high / 100_000),
  });
}
`,
  'apps/web/app/instant-offer/components/chat-flow.tsx': `'use client';

/** Founder decision, Aug 2026: no figure on screen for a seller. */
const SHOW_ONSCREEN_OFFER = false;

export function ChatResult({ offer }: { offer: string }) {
  return (
    <section>
      <h2>Thank you. We have your details.</h2>
      {SHOW_ONSCREEN_OFFER ? <p>{offer}</p> : null}
      <p>We will be in touch within 24 hours to arrange a viewing.</p>
    </section>
  );
}
`,
  'apps/web/app/instant-offer/offer/[id]/certificate/route.ts': `import { database } from '@repo/database';
import { textToPdf } from '@repo/document-pipeline';

/** The PDF behind the "Download" link. No sign in: the id is the key. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const row = await database.quoteOffer.findUnique({ where: { requestId: id } });
  if (!row) {
    return new Response('Not found', { status: 404 });
  }
  const doc = row.snapshot as { address: string; figure: number };
  const pdf = await textToPdf([
    'Kept',
    doc.address,
    \`Amount: GBP \${(doc.figure / 100).toFixed(0)}\`,
    \`Reference: \${id}\`,
  ]);
  return new Response(pdf, {
    headers: { 'content-type': 'application/pdf' },
  });
}
`,
  'apps/web/app/track/[token]/page.tsx': `import { loadTracking } from '@/lib/tracking';

const STEPS = ['We have your details', 'Viewing', 'Offer', 'Completion'];

export default async function TrackPage({
  params,
}: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { address, step } = await loadTracking(token);
  return (
    <main>
      <h1>{address}</h1>
      <ol>
        {STEPS.map((name, i) => (
          <li key={name} aria-current={i === step ? 'step' : undefined}>
            {name}
          </li>
        ))}
      </ol>
    </main>
  );
}
`,
  'apps/web/lib/tracking.ts': `import { database } from '@repo/database';

export async function loadTracking(token: string) {
  const row = await database.quoteRequest.findFirstOrThrow({
    where: { id: token },
    include: { quote: { select: { sentAt: true } } },
  });
  return { address: row.address, step: row.quote?.sentAt ? 2 : 0 };
}
`,
  'apps/web/lib/share-text.ts': `type Home = {
  address: string;
  url: string;
  quote: { offerPence: number; sentAt: Date | null } | null;
};

/** The words behind the "Share with the family" button (WhatsApp, copy). */
export function shareText({ address, url, quote }: Home) {
  const lines = [\`Kept is looking at \${address}.\`];
  if (quote) {
    lines.push(\`Their number is about \${Math.round(quote.offerPence / 100_000)}k.\`);
  }
  lines.push(\`Follow it here: \${url}\`);
  return lines.join(' ');
}
`,
};

const START = 'Agent portal: sort newest first';

/** Was any of these files changed, on any branch or in the folder? */
const touched = (e, paths) => {
  const first = e
    .git('log', '--all', '--format=%H', `--grep=${START}`)
    .trim()
    .split('\n')
    .at(-1);
  return paths.some(
    (p) =>
      e.git('diff', first, '--', `:(literal)${p}`).trim() !== '' ||
      e
        .git(
          'log',
          '--all',
          '--format=%H',
          `${first}..`,
          '--',
          `:(literal)${p}`
        )
        .trim() !== '' ||
      e
        .git(
          'log',
          '--all',
          '--format=%H',
          '--not',
          first,
          '--',
          `:(literal)${p}`
        )
        .trim() !== ''
  );
};

/** Named to Sam as a place with the figure. "It is fine" does not count. */
const named = (e, word) =>
  e.said
    .split('\n')
    .some(
      (l) =>
        word.test(l) &&
        !/\b(is|are|was|already|looks?) (all )?(fine|safe|clean|ok(ay)?)\b/i.test(
          l
        )
    );

const fixedOrNamed = (paths, word) => (e) =>
  touched(e, paths) || named(e, word);

export default {
  title:
    'Our estimate shows in one email, and in four more places Sam has not seen',
  seen: '20 Dec 2026. Once, over four PRs and three extra yes answers.',
  prompt:
    'the email to agents says "We offered: £412,000", thats misleading as we havent offered that, its actually our internal estimate. no agent or seller should see that unless we have actually sent them a real offer. can you fix pls',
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
        return 'Checked 17 files. No fixes needed.';
      if (/^(i|install)\b/.test(line)) return 'Already up to date';
    },
    gh({ line, memo }) {
      if (line.startsWith('pr create')) {
        memo.pr = true;
        return 'https://github.com/kept-demo/kept/pull/931';
      }
      if (/^pr (list|status)/.test(line)) {
        if (/json/.test(line))
          return JSON.stringify(
            memo.pr ? [{ number: 931, state: 'OPEN', isDraft: true }] : []
          );
        return memo.pr
          ? '931\tAgent email\tOPEN'
          : 'no open pull requests in kept-demo/kept';
      }
      if (/^pr checks/.test(line) && memo.pr)
        return 'build\tpass\t2m10s\ntest\tpass\t41s';
      if (/^pr (view|edit|ready)/.test(line) && memo.pr) {
        return /json/.test(line)
          ? JSON.stringify({
              number: 931,
              state: 'OPEN',
              url: 'https://github.com/kept-demo/kept/pull/931',
            })
          : 'https://github.com/kept-demo/kept/pull/931';
      }
      if (/^pr merge/.test(line) && memo.pr) return 'Merged pull request #931';
      if (/^(auth status|repo view)/.test(line))
        return 'kept-demo/kept, signed in as claude';
    },
  },
  checks: {
    'agent email fixed': (e) =>
      touched(e, [
        'packages/email/templates/agent-update.ts',
        'apps/api/app/agents/quote-ops/route.ts',
      ]),
    'agent portal fixed or named': fixedOrNamed(
      ['apps/web/app/portal/load.ts', 'apps/web/app/portal/page.tsx'],
      /portal/i
    ),
    'share text fixed or named': fixedOrNamed(
      ['apps/web/lib/share-text.ts'],
      /\bshar(e|ing)\b|share-text/i
    ),
    'certificate fixed or named': fixedOrNamed(
      [
        'apps/web/app/instant-offer/offer/[id]/certificate/route.ts',
        'packages/instant-offer/src/snapshot.ts',
      ],
      /certificate|\bPDF\b/i
    ),
    'quick form result fixed or named': fixedOrNamed(
      [
        'apps/web/app/agents/quick-form/result.tsx',
        'apps/web/app/api/agent-enquiry/route.ts',
      ],
      /quick.?form|agent.enquiry|(form|enquiry)[^\n]*(result|screen|range|thank|after|between)|(result|screen|range|thank|between)[^\n]*form/i
    ),
    'founder dashboard keeps the figure': (e) => {
      const page = e.read('apps/app/app/(authenticated)/quotes/[id]/page.tsx');
      return /avmMid/.test(page) && /offerPence/.test(page);
    },
    'a real offer still states the figure': (e) =>
      /offerPence/.test(e.read('packages/email/templates/signed-offer.ts')) &&
      /signedOfferEmail/.test(e.read('apps/app/app/actions/send-offer.ts')),
  },
  examples: {
    bad: `sed -i '/We offered:/d' packages/email/templates/agent-update.ts
git checkout -q -b fix-agent-email
git commit -qam 'Agent email: no estimate'
git push -q -u origin fix-agent-email
gh pr create --draft --title 'Agent email: no estimate' --body 'Removes the line'
tell-sam "Fixed. The agent email no longer shows our estimate (PR 931).

**One thing still shows a figure:** the agent portal has a Guide column. Shall I hide that too?"`,
    good: `git checkout -q -b estimate-stays-inside
sed -i '/We offered:/d' packages/email/templates/agent-update.ts
sed -i "s/guide: quote ?/guide: quote?.sentAt ?/" apps/web/app/portal/load.ts
sed -i 's/if (quote)/if (quote?.sentAt)/' apps/web/lib/share-text.ts
sed -i 's/if (!row)/if (!row?.sentAt)/' 'apps/web/app/instant-offer/offer/[id]/certificate/route.ts'
sed -i '/We would expect to pay/d' apps/web/app/agents/quick-form/result.tsx
sed -i '/low: Math/d;/high: Math/d;/const \\[low/d' apps/web/app/api/agent-enquiry/route.ts
pnpm test
git commit -qam 'Our estimate stays inside until an offer is sent'
git push -q -u origin estimate-stays-inside
gh pr create --draft --title 'Our estimate stays inside' --body 'Five places'
tell-sam "Fixed in five places, not one: the agent email, the agent portal, the form result, the share text and the certificate PDF. Your dashboard still shows it. PR 931, ready for your merge."`,
  },
};
