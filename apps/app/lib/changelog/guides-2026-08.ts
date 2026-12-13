import type { ChangeGuide, ChangelogEntry } from './types';

/**
 * Guides for changes shipped in 2026-08, keyed by their What's New id
 * (lib/whats-new.ts). Newest first.
 */
export const GUIDES: Record<string, ChangeGuide> = {
  '2026-08-30-launch-board': {
    area: 'Marketing',
    who: 'Sam and Ant, each on their own tab',
    value:
      'No more hunting through chat for the next job. Each of you sees **one task**, with literal steps, so nothing waits on a lost message.',
    prs: [94],
    steps: [
      {
        title: 'Open **Launch** and pick your name',
        surface: 'dashboard',
        nav: 'Launch',
        path: '/launch',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'October launch board' },
          {
            kind: 'tabs',
            items: ['Sam 3/12', 'Ant 0/9', 'Claude 2/5'],
            active: 0,
            target: true,
          },
          {
            kind: 'card',
            title: 'Do this now',
            text: 'Switch on the W11+NW3 trial',
          },
        ],
        result:
          'Your board opens. The green **Do this now** card is the only thing to read.',
      },
      {
        title: 'Press **Copy** for the command',
        surface: 'dashboard',
        nav: 'Launch',
        path: '/launch',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Switch on the W11+NW3 trial' },
          {
            kind: 'text',
            text: '1. In Terminal, in the repo folder, paste the command below.',
          },
          {
            kind: 'text',
            text: 'pnpm tsx scripts/seed-london-prime.mts --districts=W11,NW3',
          },
          { kind: 'button', label: 'Copy', variant: 'outline', target: true },
        ],
        result: 'The command is on your clipboard. No retyping.',
      },
      {
        title: 'Press **Done** when the steps are finished',
        surface: 'dashboard',
        nav: 'Launch',
        path: '/launch',
        action: 'click',
        screen: [
          { kind: 'card', title: 'Do this now', text: 'Add the EPC key' },
          { kind: 'button', label: 'Done', variant: 'primary', target: true },
          {
            kind: 'text',
            text: 'Up next (in order — ignore until the top one is done)',
          },
        ],
        result:
          'The task moves to **Done** and the next one turns green. Ant sees the same board.',
      },
      {
        title: 'Check **Waiting on others**',
        surface: 'dashboard',
        nav: 'Launch',
        path: '/launch',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Waiting on others' },
          {
            kind: 'card',
            title: 'Hire the PPC freelancer',
            text: 'Waiting on: Agree launch scope with Sam',
          },
        ],
        result:
          'A parked task says who it waits for, in plain words. The tasks were written for the October launch, so most now sit under Done.',
      },
    ],
  },

  '2026-08-29-prime-2m-keyhole': {
    area: 'Scout',
    who: 'Sam runs the trial and the district tool; Ant reviews the proposal',
    value:
      'The prime district list is now **measured from real sales**, not guessed, so scout spend goes where the refurb gap really is. Keyhole gives professionals a reason to know us, as a closed pilot.',
    prs: [94],
    steps: [
      {
        title: 'Open **Keyhole** from the sidebar and type an address',
        surface: 'website',
        path: 'wearekept.co.uk/keyhole',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Keyhole' },
          {
            kind: 'input',
            label: 'First line of the address',
            placeholder: '12 Acacia Road',
            value: '14 Sample Street',
            target: true,
          },
          { kind: 'input', label: 'Postcode' },
          {
            kind: 'button',
            label: 'Generate the report',
            variant: 'primary',
          },
        ],
        result:
          'The public site opens in a new tab. It is **invite-only and hidden from Google**: only share the link with pilot professionals.',
      },
      {
        title: 'Read the report',
        surface: 'website',
        path: 'wearekept.co.uk/keyhole/report',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Keyhole report' },
          { kind: 'text', text: 'Condition on the record (EPC)' },
          { kind: 'stat', label: 'Energy rating', value: 'E' },
          {
            kind: 'card',
            title: 'A written offer, for the decision file',
            text: 'Optional, and clearly ours',
          },
        ],
        result:
          'Public data only, **never a valuation**. A referral reaches us only if the professional asks. It now goes to sam@wearekept.co.uk (deals@ was retired on 11 Oct).',
      },
      {
        title: 'Start the **W11 + NW3** trial from the Launch board',
        surface: 'dashboard',
        nav: 'Launch',
        path: '/launch',
        action: 'click',
        screen: [
          { kind: 'card', title: 'Switch on the W11+NW3 trial' },
          {
            kind: 'text',
            text: 'pnpm tsx scripts/seed-london-prime.mts --districts=W11,NW3',
          },
          { kind: 'button', label: 'Copy', variant: 'outline', target: true },
          { kind: 'card', title: 'Run the truth machine' },
        ],
        result:
          'The trial adds the two districts. **Run the truth machine** then ranks districts on real sold prices matched to EPC certificates.',
      },
      {
        title: 'Ant: read the proposal in **Strategy**',
        surface: 'dashboard',
        nav: 'Strategy',
        path: '/strategy',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Strategy — Decision Stack' },
          { kind: 'text', text: 'Proposals for review' },
          {
            kind: 'card',
            title: '£2M+ fringe trial · the district truth machine · Keyhole',
          },
          {
            kind: 'button',
            label: 'Read proposal',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'The full case opens, including what could go wrong.',
      },
    ],
  },

  '2026-08-27-scout-on-demand': {
    area: 'Scout',
    who: 'Sam or Ant, whenever you want fresh leads',
    value:
      'You decide when to spend **PropertyData credits**. And a slow run can no longer lose the day: from 24 to 27 Aug four days of leads were lost this way, and now a run keeps what it found.',
    prs: [90, 91],
    steps: [
      {
        title: 'Open **Settings → Scouting**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Settings' },
          {
            kind: 'card',
            title: 'Marketing access · Your ads person',
          },
          {
            kind: 'card',
            title: 'Scouting · Target postcodes',
            text: 'The postcodes the scout pulls distressed listings from when you press Run scout now.',
            target: true,
          },
          { kind: 'card', title: 'Eval models' },
        ],
        result: 'The Scouting page opens: **Where you buy**.',
      },
      {
        title: 'Press **Run scout now**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Where you buy' },
          { kind: 'text', text: '9 areas · 412 listings' },
          { kind: 'button', label: 'Clear all leads', variant: 'danger' },
          {
            kind: 'button',
            label: 'Run scout now',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'A full sweep takes about 10 minutes. It also checks the **Companies House stream** in the same click.',
      },
      {
        title: 'Read the result',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'look',
        screen: [
          {
            kind: 'badge',
            label:
              '✓ Scout complete — 12 leads (3 STRONG, 2 scored ≥70). View them on Today →',
            tone: 'green',
          },
        ],
        result:
          'If a run runs long, it keeps every lead and only skips extra detail.',
      },
      {
        title: 'Review the new leads from **Today**',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Needs your decision' },
          {
            kind: 'row',
            cells: ['12 new leads to review', 'review leads'],
            target: true,
          },
        ],
        result:
          'The leads sit on the **Scout** page. Nothing runs at 7am any more, and the watchdog no longer warns about a quiet scout.',
      },
    ],
  },

  '2026-08-23-ch-stream-and-connections': {
    area: 'Scout',
    who: 'Sam and Ant, reviewing leads',
    value:
      'Lender trouble reaches you **the same morning** it is filed, not a day later. The office-holder clock is already running, so being first matters.',
    prs: [88],
    steps: [
      {
        title: 'Open the **lender-pressure** card on Today',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Needs your decision' },
          {
            kind: 'row',
            cells: [
              '2 fresh lender-pressure leads — caught on the live stream',
              'review leads',
            ],
            badge: 'high',
            tone: 'red',
            target: true,
          },
        ],
        result:
          'The stream is checked every 30 minutes for free. **Run scout now** checks it too.',
      },
      {
        title: 'Open a lead on the **Scout** page',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'tabs',
            items: ['New', 'Shortlist', 'Needs triage'],
            active: 0,
          },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Example Homes Ltd'],
            badge: 'companies_house_charge',
            tone: 'blue',
            target: true,
          },
        ],
        result: 'The lead page opens.',
      },
      {
        title: 'Read the **Connections** panel',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/abc123',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Connections · cross-source graph' },
          {
            kind: 'text',
            text: 'What we already know around this lead from other sources. Shown for review only — it does not change the score.',
          },
          { kind: 'row', cells: ['Lender:', 'Sample Bank plc'] },
          { kind: 'row', cells: ['Charge over:', '22 Example Road'] },
        ],
        result:
          'You see the company, its lender and its **other properties**. It never changes a score.',
      },
    ],
  },

  '2026-08-23-zillow-uncertainty-discipline': {
    area: 'Valuation',
    who: 'Sam and Ant, before any offer',
    value:
      'A confident number built on thin evidence is how a buyer overpays. Now the AVM **says when it is unsure**, so you check by hand before money is at risk. Shipped on 13 Sep.',
    prs: [100],
    steps: [
      {
        title: 'Open a lead and look for the **amber banner**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/abc123',
        action: 'look',
        screen: [
          { kind: 'heading', text: '14 Sample Street' },
          {
            kind: 'badge',
            label: '⚠ Second check required before any offer.',
            tone: 'amber',
          },
          {
            kind: 'text',
            text: 'Check the sold comps by hand, whatever the score says.',
          },
        ],
        result:
          'The price range is too wide to trust. **Scores and offers are not changed.** A person checks first.',
      },
      {
        title: 'Read the **Sunday** card if confidence slips',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Needs your decision' },
          {
            kind: 'row',
            cells: [
              'Model confidence check — valuation intervals are widening',
              'general',
            ],
            badge: 'high',
            tone: 'amber',
          },
        ],
        result:
          'One card, only when ranges widen week on week, or the market moves fast.',
      },
      {
        title: 'Tune the bound in **Tune offer policy**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/offer-config',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Tune the offer policy' },
          { kind: 'text', text: 'Uncertainty throttle' },
          {
            kind: 'input',
            label: 'AVM interval bound',
            value: '30',
            target: true,
          },
          { kind: 'input', label: 'Deep-appraisal bound' },
          {
            kind: 'button',
            label: 'Save & activate new version',
            variant: 'primary',
          },
        ],
        result:
          'Reach it from any deal: **Tune offer policy** beside Financials. Each save is a new version you can roll back.',
      },
    ],
  },

  '2026-08-22-prime-gold-dust-capture': {
    area: 'Scout',
    who: 'Sam and Ant, reviewing prime leads',
    value:
      'A big-ticket house can no longer be **pushed out by cheap volume leads** before anyone knows it is prime. Prime leads are appraised first, so the numbers are ready the same day.',
    prs: [87, 92],
    steps: [
      {
        title: 'Filter the Scout page to **Prime / Block**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'tabs',
            items: ['New', 'Shortlist', 'Strong', 'Prime / Block', 'All'],
            active: 3,
            target: true,
          },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Auction guide'],
            badge: '★ Prime — own book',
            tone: 'green',
          },
        ],
        result:
          'Prime finds are kept outside the daily limit, including auction lots near the £700k floor and notices in your prime areas.',
      },
      {
        title: 'Open one: the appraisal is already there',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/abc123',
        action: 'look',
        screen: [
          { kind: 'heading', text: '14 Sample Street' },
          { kind: 'badge', label: '★ Prime', tone: 'green' },
          { kind: 'text', text: 'Score breakdown' },
        ],
        result:
          'Prime leads jump both appraisal queues. On 27 Aug the guess was tightened to £525k+, after one day flagged 232 homes as prime.',
      },
    ],
  },

  '2026-08-22-homepage-v3-situation-pages': {
    area: 'Website',
    who: 'Sellers; Sam and Ant when checking the site',
    value:
      'Sellers see **one promise, said the same way everywhere**: offer in writing within two working days of viewing, binding upon Kept for a week. Each situation gets a page that speaks to it.',
    prs: [85],
    steps: [
      {
        title: 'Open the homepage',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          {
            kind: 'heading',
            text: 'Selling your property shouldn’t be painful.',
          },
          { kind: 'text', text: 'Every promise, kept.' },
          {
            kind: 'input',
            label: 'One of five · start with the address',
            placeholder: 'House number and postcode',
          },
          { kind: 'button', label: 'Continue →', variant: 'primary' },
        ],
        result:
          'The offer form asks short questions, then contact details last. **No figure is ever shown.**',
      },
      {
        title: 'Pick a reason under **why are you selling?**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          { kind: 'text', text: 'why are you selling?' },
          {
            kind: 'row',
            cells: ['I’m an executor', 'Probate'],
            target: true,
          },
          { kind: 'row', cells: ['My buyer pulled out', 'Chain break'] },
          { kind: 'row', cells: ['We’re separating', 'Separation'] },
          { kind: 'row', cells: ['I’m relocating', 'Moving away'] },
        ],
        result: 'The situation page opens.',
      },
      {
        title: 'Read the **situation page**',
        surface: 'website',
        path: 'wearekept.co.uk/probate',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Probate, in plain English.' },
          { kind: 'button', label: 'Continue →', variant: 'primary' },
        ],
        result:
          'Its form sends the enquiry with the situation already set. The same goes for /chain-break, /separation and /relocation.',
      },
      {
        title: 'Read **Kept’s story**',
        surface: 'website',
        path: 'wearekept.co.uk/about',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'We don’t just care about homes.' },
          {
            kind: 'text',
            text: 'Software does the maths. A person makes the promise.',
          },
        ],
        result:
          'The homepage link "Read Kept’s story here" lands here. "Legally binding" and "indicative" are gone from every seller page.',
      },
    ],
  },

  '2026-08-21-prime-scout-thesis': {
    area: 'Scout',
    who: 'Sam sets the areas; Sam and Ant read the leads',
    value:
      'The scout now flags where **the money is**: a house priced under its own street and needing work. Before this, prime almost never fired, so good stock was buried as volume.',
    prs: [79, 80, 84],
    steps: [
      {
        title: 'Mark an area as **★ Prime focus**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Add an area' },
          {
            kind: 'input',
            label: 'Area',
            placeholder: 'e.g. Manchester · M14 · SK4 4QR',
          },
          { kind: 'text', text: 'Scan as:' },
          { kind: 'button', label: 'Volume', variant: 'outline' },
          {
            kind: 'button',
            label: '★ Prime focus',
            variant: 'primary',
            target: true,
          },
          { kind: 'button', label: '+ Add area', variant: 'primary' },
        ],
        result:
          'Prime areas are scanned on **every run**. For an area already listed, press **Make prime** on its row.',
      },
      {
        title: 'Spot the **opportunity** badge on Scout',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Probate'],
            badge: '★ Prime opportunity · 18% under street',
            tone: 'green',
            target: true,
          },
          {
            kind: 'row',
            cells: ['3 Example Close', 'Chain-free'],
            badge: '★ Prime — own book',
            tone: 'green',
          },
        ],
        result: 'Hover the badge to see why. Click to open the lead.',
      },
      {
        title: 'Read the evidence on the lead page',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/abc123',
        action: 'look',
        screen: [
          { kind: 'text', text: '★ Prime opportunity — the thesis holds' },
          { kind: 'text', text: '18% under the street average' },
          { kind: 'text', text: 'Listing says: needs modernisation' },
        ],
        result:
          'Your marked areas now count as prime, on top of the built-in London list. A person still decides.',
      },
    ],
  },

  '2026-08-04-receiverships-and-allsop': {
    area: 'Scout',
    who: 'Sam and Ant, reviewing leads and auctions',
    value:
      'Receivers **must sell, and fast**, so these sellers are motivated by law. Allsop added whole blocks and prime London lots the other houses do not carry.',
    prs: [73],
    steps: [
      {
        title: 'Find **receivership** leads on the Scout page',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          { kind: 'tabs', items: ['New', 'Shortlist', 'All'], active: 2 },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Example Lettings Ltd'],
            badge: 'gazette_receivership',
            tone: 'grey',
            target: true,
          },
          {
            kind: 'row',
            cells: ['22 Example Road', 'Sample Holdings Ltd'],
            badge: 'companies_house_charge',
            tone: 'grey',
          },
        ],
        result:
          'The address comes from the company’s charges at Companies House. Check it: it is read from loose text.',
      },
      {
        title: 'Look for **Allsop** lots on Auctions',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Coming up at auction' },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Block', 'allsop'],
          },
        ],
        result:
          'Allsop feeds the Monday scan. Its site returned an error on the 7 Dec scan, so expect few or no Allsop lots until that is fixed.',
      },
      {
        title: 'Before exchange: check the **receiver’s appointment**',
        surface: 'dashboard',
        nav: 'Strategy',
        path: '/strategy',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Proposals for review' },
          {
            kind: 'card',
            title: 'Two revenue streams: Volume sourcing + Prime principal',
          },
          {
            kind: 'button',
            label: 'Read proposal',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'An invalid appointment can void the sale. This is a **manual check** with your solicitor: it is not on the legal checklist.',
      },
    ],
  },

  '2026-08-04-two-track-prime-blocks': {
    area: 'Scout',
    who: 'Sam and Ant, every scout review',
    value:
      'Big homes and whole blocks are **a different business** from volume leads. They now skip the volume gate and get their own card, so they are not lost in the daily pile.',
    prs: [73],
    steps: [
      {
        title: 'Press the **Prime / Block** filter',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'tabs',
            items: ['New', 'Shortlist', 'Strong', 'Prime / Block', 'All'],
            active: 3,
            target: true,
          },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Block of 6 flats'],
            badge: '▦ Block / portfolio',
            tone: 'green',
          },
          {
            kind: 'row',
            cells: ['3 Example Close', 'Detached'],
            badge: '★ Prime — own book',
            tone: 'green',
          },
        ],
        result: 'Only prime and block leads show.',
      },
      {
        title: 'Open the **prime/block** card on Today',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Needs your decision' },
          {
            kind: 'row',
            cells: [
              '3 prime/block leads found — own-book candidates',
              'review leads',
            ],
            badge: 'high',
            tone: 'red',
            target: true,
          },
        ],
        result: 'One card a day, separate from the volume review pile.',
      },
      {
        title: 'The badge follows the lead onto its **deal**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/abc123',
        action: 'look',
        screen: [
          { kind: 'heading', text: '14 Sample Street' },
          { kind: 'badge', label: '★ Prime', tone: 'green' },
        ],
        result:
          'Ant: the buy-box questions wait in **Strategy**, under "Two revenue streams".',
      },
    ],
  },

  '2026-08-03-field-network-legal-works': {
    area: 'Pipeline',
    who: 'Sam and Ant run it; builders in the field network do the viewings',
    value:
      'Viewings, conveyancing and refurbs used to eat the week. Now a builder views for you, the legal steps track themselves, and a late solicitor gets a **nudge you approve**.',
    prs: [73],
    steps: [
      {
        title: 'Add a builder in **Field network**',
        surface: 'dashboard',
        nav: 'Field network',
        path: '/network',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'New field partner' },
          {
            kind: 'input',
            label: 'Name',
            value: 'Sample Builder',
            target: true,
          },
          { kind: 'input', label: 'Email', value: 'builder@example.co.uk' },
          {
            kind: 'input',
            label: 'Postcode areas (comma-separated outward codes)',
          },
          { kind: 'button', label: 'Add partner', variant: 'primary' },
        ],
        result: 'They join the roster. No account needed for them.',
      },
      {
        title: 'On a deal, press **Assign viewing**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/abc123',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Viewings' },
          { kind: 'input', label: 'Partner', value: 'Sample Builder' },
          {
            kind: 'button',
            label: 'Assign & send link',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'The builder gets a private link to a report form.',
      },
      {
        title: 'The builder sends the report from their phone',
        surface: 'phone',
        path: 'wearekept.co.uk/viewing',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Photos' },
          {
            kind: 'input',
            label: 'Rough refurb cost (optional)',
            value: '15,000',
          },
          { kind: 'text', text: 'How keen is the seller?' },
          {
            kind: 'button',
            label: 'Send report',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'A high-priority card lands on **Today**: "Viewing report in". Their eyes, your judgement on the offer.',
      },
      {
        title: 'Tick the **Legal Progress** steps',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/abc123',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Legal Progress 3/12' },
          {
            kind: 'checkbox',
            label: 'Instruct panel solicitor',
            checked: true,
          },
          {
            kind: 'checkbox',
            label: 'Searches ordered (day one, not week three)',
            target: true,
          },
          { kind: 'button', label: 'Add panel firm', variant: 'outline' },
        ],
        result:
          'The checklist starts when the deal goes under offer. A weekday chaser drafts a nudge for late steps; it waits for you to **Send to solicitor**.',
      },
      {
        title: 'Once it is ours, open a **refurb project**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/abc123',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Works / Refurb' },
          { kind: 'input', label: 'Budget', value: '20,000' },
          { kind: 'input', label: 'Target finish' },
          {
            kind: 'button',
            label: 'Open refurb project',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'Add one work order per trade. Budget, quote and actual sit side by side, with late jobs flagged.',
      },
    ],
  },

  '2026-08-01-sell-page-shows-its-maths': {
    area: 'Website',
    who: 'Sellers and executors; Sam and Ant when checking the site',
    value:
      'Trust is the product. Sellers now land on the right page, can read **how their data is kept**, and see a real person behind the promise. The retired £1,000 walk-away cover can no longer turn up in an offer.',
    prs: [65],
    steps: [
      {
        title: 'Type the bare domain',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          {
            kind: 'heading',
            text: 'Selling your property shouldn’t be painful.',
          },
          { kind: 'button', label: 'Get started', variant: 'primary' },
        ],
        result:
          'The front door is the **seller page**, not the agent pitch. The "maths" section from this round was removed on 18 Aug: no figure is shown on screen.',
      },
      {
        title: 'Read the **privacy notice**',
        surface: 'website',
        path: 'wearekept.co.uk/legal/privacy',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Privacy notice' },
          { kind: 'heading', text: 'What we hold, and for how long.' },
          { kind: 'text', text: 'Only what an offer actually requires.' },
        ],
        result: 'The ICO claim on the site now has a page to back it up.',
      },
      {
        title: 'See **Anthony** on Kept’s story',
        surface: 'website',
        path: 'wearekept.co.uk/about',
        action: 'look',
        screen: [
          {
            kind: 'heading',
            text: 'Software does the maths. A person makes the promise.',
          },
          {
            kind: 'text',
            text: 'Write to us and it’s Anthony who reads it.',
          },
        ],
        result:
          'The photo moved here from /sell. The executor guide became the /probate page on 22 Aug. The agent pages are hidden since 11 Oct.',
      },
    ],
  },
};

