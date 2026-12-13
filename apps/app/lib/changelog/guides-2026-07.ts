import type { ChangeGuide, ChangelogEntry } from './types';

/**
 * Guides for changes shipped in 2026-07, keyed by their What's New id
 * (lib/whats-new.ts). Newest first.
 */
export const GUIDES: Record<string, ChangeGuide> = {
  '2026-07-30-dashboard-wears-kept': {
    area: 'Settings & access',
    who: 'Sam and Ant, every time they open the dashboard',
    value:
      'One look across the site, the emails and the dashboard. It also caught two **seller-facing quote messages** that still said the old name.',
    prs: [41],
    steps: [
      {
        title: 'Look at the **sidebar**',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'kept.' },
          { kind: 'text', text: 'Today · Pipeline · Inbox · Scout' },
          { kind: 'heading', text: 'Today' },
        ],
        result:
          'A deep forest rail with the **kept.** wordmark. Collapsed, it shows **k.**',
      },
      {
        title: 'Switch on **Dark** mode',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'button', label: 'Toggle theme', variant: 'outline' },
          { kind: 'text', text: 'Light' },
          { kind: 'button', label: 'Dark', variant: 'outline', target: true },
          { kind: 'text', text: 'System' },
        ],
        result:
          'The dashboard turns forest-dark. Easier on late-night reviews.',
      },
    ],
  },
  '2026-07-30-kept-is-live': {
    area: 'Website',
    who: 'Sellers and agents; Sam and Ant in every email they send',
    value:
      'One name everywhere, so a seller never wonders who they are dealing with. Three old name variants went in one move.',
    prs: [38, 40],
    steps: [
      {
        title: 'Open the public site',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'kept.' },
          {
            kind: 'heading',
            text: 'Selling your property shouldn’t be painful.',
          },
          { kind: 'text', text: 'Every promise, kept.' },
        ],
        result:
          'Every page, the offer letter and the emails say **Kept**. The site now lives at **wearekept.co.uk**.',
      },
      {
        title: 'Check an email signature',
        surface: 'gmail',
        path: 'mail.google.com',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Re: 14 Sample Street' },
          { kind: 'text', text: 'Sam' },
          { kind: 'text', text: 'Kept' },
        ],
        result:
          'Signatures and the AI drafts that write to sellers say Kept too. Drafts are still **never sent** without you.',
      },
    ],
  },
  '2026-07-29-kept-brand-ready': {
    area: 'Website',
    who: 'Sellers and agents reading the site',
    value:
      'A full new look built and checked before the name changed, so the switch on 30 Jul was one setting, not a rush job.',
    prs: [35],
    steps: [
      {
        title: 'Look at the site’s **colours**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'kept.' },
          {
            kind: 'input',
            label: 'House number and postcode',
            placeholder: 'House number and postcode',
          },
          { kind: 'button', label: 'Continue →', variant: 'primary' },
          { kind: 'badge', label: 'Wax seal', tone: 'red' },
        ],
        result:
          '**Leaf green** marks every action. **Wax red** is only for the promise.',
      },
      {
        title: 'Nothing to switch now',
        surface: 'website',
        path: 'wearekept.co.uk',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: 'The name flipped to Kept the next day, 30 Jul 2026.',
          },
        ],
        result: 'See “the company is now Kept.” just above.',
      },
    ],
  },
  '2026-07-29-scout-picks-the-best': {
    area: 'Scout',
    who: 'Sam and Ant, after each scout run',
    value:
      'The same spend now buys the **best 30** properties, not the first 30. A dead source shows up the same day, not weeks later.',
    prs: [33, 34],
    steps: [
      {
        title: 'Start a run from **Settings → Scouting**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Where you buy' },
          {
            kind: 'text',
            text: 'It never runs by itself, so you control the PropertyData spend.',
          },
          {
            kind: 'button',
            label: 'Run scout now',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'In July the scout ran every morning. Since Aug 2026 it runs only when you press this.',
      },
      {
        title: 'Read how many leads are **NEW**',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Needs your decision' },
          {
            kind: 'row',
            cells: ['30 leads — 4 NEW'],
            badge: 'Medium',
            tone: 'blue',
          },
        ],
        result:
          '“0 NEW” means nothing needs you. No more pretending all 30 do.',
      },
      {
        title: 'Open a **Scouting degraded** card',
        surface: 'dashboard',
        path: '/actions',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Action Centre' },
          {
            kind: 'row',
            cells: ['Scouting degraded — 2 of 3 core discovery sources live'],
            badge: 'High',
            tone: 'amber',
            target: true,
          },
        ],
        result: 'The card opens with the list of sources.',
      },
      {
        title: 'See which source is dark and the fix',
        surface: 'dashboard',
        path: '/actions',
        action: 'click',
        screen: [
          {
            kind: 'text',
            text: '• The Gazette (probate notices) — live: 6 leads',
          },
          { kind: 'text', text: '• HMCTS probate registry — FAILING' },
          {
            kind: 'text',
            text: 'To fix, set on the bellwood-api Vercel project: EXAMPLE_API_KEY',
          },
          { kind: 'button', label: 'Done', variant: 'primary', target: true },
        ],
        result:
          'Fix the key, then press **Done**. The card comes back if the source is still dark.',
      },
    ],
  },
  '2026-07-23-voice-notes-and-learning': {
    area: 'Scout',
    who: 'Sam and Ant, when rating a lead',
    value:
      'Say a rule once and the scout applies it to every future lead. Less time on homes you would never buy.',
    prs: [29],
    steps: [
      {
        title: 'Rate a lead under **Scorer calibration**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'click',
        screen: [
          {
            kind: 'heading',
            text: 'Scorer calibration — was this score right?',
          },
          { kind: 'button', label: '★★☆☆☆', variant: 'outline', target: true },
          {
            kind: 'input',
            label: 'Notes',
            placeholder: 'Notes — what do you like or dislike about it?',
          },
        ],
        result: 'Your stars are saved with the note.',
      },
      {
        title: 'Tap **Voice note** and talk',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'click',
        screen: [
          {
            kind: 'button',
            label: 'Voice note',
            variant: 'outline',
            target: true,
          },
          {
            kind: 'text',
            text: 'Say what you like or dislike — it’s transcribed and learned from.',
          },
          { kind: 'button', label: 'Submit Feedback', variant: 'primary' },
        ],
        result:
          'It types what you said into the notes. The audio is not kept. Then press **Submit Feedback**.',
      },
      {
        title: 'Open **Scorer calibration →** from Scout',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Export probate CSV ↓' },
          {
            kind: 'button',
            label: 'Scorer calibration →',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'The calibration page opens.',
      },
      {
        title: 'Read your **Taste profile** and **Dealbreakers**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/calibration',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Taste profile' },
          { kind: 'row', cells: ['Garden', '4 liked', '0 disliked'] },
          { kind: 'row', cells: ['Busy road', '0 liked', '3 disliked'] },
          { kind: 'text', text: 'Dealbreakers' },
          { kind: 'text', text: 'Never buy next to a railway' },
        ],
        result:
          'A dealbreaker is checked against strong and viable leads on every scout run.',
      },
      {
        title: 'Press **Apply** on a suggested tweak',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/calibration',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Suggested tweaks' },
          {
            kind: 'row',
            cells: ['Trim the example factor', 'Over-scored in 6 of 8 ratings'],
          },
          { kind: 'button', label: 'Apply', variant: 'primary', target: true },
        ],
        result:
          'A new scorer version goes live for the next run. Undo is one click in the version history.',
      },
    ],
  },
};

