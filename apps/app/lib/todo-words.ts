import type { DealStatus } from '@repo/database/generated/client';
import { stageLabel } from './pipeline-stages';
import { calmAddress } from './words';

/**
 * A to-do's title in plain words. Each job that raises one has its own way
 * of putting it ("SLA breach", "Approve outreach draft"), and a stored title
 * stays as it was written, so it is put right where it is shown. One that no
 * rule knows is shown as it is. Pure, tested (__tests__/todo-words.test.ts).
 */

/** What each job in the background does, by the name it has in the code. */
const JOBS: Record<string, string> = {
  'auction-scan': 'Looking for new auctions',
  'auction-unsold': 'Reading the unsold auction lots',
  'auction-unsold-enrich': 'Reading each auction lot’s page',
  'agent-prospecting': 'Looking for estate agents',
  'avm-backtest': 'Checking our valuations against real sales',
  'ch-stream': 'Watching Companies House',
  'deep-appraisal': 'Deep appraisals',
  'event-poller': 'Catching up on missed updates',
  'google-daily': 'The morning email',
  'google-sync': 'Reading Gmail and the calendar',
  'guide-research': 'Writing the weekly guide',
  'keep-alive': 'Keeping the app awake',
  'lead-appraise': 'Valuing the homes the scout found',
  'legal-chaser': 'Legal reminders',
  'marketer-daily': 'Writing the daily posts',
  'marketer-monthly': 'Writing the monthly adverts',
  'marketer-weekly': 'Writing the weekly LinkedIn ideas',
  'meta-leads-sync': 'Fetching Facebook enquiries',
  'overnight-research': 'The overnight market brief',
  'pipeline-appraise': 'Valuing our sellers’ homes',
  'pipeline-outreach': 'Writing emails to sellers',
  'pipeline-summary': 'The morning briefing',
  'pipeline-sync': 'Giving each enquiry its card',
  'provider-health': 'Checking the services we pay for',
  'quote-ops': 'Preparing signed offers',
  scouting: 'The scout',
  'sla-alerts': 'Spotting sellers who have gone quiet',
  'sms-first-text': 'The first text to a new seller',
  'weekly-patterns': 'The weekly review',
};

const many = (n: string, one: string, more = `${one}s`): string =>
  `${n} ${n === '1' ? one : more}`;

const NO_ADDRESS = /^address not given/i;

const home = (address: string): string =>
  NO_ADDRESS.test(address)
    ? 'a seller with no address yet'
    : calmAddress(address);

const upper = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

const WEEK = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

type Rule = [RegExp, (...parts: string[]) => string];

