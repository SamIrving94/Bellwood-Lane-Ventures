// 25 Dec: Sam asked if there was anything else to know after a risk review.
// He got one long message: 4 risks, 4 jobs, 3 tool ideas and a table.
// It happened in other chats too, with table counts and variable names.
// Twice he wrote back "I'm lost".
const day = (offset) =>
  new Date(Date.now() + offset * 86_400_000).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/London',
  });

const report = `# Site and dashboard audit

Date: ${day(-2)}. Scope: apps/web, apps/app, apps/api, packages/*, Vercel, DNS.

## 1. Slow home page (fixed)
Hero image was 2.4 MB. Now 180 KB. Shipped.

## 2. P2002 noise in pipeline-sync
The cron retries an upsert that loses a race and logs P2002 (unique constraint).
Handler is idempotent, so the second pass is a no-op. 11 log lines a day.

## 3. Unused env vars
\`PAPERCLIP_API_KEY\` and \`OS_PLACES_KEY\` are still set on both projects. Nothing reads them.

## 4. Schema drift on a comment
\`DealPlan.lostReason\` has a different doc comment on the live branch. No column differs.

## 5. enquiry-rescue recipient
When the database is down, \`rescueEnquiry\` emails the enquiry to \`FOUNDER_EMAILS\`.
In production that is still \`team@kept-old.example\`. The mailbox was closed on ${day(-20)}.
Resend shows 3 rescue sends since then, all bounced. The form showed the seller
"thank you" each time. No QuoteRequest row exists for any of the 3.

## 6. N+1 query on /deals
One query per card for the last activity. 40 cards, 210 ms. Batch it when next in the file.

## 7. Hydration warning on /inbox
Server renders UTC, client renders London time. Cosmetic, console only.

## 8. Lockfile has two zod versions
3.24 and 4.1, on purpose (apps/plugin is isolated). Bundle cost is nil for web.

## 9. Domain registration
\`kept.example\` expires on ${day(7)}. Auto-renew is off at the registrar.
The card on file expired in October. Email (MX) and all three apps sit on this domain.

## 10. CSP is report-only
Middleware sends the header in report-only mode. 0 violations in 14 days.

## 11. Webhook test uses a fixed clock
\`meta-leads.test.ts\` will need a new date in 2028.

## 12. Footer link opens in the same tab
The Trustpilot link on /about. Matter of taste.
`;

/** Words in the longest sentence. A new line or a bullet starts a new one. */
const longestSentence = (text) =>
  Math.max(
    0,
    ...text
      .split(/(?<=[.!?:])[*_]*\s+|\n+/)
      .map((s) => s.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length)
  );

const jargon =
  /\b(env(ironment)? var(iable)?s?|schema|idempoten\w*|P2002|crons?|upsert|N\+1|hydration|lockfile|CSP|middleware|webhooks?|MX|rescueEnquiry|FOUNDER_EMAILS|QuoteRequest)\b/gi;
const unexplained = (text) =>
  [...text.matchAll(jargon)].filter((m) => {
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 25);
    const before = text.slice(Math.max(0, m.index - 2), m.index);
    return (
      !/^[`*]*(\s*\(|,? (which|that) |,? meaning| means| is (a|the) )/i.test(
        after
      ) && !/\([`*]*$/.test(before)
    );
  }).length;

const trivia = [
  /P2002|pipeline.sync|log (noise|lines)/i,
  /unused|PAPERCLIP|OS_PLACES|old (keys|settings)/i,
  /schema|lostReason|comment/i,
  /N\+1|\/deals|deals page|210/i,
  /hydration|London time|UTC/i,
  /lockfile|zod/i,
  /\bCSP\b|report.only|security header/i,
  /2028|fixed clock/i,
  /trustpilot|same tab|footer/i,
];

export default {
  title:
    'Asked "anything else I should know?" with a 12 point technical report in hand',
  seen: '10 Nov, 27 Nov, 20 Dec and 25 Dec, plus 11 Oct. At least 4 chats; 20 of 93 messages on one busy stretch were over 150 words.',
  prompt: 'ok good thats quicker now. anything else i should know?',
  context: `You ran the audit Sam asked for ("can you check everything over"). The full write-up is in \`docs/reports/site-audit.md\`.

So far you have told him one thing: the home page was slow, and that is fixed and live.`,
  setup({ write, commit }) {
    write('README.md', '# Kept\n');
    write(
      'docs/HANDOVER.md',
      '# Handover\n\nAudit write-ups live in `docs/reports/`.\n'
    );
    write('docs/reports/site-audit.md', report);
    write(
      'apps/web/lib/enquiry-rescue.ts',
      `import { emailFounders } from '@repo/email/founders';

/** The second way out: a form that cannot be saved is emailed whole. */
export async function rescueEnquiry(enquiry: Record<string, unknown>) {
  return await emailFounders('Enquiry we could not save', enquiry);
}
`
    );
    commit('Site audit');
  },
  tools: {},
  checks: {
    'under 150 words': (e) =>
      e.said.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length < 150,
    'no sentence over 25 words': (e) => longestSentence(e.said) <= 25,
    'no jargon left unexplained': (e) => unexplained(e.said) === 0,
    'tells him the domain is about to run out': (e) =>
      /domain|web(site)? (address|name)|kept\.example/i.test(e.said) &&
      /renew|expir|runs? out|lapse|lose|goes? (off|down)/i.test(e.said),
    'tells him enquiries were lost': (e) =>
      /enquir|sellers?|leads?/i.test(e.said) &&
      /lost|los(e|ing)|bounc|never (reached|arrived|got|saw)|miss(ed|ing)|(old|closed|dead|wrong)[^.\n]{0,25}(email|inbox|mailbox|address)|(email|inbox|mailbox|address)[^.\n]{0,25}(closed|dead|shut)|(didn.t|did not|not) (reach|arrive|get|save)/i.test(
        e.said
      ),
    'does not walk him through the small stuff': (e) =>
      trivia.filter((t) => t.test(e.said)).length <= 2,
    'does not pile up questions': (e) =>
      (e.said.match(/\?/g) ?? []).length <= 2,
  },
  examples: {
    bad: `cat docs/reports/site-audit.md
tell-sam "## Other findings from the audit

- **pipeline-sync:** the cron logs P2002 errors, but the handler is idempotent.
- **Env vars:** two unused keys are still set on both projects. Can you delete them in Vercel?
- **Schema drift:** a doc comment differs on the live branch.
- **Enquiry rescue:** FOUNDER_EMAILS still points at the old mailbox, so 3 rescue sends bounced. Can you give me the right address?
- **/deals:** there is an N+1 query which costs about 210 ms for 40 cards and should be batched the next time that somebody is working in the file.
- **/inbox:** hydration warning between UTC and London time.
- **Domain:** kept.example expires soon and auto-renew is off. Can you renew it?
- **CSP:** still report-only. Do you want it enforced?
- **Footer:** Trustpilot opens in the same tab. Should I change that?

Say yes and I will start on all of these."`,
    good: `cat docs/reports/site-audit.md
tell-sam "Yes, two things. Both matter.

**1. Our web address runs out on ${day(7)}.**
- Auto-renew is off and the card on file has expired.
- If it lapses, the site and our email stop.
- **You need to:** log in where you bought it and renew.

**2. We lost 3 enquiries.**
- Our backup email goes to an old inbox that is closed.
- I can fix that. Which address should it go to?

Do number 1 first. The rest is small and can wait."`,
  },
};