/**
 * Changes from 2026-07 that never had a What's New popup: whole entries.
 * Newest first.
 */
export const EXTRA: ChangelogEntry[] = [
  {
    id: '2026-07-31-scout-shows-everything',
    date: '2026-07-31',
    emoji: '📜',
    title: 'Scout shows every lead, and two dark sources came back',
    intro:
      'Three faults from the 30 Jul run were fixed, and the Scout page stopped hiding leads past the first 200.',
    bullets: [
      {
        emoji: '📰',
        text: 'The **Gazette** probate feed works again. One setting it sent made the feed fail.',
      },
      {
        emoji: '🏢',
        text: '**Companies House** now searches companies with an office in your areas, not the whole UK.',
      },
      {
        emoji: '🤝',
        text: 'Leads tied with the last place on the shortlist are kept, not cut in the middle of a tie.',
      },
      {
        emoji: '📄',
        text: 'Scout pages through **50 leads at a time** with **← Previous** and **Next →**. Nothing is silently cut off.',
      },
      {
        emoji: '🧭',
        text: 'The empty page no longer points at a button that did not exist. Today it points at **Settings → Scouting**.',
      },
    ],
    area: 'Scout',
    who: 'Sam and Ant, triaging on Scout',
    value:
      'Low-scoring new leads were being dropped before you saw them. Now every lead you paid for reaches the page.',
    prs: [37],
    steps: [
      {
        title: 'Page through **Scout**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Showing 1–50 of 132 leads' },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Probate'],
            badge: 'VIABLE',
            tone: 'blue',
          },
          { kind: 'text', text: 'Page 1 of 3' },
          { kind: 'button', label: 'Next →', variant: 'outline', target: true },
        ],
        result: 'The next 50 load. Filters and counts still cover every lead.',
      },
    ],
  },
  {
    id: '2026-07-30-new-leads-filter',
    date: '2026-07-30',
    emoji: '🆕',
    title: 'Scout opens on **New**: every lead you have not judged',
    intro:
      'A new **New** filter shows every lead nobody has triaged yet, whatever its score. It is now what Scout opens on.',
    bullets: [
      {
        emoji: '👀',
        text: '**Needs triage** only showed Strong and Viable leads. Fresh thin leads, often probate, were hidden.',
      },
      {
        emoji: '🆕',
        text: '**New** shows them all, so every lead gets a look.',
      },
    ],
    cta: { label: 'Open Scout', href: '/leads' },
    area: 'Scout',
    who: 'Sam and Ant, opening Scout each day',
    value:
      'Probate leads often score thin before they are valued. Showing them by default means a good one is not missed.',
    prs: [36],
    steps: [
      {
        title: 'Open **Scout** and stay on **New**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'look',
        screen: [
          {
            kind: 'tabs',
            items: ['New', 'Shortlist', 'Needs triage', 'Watching', 'All'],
            active: 0,
          },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Probate'],
            badge: 'THIN',
            tone: 'grey',
          },
          {
            kind: 'row',
            cells: ['7 Example Road', 'Repossession'],
            badge: 'STRONG',
            tone: 'green',
          },
        ],
        result: 'Every untriaged lead, whatever its verdict.',
      },
      {
        title: 'Make a call on each one',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Probate'],
            badge: 'THIN',
            tone: 'grey',
          },
          { kind: 'button', label: 'Shortlist', variant: 'outline' },
          { kind: 'button', label: 'Watch', variant: 'outline' },
          { kind: 'button', label: 'Pass', variant: 'outline', target: true },
        ],
        result: 'It leaves **New** at once. The count drops by one.',
      },
    ],
  },
  {
    id: '2026-07-30-under-the-hood',
    date: '2026-07-30',
    emoji: '🔧',
    title: 'Under the hood: July',
    intro:
      'Fixes behind the scenes. Most you will never see. One of them was the day you could not log in.',
    bullets: [
      {
        emoji: '🔑',
        text: '**Dashboard login** broke on 23 Jul after a logging fix. Restored on 24 Jul.',
      },
      {
        emoji: '💾',
        text: 'PropertyData answers are now **saved in our database**, so a fresh server does not buy the same data again. It silently did not save until 26 Jul.',
      },
      {
        emoji: '📊',
        text: '**LLM usage** started logging every AI call on 23 Jul. Before that it only saw one feature.',
      },
      {
        emoji: '⏱️',
        text: 'The scout and the two appraisal jobs got more time to finish, so they stop dying before they save.',
      },
      {
        emoji: '↩️',
        text: 'A faster PropertyData call made the 17 Jul scout find **0 leads**. It was rolled back the same day.',
      },
      {
        emoji: '🛡️',
        text: 'Old Paperclip agent routes removed. One of them could export the deal book with a missing key.',
      },
      {
        emoji: '🧪',
        text: 'The automatic code checks on each change never ran. Now they run and pass.',
      },
      {
        emoji: '🧹',
        text: 'A check that read listing pages wrongly marked live homes as sold. Removed again before the morning run.',
      },
    ],
    area: 'Behind the scenes',
    who: 'Nobody day to day; Sam and Ant notice when it breaks',
    value:
      'Saving PropertyData answers stops paying twice for the same data. Removing the old agent routes closed a way to leak the deal book.',
    prs: [28, 30, 31, 39],
    steps: [
      {
        title: 'Sign in as normal',
        surface: 'dashboard',
        path: '/sign-in',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Sign in' },
          { kind: 'input', label: 'Email', value: 'sam@example.co.uk' },
          {
            kind: 'button',
            label: 'Continue',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'Login works again since 24 Jul.',
      },
      {
        title: 'See every AI call on **LLM usage**',
        surface: 'dashboard',
        nav: 'LLM usage',
        path: '/admin/llm-usage',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'LLM usage' },
          { kind: 'row', cells: ['overnight_analyst', '30 calls'] },
          { kind: 'row', cells: ['vendor_reply_triage', '12 calls'] },
        ],
        result: 'Cost and calls per feature, now that logging really runs.',
      },
    ],
  },
  {
    id: '2026-07-23-quieter-action-centre',
    date: '2026-07-23',
    emoji: '🔕',
    title: 'A quieter Action Centre',
    intro:
      'You said the Action Centre was too noisy. Cards no longer pile up day after day, and they read properly.',
    bullets: [
      {
        emoji: '1️⃣',
        text: 'A silent job or a dark scout source now has **one card**, not one a day. It **clears itself** when the job recovers.',
      },
      {
        emoji: '📋',
        text: 'One **review leads** card that updates each run, instead of a new one every day.',
      },
      {
        emoji: '⌛',
        text: 'Daily info cards **expire** on their own. “0 new firms” makes no card at all.',
      },
      {
        emoji: '☕',
        text: 'The morning briefing is shorter, skips quiet days, and does not repeat counts that have their own cards.',
      },
      {
        emoji: '✨',
        text: 'No more raw **asterisks**: card text shows bold and lists properly.',
      },
    ],
    cta: { label: 'Open the Action Centre', href: '/actions' },
    area: 'Behind the scenes',
    who: 'Sam and Ant, each morning',
    value:
      'Fewer, truer cards means the urgent one is not lost in the pile. One clean-up took 41 open cards down to 7.',
    steps: [
      {
        title: 'Open the **Action Centre**',
        surface: 'dashboard',
        path: '/actions',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Action Centre' },
          {
            kind: 'row',
            cells: ['Cron "example-job" has gone silent'],
            badge: 'High',
            tone: 'amber',
          },
          {
            kind: 'row',
            cells: ['Overnight market brief — 23 Jul'],
            badge: 'Low',
            tone: 'grey',
          },
        ],
        result: 'One card per problem. Old daily cards are gone.',
      },
      {
        title: 'Press **Done** once it is handled',
        surface: 'dashboard',
        path: '/actions',
        action: 'click',
        screen: [
          {
            kind: 'card',
            title: 'Overnight market brief — 23 Jul',
            text: '**Planning:** two example sites approved.',
          },
          { kind: 'button', label: 'Dismiss', variant: 'outline' },
          { kind: 'button', label: 'Done', variant: 'primary', target: true },
        ],
        result:
          'It leaves your list. A system card returns only if the problem does.',
      },
    ],
  },
  {
    id: '2026-07-19-lead-triage',
    date: '2026-07-19',
    emoji: '🗂️',
    title: 'Triage leads with Shortlist, Watch and Pass',
    intro:
      'Each lead gets one clear call: **Shortlist**, **Watch** or **Pass**. Stars now only tell the scorer if it was right.',
    bullets: [
      {
        emoji: '🗳️',
        text: '**Shortlist**, **Watch** and **Pass** buttons on every lead. One shared decision for you both.',
      },
      {
        emoji: '⭐',
        text: 'Stars moved to the lead page, under **Scorer calibration**. They train the score; the buttons are your decision.',
      },
      {
        emoji: '📌',
        text: 'Today shows **Shortlist — awaiting a decision**.',
      },
      {
        emoji: '🔗',
        text: 'Lead and deal link both ways. Today the button is **Move to pipeline →**.',
      },
      {
        emoji: '🏁',
        text: 'A deal’s stage menu can now close it out: **✓ Completed**, **✕ Lost** or **Withdrawn**.',
      },
      {
        emoji: '🤝',
        text: 'An accepted enquiry has **Convert to deal → pipeline**. Since Dec 2026 it moves the card the enquiry already has.',
      },
      {
        emoji: '🧭',
        text: 'A new **Leads** tour in the Guide walks through triage. Unused pages (Campaigns, Valuations, Agents) were removed.',
      },
    ],
    cta: { label: 'Open Scout', href: '/leads' },
    area: 'Scout',
    who: 'Sam and Ant, every day on Scout',
    value:
      'One click per lead clears the queue fast. A shortlist you both see stops the same lead being judged twice.',
    steps: [
      {
        title: 'Press **Shortlist** on a lead you like',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Probate · 3 bed'],
            badge: 'STRONG',
            tone: 'green',
          },
          {
            kind: 'button',
            label: 'Shortlist',
            variant: 'outline',
            target: true,
          },
          { kind: 'button', label: 'Watch', variant: 'outline' },
          { kind: 'button', label: 'Pass', variant: 'outline' },
        ],
        result: 'It shows **✓ Shortlisted** and moves to the Shortlist filter.',
      },
      {
        title: 'Find it on **Today**',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Shortlist — awaiting a decision' },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Probate'],
            badge: 'STRONG',
            tone: 'green',
          },
        ],
        result: 'It stays here until one of you decides.',
      },
      {
        title: 'Press **Move to pipeline →** when it is worth pursuing',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Probate'],
            badge: '✓ Shortlisted',
            tone: 'green',
          },
          {
            kind: 'button',
            label: 'Move to pipeline →',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'A pipeline card is made, linked back to the lead.',
      },
      {
        title: 'Close a deal out from its **stage** menu',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/d4e5f6',
        action: 'click',
        screen: [
          { kind: 'heading', text: '14 Sample Street' },
          { kind: 'text', text: 'Deal stage' },
          { kind: 'button', label: '✓ Completed', variant: 'outline' },
          { kind: 'button', label: '✕ Lost', variant: 'outline', target: true },
        ],
        result:
          'You are asked to confirm. Then it leaves the pipeline for the Archive.',
      },
    ],
  },
  {
    id: '2026-07-19-ai-model-routing',
    date: '2026-07-19',
    emoji: '🤖',
    title: 'Pick the AI model for each job, and a morning brief',
    intro:
      'A new **Settings → AI models** page sets which model runs each AI feature. An overnight analyst also writes a morning brief on your areas.',
    bullets: [
      {
        emoji: '🎛️',
        text: 'Per feature: a **model**, a silent **shadow model** to compare, and **PII-safe pinning** for anything that sees names or addresses.',
      },
      {
        emoji: '⚡',
        text: 'Changes go live within a minute, no deploy. They only really took effect from **23 Jul**, after a fix.',
      },
      {
        emoji: '🌅',
        text: 'The **Overnight market brief** card lands each morning with news for your target areas.',
      },
      {
        emoji: '🧱',
        text: 'Seller replies are read in a fixed format, so one cannot fall to manual triage on a garbled answer.',
      },
      {
        emoji: '🔁',
        text: 'Since **3 Oct 2026** every model runs through **OpenRouter**. The direct Anthropic route is retired.',
      },
    ],
    cta: { label: 'Open AI models', href: '/settings/ai' },
    area: 'Settings & access',
    who: 'Sam, when cost or quality of an AI feature needs a change',
    value:
      'You can move a feature to a cheaper model and compare quality first, without an engineer. Seller details stay on vetted hosts.',
    steps: [
      {
        title: 'Open **Settings → AI models**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Operations' },
          { kind: 'card', title: 'Scouting · Target postcodes' },
          {
            kind: 'card',
            title: 'AI models · Routing & shadow evals',
            target: true,
          },
        ],
        result: 'One row per AI feature.',
      },
      {
        title: 'Type a model for one feature',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/ai',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'AI models' },
          { kind: 'text', text: 'overnight_analyst · 30 calls · 30d' },
          {
            kind: 'input',
            label: 'Model (blank = code default)',
            value: 'google/gemini-3-flash',
            target: true,
          },
          {
            kind: 'input',
            label: 'Shadow model (silent A/B)',
            placeholder: 'e.g. google/gemini-3-flash',
          },
          { kind: 'checkbox', label: 'PII-safe pinning', checked: true },
        ],
        result: 'Leave it blank to keep the code default.',
      },
      {
        title: 'Press **Save**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/ai',
        action: 'click',
        screen: [
          { kind: 'badge', label: 'Overridden', tone: 'blue' },
          { kind: 'button', label: 'Save', variant: 'primary', target: true },
        ],
        result: '“Saved — live within 60s”. Compare cost on **LLM usage**.',
      },
    ],
  },
  {
    id: '2026-07-19-new-scout-sources',
    date: '2026-07-19',
    emoji: '🏢',
    title: 'Companies House distress signals, and EPC data back on',
    intro:
      'The scout gained a **Companies House** source, and energy certificate lookups work again on the new government service.',
    bullets: [
      {
        emoji: '🏦',
        text: 'Property companies with a **new charge** (fresh lender security) or an **insolvency filing** become leads.',
      },
      {
        emoji: '📍',
        text: 'Only companies in your scan areas are checked, and a missing key raises a card instead of failing quietly.',
      },
      {
        emoji: '⚡',
        text: 'The old EPC register shut on 30 May 2026, so floor areas were failing. The scout now reads the **new EPC service**.',
      },
    ],
    area: 'Scout',
    who: 'Sam and Ant, reading the leads it finds',
    value:
      'A company under money pressure can be a motivated seller. Working EPC data means floor areas, and so values, are real again.',
    steps: [
      {
        title: 'See the source in a **Scouting degraded** card',
        surface: 'dashboard',
        path: '/actions',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Action Centre' },
          {
            kind: 'text',
            text: '• Companies House (charges + insolvency) — live: 3 leads',
          },
          {
            kind: 'text',
            text: '• The Gazette (probate notices) — live: 6 leads',
          },
        ],
        result: 'If it goes dark, the card says so and names the key to set.',
      },
    ],
  },
  {
    id: '2026-07-19-truer-valuations',
    date: '2026-07-19',
    emoji: '🎯',
    title: 'Valuations stopped using a random number',
    intro:
      'A failed house-price-index feed was quietly replaced by a **random** figure that nudged live valuations. That is gone. Two more valuation faults were fixed.',
    bullets: [
      {
        emoji: '🎲',
        text: 'If the price index fails, it now counts as **no change**, never a random one.',
      },
      {
        emoji: '📜',
        text: 'An **expired lease** (0 years left) now gets the biggest lease discount. Before, it got none.',
      },
      {
        emoji: '🏠',
        text: 'Property types are sent in the form PropertyData expects, so the sale cross-check works again.',
      },
      {
        emoji: '🏷️',
        text: 'Homes already **Sold STC** are skipped at sourcing, and Gazette outages raise a card instead of a silent zero.',
      },
      {
        emoji: '🚦',
        text: 'All PropertyData calls share one speed limit, so busy runs stop being refused.',
      },
    ],
    area: 'Valuation',
    who: 'Sam and Ant, trusting the figures on a lead',
    value:
      'A random nudge on a binding offer is a real money risk. The worst lease case now gets the biggest haircut, not none.',
    steps: [
      {
        title: 'Press **↻ Re-appraise** on an older lead',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Deal decision' },
          { kind: 'stat', label: 'Market value (AVM)', value: '£275,000' },
          {
            kind: 'button',
            label: '↻ Re-appraise',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'The value is worked out again with real data only.',
      },
    ],
  },
  {
    id: '2026-07-13-honest-site-claims',
    date: '2026-07-13',
    emoji: '🤝',
    title: 'The website only promises what we can keep',
    intro:
      'After Ant’s review, every claim we could not yet keep came off the public site.',
    bullets: [
      {
        emoji: '⏱️',
        text: 'All fast response times came off: the 60-second, 2-hour and 4-hour figures.',
      },
      {
        emoji: '💷',
        text: 'Offer percentage ranges and the **£1,000 walk-away cover** were removed.',
      },
      {
        emoji: '🧑‍💼',
        text: 'For agents: no introducer fee. They earn commission on the sale and the resale.',
      },
      {
        emoji: '🙈',
        text: 'Live offers stopped showing a **% of AVM**. Since then no figure is shown on screen at all.',
      },
      {
        emoji: '🔤',
        text: 'Real brand files were added and the body font changed to Roboto. The Kept brand replaced both on 30 Jul.',
      },
      {
        emoji: '🔁',
        text: 'The “24 to 48 hours” timing kept here was replaced later. Today: reply in **24 hours**, written offer within **two working days** of viewing, valid a week.',
      },
    ],
    area: 'Website',
    who: 'Sellers and agents reading the site',
    value:
      'A promise we break costs a seller’s trust and a deal. Cutting them before launch removed that risk.',
    steps: [
      {
        title: 'Read the **promise** on the seller page',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'row', cells: ['01 You get in touch', 'Within 24 hours'] },
          {
            kind: 'row',
            cells: [
              '03 Our offer, in writing',
              'Provided within two working days or fewer',
            ],
          },
          {
            kind: 'text',
            text: 'No pressure: Receive a fair offer in writing and take up to a week to decide.',
          },
        ],
        result:
          'These are the only timings we state. Use the same words in emails and adverts.',
      },
    ],
  },
  {
    id: '2026-07-13-deal-model-rate-card',
    date: '2026-07-13',
    emoji: '🏦',
    title: 'The deal model uses our real bridging and legal costs',
    intro:
      'The deal model now uses Ant’s rate card. You can also change the **bridge term** to model an earlier exit.',
    bullets: [
      {
        emoji: '🏦',
        text: 'Bridging: **80%** loan to value, **1%** admin fee, **10% a year** rolled up, **12 months** by default.',
      },
      {
        emoji: '⚖️',
        text: 'Purchase legals follow the banded card: **£950 to £3,000** plus VAT, by price.',
      },
      {
        emoji: '🧮',
        text: 'Stamp duty was checked against the company guide and was already right.',
      },
      {
        emoji: '⏳',
        text: 'A new **Bridge term (months)** box on the lead page.',
      },
    ],
    area: 'Valuation',
    who: 'Sam and Ant, working out what we can pay',
    value:
      'The return you see uses what money really costs us. A shorter hold shows straight away how much interest it saves.',
    steps: [
      {
        title: 'Change **Bridge term (months)** in the Deal model',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Deal model · bottom-up ROI' },
          { kind: 'input', label: 'Refurb (£)', value: '30000' },
          {
            kind: 'input',
            label: 'Bridge term (months)',
            value: '6',
            target: true,
          },
        ],
        result:
          'Interest and the financed return update at once. Nothing is saved.',
      },
    ],
  },
  {
    id: '2026-07-11-lead-scoring-two-pillars',
    date: '2026-07-11',
    emoji: '⚖️',
    title: 'Lead scores split into two questions you can read',
    intro:
      'A lead’s score now answers two things: **can we buy it cheaply** and **what do we make**. Each point says where it came from.',
    bullets: [
      {
        emoji: '🏛️',
        text: 'Two pillars: **Acquisition likelihood** (up to 45) and **ROI / deal quality** (up to 40), plus **Market** and **Risk**.',
      },
      {
        emoji: '🚫',
        text: 'An over-priced or loss-making deal now scores **0** on ROI, not a few points.',
      },
      {
        emoji: '🔗',
        text: '**View on Rightmove** and **View on Zoopla** open the real listing.',
      },
      {
        emoji: '🧹',
        text: 'Land, garages and building plots are dropped. The same home written two ways counts once.',
      },
      {
        emoji: '📑',
        text: '**Export probate CSV ↓** on Scout: probate notices matched to their last Land Registry sale.',
      },
    ],
    area: 'Scout',
    who: 'Sam and Ant, reading why a lead scored what it did',
    value:
      'You can see why a lead scored high before trusting it. Over-priced listings stop looking like deals.',
    prs: [24, 25, 27],
    steps: [
      {
        title: 'Open a lead and read the **score breakdown**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'look',
        screen: [
          { kind: 'stat', label: 'Acquisition', value: '28' },
          { kind: 'stat', label: 'ROI', value: '22' },
          { kind: 'stat', label: 'Market', value: '5' },
          { kind: 'stat', label: 'Risk', value: '-3' },
          { kind: 'button', label: 'View on Rightmove', variant: 'outline' },
        ],
        result: 'Each factor lists the input it used.',
      },
      {
        title: 'Download the **probate** spreadsheet',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'button',
            label: 'Export probate CSV ↓',
            variant: 'outline',
            target: true,
          },
          { kind: 'text', text: 'Scorer calibration →' },
        ],
        result: 'A CSV of notices with their last sale, newest first.',
      },
    ],
  },
  {
    id: '2026-07-11-avm-honest-confidence',
    date: '2026-07-11',
    emoji: '📏',
    title: 'Valuations say how sure they are, and show their comps',
    intro:
      'The AVM stopped guessing floor areas and stopped calling one sale “high confidence”. Large HMOs get a warning instead of a wrong number.',
    bullets: [
      {
        emoji: '📐',
        text: 'Floor area comes from the home’s **own EPC**, never a postcode average. Since Oct 2026 it is matched by the home’s UPRN.',
      },
      {
        emoji: '🧮',
        text: 'Confidence is capped by the number of sales. **High** needs about 4 sales within half a mile.',
      },
      {
        emoji: '🎚️',
        text: 'The ROI part of the score shrinks with confidence: full at high, 0.6 at medium, 0.3 at low, 0 with no comps.',
      },
      {
        emoji: '🏘️',
        text: 'A likely 5+ bed HMO says **HMO / large — value separately**.',
      },
      {
        emoji: '📅',
        text: 'Every sold comp is listed with a readable date, so you can check it by hand.',
      },
    ],
    area: 'Valuation',
    who: 'Sam and Ant, deciding how far to trust a value',
    value:
      'A value on one sale looked as safe as one on ten. Now you can see the difference before you make an offer.',
    prs: [24, 26],
    steps: [
      {
        title: 'Check the confidence and comps',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'look',
        screen: [
          { kind: 'stat', label: 'Confidence', value: 'medium' },
          { kind: 'text', text: '3 sold comps' },
          { kind: 'heading', text: 'Comparables guiding the AVM' },
          { kind: 'row', cells: ['9 Sample Close', '£262,000', '0.2 mi'] },
          { kind: 'row', cells: ['31 Example Way', '£248,000', '0.4 mi'] },
        ],
        result: 'Few comps or medium confidence: check them before acting.',
      },
      {
        title: 'Spot the **HMO** warning',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/a1b2c3',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Deal decision' },
          {
            kind: 'badge',
            label: 'HMO / large — value separately',
            tone: 'amber',
          },
          {
            kind: 'text',
            text: 'Value on a £/room or rental-yield basis before acting.',
          },
        ],
        result: 'The house AVM undervalues these, so it says so instead.',
      },
    ],
  },
];