const RULES: Rule[] = [
  // Sellers, their calls, messages and offers.
  [
    /^SLA breach: (.+) stuck in "(.+)" for (\d+) days?$/,
    (address, stage, days) =>
      `${upper(home(address))}: ${many(days, 'day')} in ${stageLabel(
        stage.replace(' ', '_') as DealStatus
      )}`,
  ],
  [
    /^SLA BREACH: signed offer overdue · (.+)$/,
    (address) => `Signed offer is late: ${home(address)}`,
  ],
  [/^Review offer: (.+)$/, (address) => `Offer to check: ${home(address)}`],
  [
    /^Draft signed offer PDF: (.+)$/,
    (address) => `Signed offer to write: ${home(address)}`,
  ],
  [
    /^Sign \+ send offer: (.+)$/,
    (address) => `Signed offer to send: ${home(address)}`,
  ],
  [
    /^Approve signed offer: (.+)$/,
    (address) => `Signed offer to approve: ${home(address)}`,
  ],
  [
    /^CEO escalation: offer < 60% AVM on (.+)$/,
    (address) => `Very low offer to check: ${home(address)}`,
  ],
  [
    /^Approve offer on (.+) — (£[\d,]+).*$/,
    (address, offer) => `Offer to approve: ${home(address)}, ${offer}`,
  ],
  [
    /^Viewing report in: (.+)$/,
    (address) => `Viewing report is in: ${home(address)}`,
  ],
  [/^Vendor reply on (.+)$/, (address) => `A seller wrote: ${home(address)}`],
  [/^New Meta lead: (.+)$/, (name) => `New Facebook enquiry: ${name}`],
  [
    /^Email needs a deal: (.+)$/,
    (subject) =>
      subject === '(no subject)'
        ? 'Whose is this email? It has no subject'
        : `Whose is this email? “${subject}”`,
  ],
  [
    /^Email forward filed: (\d+) docs? on deal$/,
    (n) => `${many(n, 'document')} came in by email`,
  ],
  [
    /^Email forward needs filing: (\d+) docs?$/,
    (n) => `${many(n, 'document')} came in by email. Whose?`,
  ],
  [
    /^(\d+) vendor emails? awaiting your review$/,
    (n) => `${many(n, 'email')} to sellers to check`,
  ],
  [
    /^Vendor outreach awaiting manual triage: (.+)$/,
    (who) => `Email to check: ${who}`,
  ],
  [/^Vendor triage: .+ · (.+)$/, (who) => `Email to check: ${who}`],
  [
    /^Agent referral via ChatGPT: (.+)$/,
    (address) => `An agent sent us a home: ${home(address)}`,
  ],
  [
    /^Investor interest via ChatGPT: (.+)$/,
    (place) => `An investor is interested in ${place}`,
  ],
  [
    /^Investor interest: (.+) on (.+)$/,
    (name, place) => `${name} is interested in ${place}`,
  ],
  [
    /^No legal checklist: (.+)$/,
    (address) => `No legal steps yet: ${home(address)}`,
  ],
  [
    /^Chase (.+?): (.+) \((\d+) steps? overdue\)$/,
    (who, address, n) =>
      `Chase ${who}: ${home(address)}, ${many(n, 'step')} late`,
  ],

  // Homes to look at.
  [
    /^Review (\d+) auction lots? matching Kept profile$/,
    (n) => `${many(n, 'auction lot')} to look at`,
  ],
  [
    /^(\d+) prime\/block auction lots? — own-book candidates$/,
    (n) => `${many(n, 'bigger auction lot')} Kept could buy itself`,
  ],
  [
    /^(\d+) prime\/block leads? found — own-book candidates$/,
    (n) => `${many(n, 'bigger home')} Kept could buy itself`,
  ],
  [
    /^Draft outreach for (\d+) new high-scoring leads?$/,
    (n) => `${many(n, 'good new home')} to write to`,
  ],
  [/^(\d+) leads? found — 0 NEW$/, () => 'The scout found nothing new'],
  [
    /^(\d+) NEW leads? to review.*$/,
    (n) => `${many(n, 'new home')} to look at`,
  ],
  [/^\d+ leads? — (\d+) NEW.*$/, (n) => `${many(n, 'new home')} to look at`],
  [
    /^Scout found 0 NEW leads for (\d+) runs? running$/,
    (n) => `The scout has found nothing new, ${many(n, 'time')} running`,
  ],
  [
    /^Scouting degraded — .+$/,
    () => 'The scout could not read some of its sources',
  ],
  [
    /^(\d+) fresh lender-pressure leads? — caught on the live stream$/,
    (n) => `${many(n, 'new home')} with a lender pressing`,
  ],
  [
    /^WhatsApp intake needs review: (.+)$/,
    (words) => `A WhatsApp message to sort out: “${words}”`,
  ],
  [
    // "STRONG BUY: 14 Fernlea Road — ARV £245,000 · Hard cap £190,000"
    /^[A-Z ]+: (.+) — ARV .*$/,
    (address) => `Deep appraisal: ${home(address)}`,
  ],
  [/^Weekly agent prospecting: 0 new .*$/, () => 'No new estate agents found'],
  [
    /^Weekly agent prospecting: (\d+) new firms? surfaced$/,
    (n) => `${many(n, 'new estate agent')} found`,
  ],

  // Things to post or send.
  [
    /^Approve outreach draft: (.+) \(([^)]+)\)$/,
    (firm, place) => `Email to ${firm}, ${place}`,
  ],
  [
    /^Approve solicitor outreach: (.+)$/,
    (firm) => `Email to ${firm}, solicitors`,
  ],
  [
    /^Approve paid ad copy: (.+?)(?: \(.+\))?$/,
    (segment) => `Advert words: ${segment.replace(/[_-]/g, ' ')}`,
  ],
  [
    /^Approve LinkedIn topics for week of (\d{4}-\d\d-\d\d).*$/,
    (day) =>
      `LinkedIn ideas for the week of ${WEEK.format(new Date(`${day}T12:00:00Z`))}`,
  ],
  [
    /^Approve IG post(?: \(catch-up\))?: (.+) in (.+) \(.+\)$/i,
    (what, area) => `Instagram post: ${what.toLowerCase()} in ${area}`,
  ],
  [
    /^(.+) in (.+) — IG post needs manual drafting$/,
    (what, area) =>
      `Instagram post to write yourself: ${what.toLowerCase()} in ${area}`,
  ],
  [
    /^Approve case study: .+ \((.+)\)$/,
    (area) => `A sale to write about: ${area}`,
  ],
  [
    /^(?:Review guide|Approve blog draft|This week's guide): (.+)$/,
    (title) => `Guide to read: ${title}`,
  ],
  [
    /^No guide drafted this week: (.+)$/,
    (question) => `No guide was written this week: ${question}`,
  ],
  [
    /^Marketer daily: (\d+) drafts? need manual writing$/,
    (n) => `${many(n, 'post')} to write yourself`,
  ],
  [
    /^Marketer weekly: .+$/,
    () => 'This week’s LinkedIn ideas were not written',
  ],
  [
    /^Marketer monthly: (\d+) solicitor .+$/,
    (n) => `${many(n, 'email')} to solicitors to write yourself`,
  ],
  [
    /^Marketer monthly: (\d+) paid-ad .+$/,
    (n) => `${many(n, 'advert')} to write yourself`,
  ],
  [
    /^Paperclip .+ running on campaign "(.+)"$/,
    (name) => `Campaign started: ${name}`,
  ],

  // How the app itself is doing.
  [
    /^Cron "(.+)" has gone silent$/,
    (job) => `Stopped working: ${JOBS[job]?.replace(/^The /, 'the ') ?? job}`,
  ],
  [
    /^(.+) is failing: check [A-Z_]+$/,
    (service) => `${service} is not working`,
  ],
  [
    /^Meta leads are not coming through$/,
    () => 'Facebook enquiries are not coming through',
  ],
  [
    /^Model confidence check — .+$/,
    () => 'Our valuations are less sure than last week',
  ],
  [
    /^Market shift check — .+$/,
    () => 'The market looks different from last week',
  ],
  [
    /^AVM backtest (.+): could not read the Land Registry$/,
    () => 'Checking our valuations: the Land Registry did not answer',
  ],
  [
    /^AVM backtest (.+?): .+$/,
    (month) => `How close our valuations were: ${month}`,
  ],
  [/^Overnight market brief\b.*$/, () => 'Overnight market brief'],
  [/^Weekly review\b.*$/, () => 'Weekly review'],
  [/^Morning briefing\b.*$/, () => 'Morning briefing'],
];

