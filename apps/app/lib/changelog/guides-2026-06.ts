import type { ChangeGuide, ChangelogEntry } from './types';

/**
 * Guides for changes shipped in 2026-06, keyed by their What's New id
 * (lib/whats-new.ts). Newest first.
 *
 * June 2026 had no What's New entries: the popup started in late July.
 */
export const GUIDES: Record<string, ChangeGuide> = {};

/**
 * Changes from 2026-06 that never had a What's New popup: whole entries.
 * Newest first.
 */
export const EXTRA: ChangelogEntry[] = [
  {
    id: '2026-06-28-sell-letter-hero',
    date: '2026-06-28',
    emoji: '✉️',
    title: 'The seller page stopped overstating the offer',
    intro:
      'The **/sell** page got new type and a sample signed offer letter. Its headline was also corrected: it hinted at a signed offer before we had even seen the home. Both looks were later replaced by the **Kept** design.',
    bullets: [
      {
        emoji: '🖋️',
        text: 'New type for the public site: a serif for headings, a plain sans for reading, a typewriter face for the offer letter. The dashboard was not touched.',
      },
      {
        emoji: '✅',
        text: 'The headline no longer promised a **binding offer up front**. It described the real steps instead.',
      },
      {
        emoji: '📏',
        text: 'A written design standard for the site: the tells that make a page look machine-made, and what we do instead.',
      },
      {
        emoji: '🔁',
        text: 'Since replaced: the timings on this page were cut on **13 Jul**, and the letter hero went in the Kept redesign. Today the page promises a reply in **24 hours** and a written offer within **two working days** of viewing.',
      },
    ],
    area: 'Website',
    who: 'Sellers reading the site; Sam and Ant checking the copy',
    value:
      'A page that promises more than we do loses a seller the moment it is found out. Fixing the headline early kept that risk off the site.',
    steps: [
      {
        title: 'Look at the top of the **seller page**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'text', text: 'for UK property sellers' },
          {
            kind: 'heading',
            text: 'Selling your property shouldn’t be painful.',
          },
          {
            kind: 'text',
            text: 'Sell without agency fees, complete in as little as two weeks, and trust that your written cash offer won’t change at the last minute.',
          },
          { kind: 'text', text: 'Every promise, kept.' },
        ],
        result:
          'This is today’s hero. The June letter is gone; no figure is shown to a seller.',
      },
      {
        title: 'Check the **promise** steps below it',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'row', cells: ['01 You get in touch', 'Within 24 hours'] },
          {
            kind: 'row',
            cells: ['02 We come and see the property', 'At your convenience'],
          },
          {
            kind: 'row',
            cells: [
              '03 Our offer, in writing',
              'Provided within two working days or fewer',
            ],
            badge: 'Valid for a week',
            tone: 'green',
          },
        ],
        result:
          'These are the only timings we state. **Never promise faster** in an email or an advert.',
      },
    ],
  },
  {
    id: '2026-06-25-deal-model',
    date: '2026-06-25',
    emoji: '🧮',
    title: 'A deal model on every lead: what we would make',
    intro:
      'Each lead page now has a **Deal model**. It shows what the home is worth, what it is worth after works, and the return at our price.',
    bullets: [
      {
        emoji: '🪜',
        text: 'Three values in a row: **market value**, **as-is today**, and the value after works (GDV).',
      },
      {
        emoji: '📷',
        text: 'Condition and the **Refurb (£)** box are filled in from the listing photos. Press **show working** to see each line.',
      },
      {
        emoji: '💷',
        text: 'Every cost is in: stamp duty, legals, auction fees, refurb and selling costs. You see the **cash ROI** and the most we can pay.',
      },
      {
        emoji: '✅',
        text: 'An **Appraised** badge and filter on Scout, so you know which leads already have the numbers.',
      },
    ],
    area: 'Valuation',
    who: 'Sam and Ant, deciding whether a lead is worth a call',
    value:
      'You see the profit at our price before you pick up the phone. That stops time going on homes that cannot clear our return.',
    prs: [19],
    steps: [
      {
        title: 'Open a lead from **Scout**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          { kind: 'tabs', items: ['New', 'Shortlist', 'Needs triage', 'All'] },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Terraced · 3 bed'],
            badge: 'VIABLE',
            tone: 'blue',
          },
          {
            kind: 'button',
            label: 'View detail →',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'The lead page opens.',
      },
      {
        title: 'Press **Appraise deal** if it has no numbers yet',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Appraise this deal' },
          {
            kind: 'text',
            text: 'Run the valuation to see market value, our offer, the discount, confidence, sold comps…',
          },
          {
            kind: 'button',
            label: 'Appraise deal',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'It takes about 25 seconds. The Deal model fills in.',
      },
      {
        title: 'Change the **Refurb (£)** to your own figure',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Deal model · bottom-up ROI' },
          { kind: 'stat', label: 'comp-typical (done up)', value: '£250,000' },
          { kind: 'stat', label: 'current condition', value: '£215,000' },
          { kind: 'input', label: 'Condition', value: 'Tired' },
          {
            kind: 'input',
            label: 'Refurb (£)',
            value: '30000',
            target: true,
          },
          { kind: 'input', label: 'Target cash ROI (%)', value: '20' },
        ],
        result:
          'The return and the most we can pay update as you type. Nothing is saved or sent.',
      },
    ],
  },
  {
    id: '2026-06-25-valuation-method',
    date: '2026-06-25',
    emoji: '📐',
    title: 'Valuation method: how we value, in plain words',
    intro:
      'A new **Valuation method** page explains every step, from sold prices to the most we can pay. The levers on it are yours to change.',
    bullets: [
      {
        emoji: '📖',
        text: 'Seven short steps: market value, condition, as-is value, end value, refurb, the deal model and the most we can pay.',
      },
      {
        emoji: '🎚️',
        text: '**Tune the levers**: discount by condition, refurb cost per m², defect add-ons and the target cash ROI.',
      },
      {
        emoji: '💾',
        text: 'Press **Save valuation settings**. The next appraisal uses them. No code change.',
      },
    ],
    cta: { label: 'Open Valuation method', href: '/settings/valuation' },
    area: 'Valuation',
    who: 'Sam and Ant; anyone asking how we got to a number',
    value:
      'You can explain a figure to an investor or a seller’s solicitor without calling an engineer. Changing a refurb rate takes a minute, not a deploy.',
    prs: [19],
    steps: [
      {
        title: 'Open **Valuation method**',
        surface: 'dashboard',
        nav: 'Valuation method',
        path: '/settings/valuation',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Valuation methodology' },
          { kind: 'card', title: '1 · Market value (the AVM)' },
          { kind: 'card', title: '2 · Condition (read from the photos)' },
          { kind: 'card', title: '6 · The deal model (costs → profit → ROI)' },
          { kind: 'card', title: '7 · The most we can pay (max offer)' },
        ],
        result:
          'Each step says what is data, what is an assumption and what is your judgement.',
      },
      {
        title: 'Change a lever under **Tune the levers**',
        surface: 'dashboard',
        nav: 'Valuation method',
        path: '/settings/valuation',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Tune the levers' },
          { kind: 'input', label: 'Assumed floor area (no EPC)', value: '85' },
          {
            kind: 'input',
            label: 'Target cash ROI',
            value: '20',
            target: true,
          },
        ],
        result: 'The new figure is ready to save.',
      },
      {
        title: 'Press **Save valuation settings**',
        surface: 'dashboard',
        nav: 'Valuation method',
        path: '/settings/valuation',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Other levers' },
          {
            kind: 'button',
            label: 'Save valuation settings',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'Saved. The next lead you appraise uses the new levers.',
      },
    ],
  },
  {
    id: '2026-06-25-short-lease-scout',
    date: '2026-06-25',
    emoji: '⏳',
    title: 'The scout looked for short leases (now switched off)',
    intro:
      'A new scout source looked for flats with a lease near or under **80 years**. Those are hard to mortgage, so owners are often open to a quick sale. It was **switched off in Dec 2026**: no data source gives the lease length per home.',
    bullets: [
      {
        emoji: '🔎',
        text: 'Short-lease flats arrived on Scout with an amber **Short lease** badge.',
      },
      {
        emoji: '📄',
        text: 'The lead page shows **Short lease · 62y left** style labels, and the deal model counts the lease extension as a cost.',
      },
      {
        emoji: '⛔',
        text: 'Off since Dec 2026: the lease data it relied on is not there, so every run found nothing. Older short-lease leads are still under **More filters → Short lease**.',
      },
    ],
    area: 'Scout',
    who: 'Sam and Ant, triaging leads on Scout',
    value:
      'Short-lease owners are a real motivated-seller group. Switching the source off when it had no data stopped runs wasting time on nothing.',
    prs: [19],
    steps: [
      {
        title: 'Find older short-lease leads in **More filters**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          { kind: 'tabs', items: ['New', 'Shortlist', 'Needs triage', 'All'] },
          { kind: 'button', label: 'More filters ▸', variant: 'outline' },
          {
            kind: 'button',
            label: 'Short lease',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'Only leads found while the source was on show here. Nothing new will join them for now.',
      },
    ],
  },
  {
    id: '2026-06-24-lead-deal-decision',
    date: '2026-06-24',
    emoji: '🧭',
    title: 'Each lead now says: is this worth acting on?',
    intro:
      'Lead pages used to show blanks and a broken photo. Now one press runs the full valuation, and a **Deal decision** panel gives a plain answer.',
    bullets: [
      {
        emoji: '🔘',
        text: '**Appraise deal** is always there on a lead with no numbers, even a sparse one.',
      },
      {
        emoji: '🧾',
        text: '**Deal decision**: Asking, Market value (AVM), Our offer, the discount, confidence and the number of sold comps, then one plain sentence.',
      },
      {
        emoji: '⚖️',
        text: 'Probate, chain-break and repossession leads are valued with their risk, and the page shows **one** discount figure, not two.',
      },
      {
        emoji: '🖼️',
        text: 'A blocked listing photo now shows a fallback instead of a broken image.',
      },
      {
        emoji: '➖',
        text: 'The money boxes on a deal now **refuse negative numbers**, so the Book cannot record a wrong profit.',
      },
    ],
    area: 'Scout',
    who: 'Sam and Ant, deciding which leads to call',
    value:
      'A go or no-go read on one screen saves digging through comps for every lead. Showing one discount, not two, avoids acting on the wrong one.',
    steps: [
      {
        title: 'Open a lead and press **Appraise deal**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'click',
        screen: [
          { kind: 'heading', text: '14 Sample Street' },
          { kind: 'heading', text: 'Appraise this deal' },
          {
            kind: 'button',
            label: 'Appraise deal',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'About 25 seconds later the Deal decision panel appears.',
      },
      {
        title: 'Read the **Deal decision**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Deal decision' },
          { kind: 'stat', label: 'Asking', value: '£240,000' },
          { kind: 'stat', label: 'Market value (AVM)', value: '£275,000' },
          { kind: 'stat', label: 'Our offer', value: '£220,000' },
          {
            kind: 'text',
            text: 'Asking is 13% below modelled market value, on 6 comparables.',
          },
          { kind: 'button', label: '↻ Re-appraise', variant: 'outline' },
        ],
        result:
          'With no sold evidence, it says **No valuation** instead of guessing. That rule came in Sep 2026.',
      },
    ],
  },
  {
    id: '2026-06-24-under-the-hood',
    date: '2026-06-24',
    emoji: '🔧',
    title: 'Under the hood: June',
    intro: 'Fixes you will not see on a page, but would notice if they broke.',
    bullets: [
      {
        emoji: '📬',
        text: 'The scout’s **review card** reached Today again. It was being cut off by a slow step that ran first.',
      },
      {
        emoji: '⏱️',
        text: 'The scout skips three slow sources that found almost nothing, so it finishes inside its time limit.',
      },
      {
        emoji: '🚀',
        text: 'Deploys broke after the new fonts went in. One missing package line fixed it.',
      },
      {
        emoji: '🐕',
        text: 'A **watchdog** raises a card when a scheduled job goes quiet, and jobs log a heartbeat when they finish.',
      },
      {
        emoji: '🎯',
        text: 'The first version of the **AVM backtest**: check past valuations against real sales. It is now the **AVM accuracy** page.',
      },
      {
        emoji: '📘',
        text: 'A guide file for AI helpers working on the code (CLAUDE.md), and launch hardening.',
      },
    ],
    area: 'Behind the scenes',
    who: 'Nobody day to day; Sam and Ant see the cards',
    value:
      'Leads were landing with nobody told. A silent job now raises a card, so a broken scout costs a day, not weeks.',
    prs: [18],
    steps: [
      {
        title: 'Notice a **gone silent** card when a job stops',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Needs your decision' },
          {
            kind: 'row',
            cells: ['Cron "example-job" has gone silent'],
            badge: 'High',
            tone: 'amber',
          },
        ],
        result: 'One card per job. It clears itself once the job runs again.',
      },
      {
        title: 'Run the scout from **Settings → Scouting**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Where you buy' },
          {
            kind: 'button',
            label: 'Run scout now',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'The scout ran daily in June. Since Aug 2026 it runs only when you press this, to control spend.',
      },
    ],
  },
  {
    id: '2026-06-21-batch-appraisals',
    date: '2026-06-21',
    emoji: '📊',
    title: 'Batch: value a whole pipeline spreadsheet at once',
    intro:
      'Upload the bi-weekly pipeline sheet. We value every property and rank them by **discount to market**.',
    bullets: [
      {
        emoji: '📤',
        text: 'Upload an **.xls or .xlsx** with an **Opportunity Name** column. Each row is read and valued.',
      },
      {
        emoji: '🏆',
        text: 'The list is ranked biggest discount first, with confidence and a condition haircut.',
      },
      {
        emoji: '🔄',
        text: 'Against last time: **New**, **Carried over**, **Gone out**, and **price moved**.',
      },
      {
        emoji: '🌊',
        text: 'Extra badges per home: flood risk, area demand and gross yield.',
      },
      {
        emoji: '📥',
        text: '**Download Excel** gives back your own file, every column kept, with Estimated Market Value and % Discount added.',
      },
    ],
    cta: { label: 'Open Batch', href: '/batch' },
    area: 'Valuation',
    who: 'Sam or Ant, every two weeks when the pipeline sheet arrives',
    value:
      'A whole sheet is valued in one go instead of one property at a time. The best discounts rise to the top, so the first calls go to the right homes.',
    steps: [
      {
        title: 'Open **Batch** and upload the sheet',
        surface: 'dashboard',
        nav: 'Batch',
        path: '/batch',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Batch Appraisals' },
          { kind: 'text', text: 'Upload pipeline spreadsheet' },
          { kind: 'input', label: 'File', value: 'pipeline-example.xlsx' },
          {
            kind: 'button',
            label: 'Upload & parse',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'Every row is read. The batch opens.',
      },
      {
        title: 'Press **Run appraisals**',
        surface: 'dashboard',
        nav: 'Batch',
        path: '/batch/b1c2d3',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'pipeline-example.xlsx' },
          {
            kind: 'button',
            label: 'Run appraisals (24 left)',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'It values the homes in small chunks, so a big sheet does not time out.',
      },
      {
        title: 'Read the ranked list',
        surface: 'dashboard',
        nav: 'Batch',
        path: '/batch/b1c2d3',
        action: 'look',
        screen: [
          { kind: 'text', text: 'New 6 · Carried over 18 · Gone out 2' },
          {
            kind: 'row',
            cells: ['1', '14 Sample Street', '£260,000', '22%'],
            badge: 'price moved',
            tone: 'amber',
          },
          { kind: 'row', cells: ['2', '7 Example Road', '£310,000', '17%'] },
        ],
        result: 'Biggest discount to market first.',
      },
      {
        title: 'Press **Download Excel**',
        surface: 'dashboard',
        nav: 'Batch',
        path: '/batch/b1c2d3',
        action: 'click',
        screen: [
          {
            kind: 'button',
            label: 'Download Excel',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'Your original file comes back with two new columns on the right. Nothing else changes.',
      },
    ],
  },
  {
    id: '2026-06-21-strategy-page',
    date: '2026-06-21',
    emoji: '🗺️',
    title: 'Strategy: our plan, on one page you can edit',
    intro:
      'The **Decision Stack** now lives in the dashboard: vision, mission, big bets, goals, roadmap and what we will not do.',
    bullets: [
      {
        emoji: '📖',
        text: 'Large, easy-to-read text with short lines.',
      },
      {
        emoji: '✏️',
        text: 'Press **Edit**, change the words, see a live preview, press **Save**.',
      },
      {
        emoji: '👥',
        text: 'One shared copy for both of you. The last save wins.',
      },
    ],
    cta: { label: 'Open Strategy', href: '/strategy' },
    area: 'Settings & access',
    who: 'Sam and Ant, at the end of a big planning session',
    value:
      'One plan both of you can read and change in a minute. Decisions stop living in chat threads where they get lost.',
    steps: [
      {
        title: 'Open **Strategy** and press **Edit**',
        surface: 'dashboard',
        nav: 'Strategy',
        path: '/strategy',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Strategy — Decision Stack' },
          { kind: 'text', text: 'Our shared, living plan.' },
          { kind: 'button', label: 'Edit', variant: 'outline', target: true },
        ],
        result: 'The text opens for editing, with a preview beside it.',
      },
      {
        title: 'Change the words and press **Save**',
        surface: 'dashboard',
        nav: 'Strategy',
        path: '/strategy',
        action: 'click',
        screen: [
          { kind: 'text', text: '## Next: an example bet' },
          { kind: 'button', label: 'Cancel', variant: 'outline' },
          { kind: 'button', label: 'Save', variant: 'primary', target: true },
        ],
        result: 'Saved for both of you. The page shows who edited it last.',
      },
    ],
  },
  {
    id: '2026-06-21-avm-pence-fix',
    date: '2026-06-21',
    emoji: '🔢',
    title: 'Valuations show the right size, and close sales count more',
    intro:
      'Values and offers on deals were showing **100 times too small**. Fixed, and every deal was valued again. The AVM also started weighting sales by how close they are.',
    bullets: [
      {
        emoji: '💷',
        text: 'Pounds were being saved where pence belong. Every deal was re-valued with the right figures.',
      },
      {
        emoji: '📍',
        text: 'Sold prices from the last 12 months: sales within **0.25 mile** carry 60%, those from 0.25 to 0.5 mile carry 40%.',
      },
      {
        emoji: '🎲',
        text: 'A random fallback could value the same home differently each run. It was made fixed and marked low confidence. Since **Sep 2026** there is no fallback at all: no sale, no number.',
      },
    ],
    area: 'Valuation',
    who: 'Sam and Ant, reading a deal’s figures',
    value:
      'An offer built on a figure 100 times too small is a serious risk. Weighting near sales more makes each value closer to the street.',
    steps: [
      {
        title: 'Open a deal from **Pipeline**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Pipeline' },
          {
            kind: 'card',
            title: '14 Sample Street',
            text: 'Example Estate',
            target: true,
          },
        ],
        result: 'The deal page opens.',
      },
      {
        title: 'Check the **Financials**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/d4e5f6',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Financials' },
          { kind: 'stat', label: 'Asking Price', value: '£240,000' },
          { kind: 'stat', label: 'Our Offer', value: '£215,000' },
          { kind: 'stat', label: 'EMV', value: '£270,000' },
          { kind: 'button', label: 'Re-run valuation', variant: 'outline' },
        ],
        result:
          'Figures read in pounds, at the right size. The method has moved on since: see **Valuation method**.',
      },
    ],
  },
  {
    id: '2026-06-21-bellwoods-rebrand',
    date: '2026-06-21',
    emoji: '🎨',
    title: 'The site and dashboard got the Bellwoods look (now Kept)',
    intro:
      'The public site and the dashboard moved from a stock grey theme to the **Bellwoods Lane** brand: brick red, warm neutrals and a proper logo. It was replaced by **Kept** on 29 and 30 Jul.',
    bullets: [
      {
        emoji: '🧱',
        text: 'Brick and terracotta colours, a serif for headings and a clear sans for text, across both the site and the dashboard.',
      },
      {
        emoji: '🖋️',
        text: 'A second pass after Sam’s notes: a legible logo, editorial headings and squared buttons instead of pill shapes.',
      },
      {
        emoji: '🔁',
        text: 'Replaced by the **Kept** brand at the end of July. Nothing to do now.',
      },
    ],
    area: 'Website',
    who: 'Sellers and agents reading the site',
    value:
      'A site that looks like every other portal is hard to trust. This was the first step from a template to our own look.',
    steps: [
      {
        title: 'Nothing to do now: the site wears **Kept**',
        surface: 'website',
        path: 'wearekept.co.uk',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'kept.' },
          {
            kind: 'text',
            text: 'The Bellwoods colours and logo were replaced on 29 and 30 Jul 2026.',
          },
        ],
        result:
          'See the July entries “Meet Kept.” and “the company is now Kept.” for today’s look.',
      },
    ],
  },
];