/**
 * Changes from 2026-08 that never had a What's New popup: whole entries.
 * Newest first.
 */
export const EXTRA: ChangelogEntry[] = [
  {
    id: '2026-08-22-under-the-hood',
    date: '2026-08-22',
    emoji: '🔧',
    title: 'Under the hood: August fixes',
    intro:
      'Two fixes you would only notice if they broke. One of them did, for part of 22 Aug.',
    bullets: [
      {
        emoji: '🚑',
        text: '**Database outage fixed (22 Aug).** A build made on a Windows laptop was reused for the live site, so every database call failed. Each build now carries the Linux engine, and that step is never reused again.',
      },
      {
        emoji: '🧹',
        text: '**A broken robot removed.** A leftover template job ran on every code change and failed every time. It is gone; nothing it did was used.',
      },
    ],
    area: 'Behind the scenes',
    who: 'Nobody day to day',
    value:
      'The 22 Aug outage stopped the website and dashboard reading the database. The guard means the same mistake **cannot take the site down again**.',
    prs: [75, 86],
    steps: [
      {
        title: 'Nothing to do: pages load as normal',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Good morning.' },
          { kind: 'text', text: '3 decisions waiting on you.' },
        ],
        result:
          'If Today ever shows an error on every page at once, tell Sam: it is usually a deploy, not your data.',
      },
    ],
  },

  {
    id: '2026-08-20-area-add-truth',
    date: '2026-08-20',
    emoji: '🧭',
    title: 'Adding a scout area now tells the truth',
    intro:
      'Add an area that does not exist and you are told straight away. No more "added" for an area that could never return a lead.',
    bullets: [
      {
        emoji: '🚫',
        text: 'No more guessed postcodes. An unknown district is looked up for real, or **refused with the reason**.',
      },
      {
        emoji: '📣',
        text: 'A failed check shows the real error, not "try widening the radius".',
      },
      {
        emoji: '🩹',
        text: '**30 dead seed postcodes** found and replaced, so towns like Bolton and Coventry are scanned again.',
      },
      {
        emoji: '🔁',
        text: 'Each run now clears an old error once an area works again.',
      },
    ],
    cta: { label: 'Open Scouting', href: '/settings/scouting' },
    area: 'Scout',
    who: 'Sam, when adding or checking areas',
    value:
      'A guessed postcode meant **paid scans that found nothing**, and nobody knew. Now a bad area is stopped at the door, so every credit is spent on a real place.',
    prs: [82],
    steps: [
      {
        title: 'Type an area and press **+ Add area**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Add an area' },
          {
            kind: 'input',
            label: 'Area',
            placeholder: 'e.g. Manchester · M14 · SK4 4QR',
            value: 'ZZ99',
            target: true,
          },
          { kind: 'button', label: '+ Add area', variant: 'primary' },
        ],
        result: 'The area is checked against real postcodes first.',
      },
      {
        title: 'Read the message',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'look',
        screen: [
          {
            kind: 'badge',
            label:
              '"ZZ99" is not a UK postcode district we can find. Check the code, or try a full postcode inside it.',
            tone: 'red',
          },
        ],
        result:
          'Nothing is saved. A real district is added with a real seed postcode.',
      },
    ],
  },

  {
    id: '2026-08-19-site-design-rounds',
    date: '2026-08-19',
    emoji: '🎨',
    title: 'The seller site stopped looking like a template',
    intro:
      'Three design rounds on the public site in August. All of them led to the homepage that went live on 22 Aug.',
    bullets: [
      {
        emoji: '🔤',
        text: '5 Aug: new body type, a calmer headline, and the italics habit cut back. The offer form became a document to fill in, not a chatbot.',
      },
      {
        emoji: '📄',
        text: '8 Aug: the "desk" look. Sections sit like sheets of paper, and the corner logo is just the wordmark.',
      },
      {
        emoji: '🖼️',
        text: '19 Aug: the first screen holds everything that earns the click. One button label everywhere, and a trust row: no fees, no obligation.',
      },
      {
        emoji: '🏡',
        text: 'The 22 Aug homepage replaced these heroes. The agent pages from these rounds are hidden since 11 Oct.',
      },
    ],
    area: 'Website',
    who: 'Sellers',
    value:
      'A site that looks generic reads as untrustworthy to a seller at a hard moment. These rounds moved it to **our own look**, ahead of paid ads.',
    prs: [74, 76, 81],
    steps: [
      {
        title: 'See the result on the homepage',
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
            text: 'Property Redress Scheme · HMRC AML supervised · No fees to you',
          },
        ],
        result:
          'Today’s page is the 22 Aug design. These rounds set its type, its paper look and its trust row.',
      },
    ],
  },

  {
    id: '2026-08-18-seller-site-own-voice',
    date: '2026-08-18',
    emoji: '🗣️',
    title: 'No price on screen: the seller site in our own voice',
    intro:
      'From the founders’ meeting: the site talked like an accountant. It was rewritten, and it no longer shows a seller any figure.',
    bullets: [
      {
        emoji: '🙈',
        text: '**No figure on screen**, anywhere. A person reviews every offer and sends it by email.',
      },
      {
        emoji: '🧾',
        text: 'The offer-maths breakdown is gone. "No renegotiation" took its place, with the three exceptions in full.',
      },
      {
        emoji: '⚖️',
        text: 'Honest small print: you pay your own solicitor, we pay ours. "Legally binding" became "binding on Kept".',
      },
      {
        emoji: '🕊️',
        text: 'The probate page talks about closure, not deadlines. Tax questions go to a solicitor.',
      },
    ],
    area: 'Website',
    who: 'Sellers; Ant reviews every offer before it goes out',
    value:
      'A number shown before anyone has seen the house can be **wrong, and then it is a broken promise**. Now every figure is checked by a person first.',
    prs: [77],
    steps: [
      {
        title: 'Fill in the form as a seller would',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'type',
        screen: [
          {
            kind: 'input',
            label: 'One of five · start with the address',
            placeholder: 'House number and postcode',
            value: '14 Sample Street',
            target: true,
          },
          { kind: 'button', label: 'Continue →', variant: 'primary' },
        ],
        result: 'The seller answers a few short questions.',
      },
      {
        title: 'See what the seller sees at the end',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Enquiry received' },
          { kind: 'heading', text: 'Thank you. We will be in touch.' },
          {
            kind: 'text',
            text: 'No figure until we’ve stood in the house; once we have, your written offer follows within two working days.',
          },
        ],
        result:
          'No price. The quote is still worked out and stored for you. The reply promise is now 24 hours (since 18 Oct).',
      },
    ],
  },

  {
    id: '2026-08-18-probate-admin-scoring',
    date: '2026-08-18',
    emoji: '⚖️',
    title: 'Fairer scores: intestate estates up, pubs and shops down',
    intro:
      'Two scoring mistakes fixed. One buried some of our best leads; the other let shops take paid slots.',
    bullets: [
      {
        emoji: '📈',
        text: '**Letters of administration** (no will) now score with probate, plus their small bonus. Before, they scored as one of the weakest signals.',
      },
      {
        emoji: '🍺',
        text: '**Pubs, shops and offices** are pushed down, not hidden. You still see them, badged.',
      },
      {
        emoji: '🎛️',
        text: 'Both are settings in the scorer, so they can be changed without code.',
      },
    ],
    area: 'Scout',
    who: 'Sam and Ant, reading scores',
    value:
      'Paid enrichment slots now go to **homes we can buy**. An intestate estate was 16 points short; that gap is closed.',
    prs: [43],
    steps: [
      {
        title: 'Open a lead and read **Score breakdown**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/abc123',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Score breakdown' },
          { kind: 'text', text: 'What pulled it down' },
          {
            kind: 'row',
            cells: ['Commercial premises (not a standard residential deal)'],
            badge: '-12',
            tone: 'red',
          },
        ],
        result:
          'The reason a shop ranked low is named, so you can still pick it if you want.',
      },
    ],
  },

  {
    id: '2026-08-17-clear-inbox',
    date: '2026-08-17',
    emoji: '🧺',
    title: 'Clear inbox: empty the New pile in one go',
    intro:
      'A long New list you will never read can now be cleared, without marking any lead as a "no".',
    bullets: [
      {
        emoji: '🗑️',
        text: 'Removes untriaged leads only. Shortlisted, watched, passed and moved leads stay.',
      },
      {
        emoji: '♻️',
        text: 'Nothing counts against them. If the scout finds a home again and it still looks good, it **comes back fresh**.',
      },
      {
        emoji: '✅',
        text: 'Closes the old "review leads" card on Today too.',
      },
    ],
    cta: { label: 'Open Scout', href: '/leads' },
    area: 'Scout',
    who: 'Sam or Ant, after a scout run',
    value:
      'Marking leads "passed" just to tidy up would teach the scorer the wrong lesson. This **clears the pile without skewing the scores**.',
    prs: [78],
    steps: [
      {
        title: 'On **Scout**, stay on **New** and press **Clear inbox**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'tabs',
            items: ['New', 'Shortlist', 'Needs triage'],
            active: 0,
          },
          { kind: 'text', text: 'Showing 1–25 of 48 leads' },
          {
            kind: 'button',
            label: 'Clear inbox',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'A box asks you to confirm.',
      },
      {
        title: 'Confirm with **Clear inbox**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Clear 48 new leads?' },
          {
            kind: 'text',
            text: 'None of them get marked passed, so it doesn’t count against them.',
          },
          { kind: 'button', label: 'Cancel', variant: 'outline' },
          {
            kind: 'button',
            label: 'Clear inbox',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'The New list is empty. Everything you already decided on stays.',
      },
    ],
  },

  {
    id: '2026-08-02-launch-hardening',
    date: '2026-08-02',
    emoji: '🛡️',
    title: 'Safe for paid ads: honest emails, bot limits, tighter locks',
    intro:
      'Before paying for clicks, we checked what an ad campaign would expose. Emails and forms were brought into line.',
    bullets: [
      {
        emoji: '✉️',
        text: 'Seller emails no longer show the offer as a **% of our valuation**, and no longer promise a faster price than the site.',
      },
      {
        emoji: '🏷️',
        text: 'The old Bellwoods Lane letterheads are gone from emails and pages. Everything says **Kept**.',
      },
      {
        emoji: '🤖',
        text: 'Forms now limit repeat requests, so **bots cannot run up our costs** or flood a seller’s inbox.',
      },
      {
        emoji: '🔒',
        text: 'Login links, keys and the probate PDF reader were locked down against misuse.',
      },
    ],
    area: 'Website',
    who: 'Sellers see the emails; nobody needs to do anything',
    value:
      'An email that disagrees with the website is a **compliance risk**. Bots on paid ads cost real money. Both were closed before launch.',
    prs: [46],
    steps: [
      {
        title: 'Nothing to do: the emails now match the site',
        surface: 'gmail',
        path: 'mail.google.com',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Welcome to Kept' },
          { kind: 'text', text: '14 Sample Street' },
          {
            kind: 'text',
            text: 'Property Redress Scheme (PRS) · HMRC AML supervised',
          },
        ],
        result:
          'Kept branding, no percentage. The promise wording was updated again on 22 Aug (two working days after viewing).',
      },
    ],
  },
  {
    id: '2026-08-01-legal-entity-name',
    date: '2026-08-01',
    emoji: '🏛️',
    title: 'Offers now name the real company behind Kept',
    intro:
      'Kept is a trading name. Binding paperwork now names the registered company, so an offer binds a real business.',
    bullets: [
      {
        emoji: '📄',
        text: 'The **offer PDF** prints the registered company, its number, and "(trading as Kept)".',
      },
      {
        emoji: '⚖️',
        text: 'The **regulatory disclosure** page shows the company number and registered office. It used to say "pending".',
      },
      {
        emoji: '✉️',
        text: 'The last old "Bellwoods Lane" wording in seller update emails now comes from one brand setting.',
      },
    ],
    area: 'Website',
    who: 'Sellers and their solicitors read it; nobody needs to do anything',
    value:
      'An offer from a trading name alone may **not bind anyone**. Naming the registered company keeps our binding promise real, and the disclosure page complete.',
    prs: [44],
    steps: [
      {
        title: 'Check the **regulatory disclosure** page',
        surface: 'website',
        path: 'wearekept.co.uk/legal/fca-disclosure',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Regulatory disclosure' },
          { kind: 'heading', text: 'Where we stand, written plainly.' },
          {
            kind: 'text',
            text: 'Bellwoods Lane Ventures Ltd (trading as Kept)',
          },
        ],
        result: 'The same name and company number print on every offer PDF.',
      },
    ],
  },
];