/** A long dash is hard to read past, and the jobs are fond of them. */
const noDash = (text: string): string =>
  text.replace(/\s+—\s+/g, ', ').replace(/—/g, ', ');

export function todoTitle(stored: string): string {
  const title = stored.trim();
  for (const [shape, say] of RULES) {
    const found = title.match(shape);
    if (found) {
      return say(...found.slice(1).map((part) => part ?? ''));
    }
  }
  return noDash(title);
}

/** "Quote: /quotes/abc" is for the app. There is a button for that. */
const APP_ADDRESS =
  /[ \t]*(?:\b(?:Quote|See the conversation|Review in|Open|View|Lead)\b:? )\/[a-z][^\s,)]*(?: \([^)]*\))?\.?/g;

const lots = (n: string) => many(n, 'lot');

/**
 * What the jobs write under a title, put into plain words. A rule changes
 * only the part it knows, and the rest stays as it was written.
 */
const TEXT_RULES: Rule[] = [
  // Valuing a seller's home.
  [
    /^Auto-valuation complete\. Risk: (\d+)\/100\. ?/,
    (risk) => `The app has valued this home. Risk: ${risk} out of 100. `,
  ],
  [/No pre-RICS flags\. ?/, () => ''],
  [/Pre-RICS flags: ([^.\n]+)/, (flags) => `Look out for: ${flags}.`],
  [
    /before the offer goes out \((\d+) comps\)/,
    (n) => `before the offer goes out (it rests on ${many(n, 'sold home')})`,
  ],
  [/^Offer on the document: /m, () => 'Our offer: '],
  [
    /^Indicative offer given earlier: (£[\d,.]+) \(([\d.]+)% drift\)$/m,
    (before, change) =>
      `What we worked out before: ${before} (${change}% apart)`,
  ],
  [/^Re-appraised market value \(ARV\): /m, () => 'What the home is worth: '],
  [/^Verdict: (.+)$/m, (verdict) => `The app says: ${verdict.toLowerCase()}`],
  // What the scout and the auction reader found.
  [
    /^All (\d+) leads from today's scout run are \*\*new\*\*\. (\d+) STRONG, \d+ scored 70\+\./,
    (all, strong) =>
      `${upper(many(all, 'home'))}, all new. ${strong} of them look strong.`,
  ],
  [
    /^\*\*(\d+) new\*\*, (\d+) already seen\. (\d+) STRONG, \d+ scored 70\+\./,
    (fresh, seen, strong) =>
      `${many(fresh, 'new home')}, and ${seen} we had already seen. ${strong} look strong.`,
  ],
  [
    /\s*Open Pipeline → Leads to review each: invest \/ pass \/ refer\./,
    () => '',
  ],
  [
    /^Every lead this run was \*\*already in your pipeline\*\*\. Nothing new to review\.\s+The scout re-scanned .+$/m,
    () =>
      'The scout had already seen every home it found, so there is nothing new to look at.',
  ],
  [
    /^Scout surfaced (\d+) prime \(.+?\) and (\d+) block\/portfolio leads? today\. .+ so read each one\. ?/,
    (prime, block) =>
      `${many(prime, 'high-value home')} and ${many(block, 'block of flats', 'blocks of flats')}. These are ones we might keep, so read each one.\n\n`,
  ],
  [
    /^Scout cron found (\d+) leads scored .+$/,
    (n) =>
      `The scout found ${many(n, 'home')} worth writing to. Open each one to see who to contact.`,
  ],
  [
    /^Auction scan found (\d+) upcoming lots; (\d+) are terraced\/semi .+$/,
    (all, good) =>
      `${good} of the ${lots(all)} coming up are terraced or semi-detached, with a guide price under £100,000. Look before the sale.`,
  ],
  [
    /^Auction scan surfaced (\d+) block\/portfolio lots? and (\d+) prime-guide lots? \(.+\)\. Principal-track candidates — review before the sale date\. ?/,
    (block, prime) =>
      `${many(block, 'block of flats', 'blocks of flats')} and ${many(prime, 'high-value home')} coming up. These are ones we might keep, so look before the sale.\n\n`,
  ],
  [
    /^A WhatsApp message was received but Claude could not .+$/,
    () =>
      'We could not tell which home this message is about. Read it again, and add the home yourself if it is worth it.',
  ],
  // Selling: the legal steps, the emails.
  [
    /^Day (\d+) of conveyancing\. Overdue: ([^.]+)\./,
    (day, steps) => `${day} days since the legal work began. Late: ${steps}.`,
  ],
  [
    /A chaser draft is ready — review and send from the deal page\./,
    () => 'An email to the solicitor is ready to send.',
  ],
  [
    /No solicitor email on the deal yet — add the panel firm to send chasers\./,
    () => 'We have no email address for the solicitor yet.',
  ],
  [
    /^This deal is in conveyancing but has no legal steps tracked\. .+$/,
    () =>
      'The legal work has started, but its list of steps has not. Open the seller and start it.',
  ],
  [
    /^The 4-hour signed-offer SLA expired (.+?)\.\s+Action: \S+\s+Apologise to the agent and send the signed PDF urgently\./,
    (ago) =>
      `It should have gone ${ago}. Say sorry to the agent, and send it now.`,
  ],
  // How the app itself is doing.
  [
    /^The daily provider check could not get an answer from (.+)\.$/m,
    (who) => `${who} did not answer our daily check.`,
  ],
  [/^Impact: /m, () => 'What it stops: '],
  [/^Fix: /m, () => 'To put it right: '],
  [
    /This card closes itself once the next check passes\./,
    () => 'This goes away by itself once it works again.',
  ],
  [
    /^This is the Zillow check\. .+$/m,
    () => 'The app was less sure of its valuations this week than last week.',
  ],
  [
    /Appraisals past the width bound are already stamped "second check required" on the lead\./,
    () => '',
  ],
  [
    /^\*\*What has NOT happened:\*\* .+$/m,
    () => 'Nothing is blocked, and no price or score has changed.',
  ],
  [
    /^Once-a-week pattern review\. Read the activity snapshot below, then answer three things:$/m,
    () => 'Read the week’s numbers below, then ask yourself three things:',
  ],
  [/^Post your answer as a `system_summary` AgentEvent .+$/m, () => ''],
  [
    /^Cohort: (\d+) matched · (\d+) waiting for a sale .+$/m,
    (sold, waiting) =>
      `${many(sold, 'home')} we valued ${sold === '1' ? 'has' : 'have'} now sold. ${waiting} have not sold yet.`,
  ],
  [
    /^No verdict until (\d+)\+ matched sales\. .+?own\./m,
    (n) =>
      `It takes ${n} sales to say how close we are. The number grows by itself.`,
  ],
];

/** What a to-do says about itself, without the parts meant for the app. */
export function todoText(stored: string | null): string | null {
  let text = (stored ?? '').trim();
  for (const [shape, say] of TEXT_RULES) {
    text = text.replace(shape, (...found) =>
      say(...found.slice(1).map((part) => String(part ?? '')))
    );
  }
  text = noDash(text.replace(APP_ADDRESS, ''))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text || null;
}
