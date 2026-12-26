import type { ChangeGuide, ChangelogEntry } from './types';

/**
 * Guides for changes shipped in 2026-10, keyed by their What's New id
 * (lib/whats-new.ts). Newest first.
 *
 * Three What's New entries shipped on 3 Oct 2026 but carry September ids
 * (2026-09-17-guides-pipeline #119, 2026-09-17-marketer-kept-voice #117,
 * 2026-09-17-propertydata-signals-live #126). Their guides live in the
 * September file, keyed by id.
 */
export const GUIDES: Record<string, ChangeGuide> = {
  '2026-10-24-ad-tracking': {
    area: 'Marketing',
    who: 'Your ads person sets up the conversions; Sam and Ant read the results',
    value:
      'Google and Meta learn which clicks become **real sellers**, so the ad money goes on people like them. Private links never reach the ad tools.',
    prs: [150],
    steps: [
      {
        title: 'A visitor sees the **cookie choice**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Cookies: your choice' },
          {
            kind: 'text',
            text: 'If you send us a form, the advertising tools also get a scrambled copy of your contact details.',
            target: true,
          },
          { kind: 'button', label: 'Accept all', variant: 'primary' },
          { kind: 'button', label: 'Reject all', variant: 'outline' },
          { kind: 'button', label: 'Choose', variant: 'outline' },
        ],
        result:
          'Nothing loads before a yes. The banner names the **matching** up front, and everyone was asked again.',
      },
      {
        title: 'Every **form step** is an event',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'type',
        screen: [
          {
            kind: 'input',
            label: 'House number and postcode',
            placeholder: 'House number and postcode',
            value: '14 Sample Street, AB1 2CD',
            target: true,
          },
          { kind: 'button', label: 'Continue →', variant: 'primary' },
        ],
        result:
          'Each **Continue** goes to Google and Meta. The situation pages’ forms send their own steps too.',
      },
      {
        title: 'A sent form fires **generate_lead**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          { kind: 'input', label: 'Your name', value: 'Sample Seller' },
          {
            kind: 'input',
            label: 'Email, where the written offer goes',
            value: 'seller@example.com',
          },
          {
            kind: 'button',
            label: 'Send to Kept →',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'Google gets **generate_lead**, Meta gets **Lead**. With advertising consent it carries a **hashed** email, phone and name, scrambled in the browser.',
      },
      {
        title: 'Private pages count under a **stand-in link**',
        surface: 'website',
        path: 'wearekept.co.uk/journey/offer-letter',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Offer letter' },
          {
            kind: 'badge',
            label: 'Ad tools see /journey/offer-letter',
            tone: 'green',
            target: true,
          },
          { kind: 'badge', label: 'Never the private link', tone: 'grey' },
        ],
        result:
          'Offer letter, deal timeline, viewing booking and save-the-sale count for audiences. Investor, portal and Keyhole pages stay out.',
      },
    ],
  },

  '2026-10-21-backtest-floor-area': {
    area: 'Valuation',
    who: 'Sam and Ant, once a month after the accuracy check (28th)',
    value:
      'Shows whether sizing homes from **their own EPC** brings valuations closer to real sale prices. That reading is the evidence any future method change needs.',
    prs: [144],
    steps: [
      {
        title: 'Open **Valuation accuracy**',
        surface: 'dashboard',
        nav: 'Valuation accuracy',
        path: '/appraisals/backtest',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Is the valuation engine any good?' },
          { kind: 'stat', label: 'Matched sales', value: '120' },
          { kind: 'stat', label: 'Median error', value: '12%' },
        ],
        result: 'Scroll down to the segment tables.',
      },
      {
        title: 'Read **By where the floor area came from**',
        surface: 'dashboard',
        nav: 'Valuation accuracy',
        path: '/appraisals/backtest',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'By where the floor area came from' },
          {
            kind: 'row',
            cells: ['Own EPC (by UPRN)', '64 · too few', '11%'],
            tone: 'grey',
            target: true,
          },
          {
            kind: 'row',
            cells: ['Address match', '38 · too few', '14%'],
            tone: 'grey',
          },
          {
            kind: 'row',
            cells: ['No size', '18 · too few', '19%'],
            tone: 'grey',
          },
          {
            kind: 'text',
            text: 'Own-EPC sizing started 18 Oct 2026. Read a segment only once it has about 100 sales.',
          },
        ],
        result:
          'Any row **under 100 sales** is greyed out and says **too few**. Compare **Own EPC** with **Address match** once both are big enough.',
      },
    ],
  },

  '2026-10-21-provider-health': {
    area: 'Behind the scenes',
    who: 'Sam, when a card appears; nobody otherwise',
    value:
      'A dead data key once went unnoticed and quietly weakened **every UPRN match**. Now a dead key costs one morning, not weeks.',
    prs: [137],
    steps: [
      {
        title: 'A red card appears on **Home**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'When you have time' },
          {
            kind: 'row',
            cells: ['PropertyData is failing: check PROPERTYDATA_API_KEY'],
            target: true,
          },
        ],
        result:
          'The check runs **every morning at 06:45**: EPC, PropertyData and its UPRN lookup. The card shows the exact error.',
      },
      {
        title: 'Fix the key, then let the card **close itself**',
        surface: 'dashboard',
        path: '/actions',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Action Centre' },
          {
            kind: 'card',
            title: 'PropertyData is failing: check PROPERTYDATA_API_KEY',
            text: 'Fix: check PROPERTYDATA_API_KEY in Vercel (bellwood-api), then redeploy. This card closes itself once the next check passes.',
            target: true,
          },
          { kind: 'button', label: 'Dismiss', variant: 'outline' },
          { kind: 'button', label: 'Done', variant: 'primary' },
        ],
        result:
          'Fixed? It closes after the next passing check. Closed by hand? It stays closed until the key fails again.',
      },
    ],
  },

  '2026-10-18-avm-own-certificate': {
    area: 'Valuation',
    who: 'Sam and Ant, reading a lead’s valuation',
    value:
      'A wrong size moves the value, and the offer with it. Measured first on 65 leads: the old match used a **neighbour’s** certificate for some homes, and the fix moved **7 valuations by over 5%**, both up and down.',
    prs: [142],
    steps: [
      {
        title: 'Open a lead in **Scout**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'tabs',
            items: ['New', 'Shortlist', 'Needs triage'],
            active: 1,
          },
          {
            kind: 'row',
            cells: ['Flat 5, 14 Sample Street', 'Flat · 2 bed'],
            badge: 'Shortlisted',
            tone: 'green',
            target: true,
          },
        ],
        result: 'The lead page opens.',
      },
      {
        title: 'Check the **Floor area** label',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample-lead',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: 'Floor area: 581 sqft (54 m² · EPC, this home’s own certificate)',
            target: true,
          },
        ],
        result:
          '**This home’s own certificate** means the size came from its own EPC, found by its UPRN. No UPRN? A strict address match is used, or no size at all.',
      },
      {
        title: 'Older lead? Press **↻ Re-appraise**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample-lead',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Deal decision' },
          {
            kind: 'button',
            label: '↻ Re-appraise',
            variant: 'outline',
            target: true,
          },
          { kind: 'button', label: 'Move to pipeline →', variant: 'primary' },
        ],
        result:
          'The new valuation uses the own-certificate size. The **Valuation accuracy** page tracks whether it lands closer.',
      },
    ],
  },

  '2026-10-18-pin-the-home': {
    area: 'Scout',
    who: 'Sam or Ant, when shortlisting a lead',
    value:
      'Many listings never give a house number (109 of 196 leads in October). Without the exact home there is no UPRN and no own-EPC size, so the valuation is weaker. **A minute of pinning fixes that.**',
    prs: [136, 138, 139, 140, 141],
    steps: [
      {
        title: 'Open a lead from your **Shortlist**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'tabs',
            items: ['New', 'Shortlist', 'Needs triage'],
            active: 1,
          },
          {
            kind: 'row',
            cells: ['Sample Road, Exampletown', 'House · 3 bed'],
            badge: 'Shortlisted',
            tone: 'green',
            target: true,
          },
        ],
        result:
          'Rightmove listings were already checked for you straight after the scout run. This one still needs a person.',
      },
      {
        title: 'Find **Which home is this?** and load the homes',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample-lead',
        action: 'click',
        screen: [
          { kind: 'heading', text: '📍 Which home is this?' },
          {
            kind: 'text',
            text: 'The listing doesn’t give a house number, so we can’t link it to the right records.',
          },
          { kind: 'button', label: 'Open the listing ↗', variant: 'outline' },
          {
            kind: 'button',
            label: 'Show the homes in AB1 2CD',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'Open the listing first to see the photos. The homes load only when you click.',
      },
      {
        title: 'Search for the home',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample-lead',
        action: 'type',
        screen: [
          {
            kind: 'input',
            label: 'Find it (24 homes in AB1 2CD)',
            placeholder: 'House number, flat or building name',
            value: '14',
            target: true,
          },
          {
            kind: 'row',
            cells: ['14 Sample Road'],
            badge: 'Listing points here',
            tone: 'green',
          },
          { kind: 'row', cells: ['14A Sample Road', 'on EPC register'] },
        ],
        result: 'Tap the home that matches the listing.',
      },
      {
        title: 'Press **Yes, pin it**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample-lead',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Pin 14 Sample Road as this lead’s home?' },
          {
            kind: 'button',
            label: 'Yes, pin it',
            variant: 'primary',
            target: true,
          },
          { kind: 'button', label: 'Cancel', variant: 'outline' },
        ],
        result:
          'It says **Pinned**. The lead keeps that UPRN, and so does its deal later.',
      },
    ],
  },

  '2026-10-17-deal-property-types': {
    area: 'Pipeline',
    who: 'Sam and Ant, moving leads into the pipeline and checking offers',
    value:
      'Converted deals were labelled "probate" and valued as **terraced houses**. A flat priced as a house means a wrong offer. Now the real type carries across, and a guess is flagged before you use it.',
    prs: [135],
    steps: [
      {
        title: 'On a lead, press **Move to pipeline →**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample-lead',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Flat 5, 14 Sample Street' },
          { kind: 'text', text: 'Flat · 2 bed' },
          {
            kind: 'button',
            label: 'Move to pipeline →',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'The deal keeps the lead’s **real type**, bedrooms and UPRN.',
      },
      {
        title: 'Look for **type unknown** on the deal',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/sample-deal',
        action: 'look',
        screen: [
          { kind: 'heading', text: '22 Example Road' },
          { kind: 'text', text: 'AB1 2CD' },
          { kind: 'badge', label: 'type unknown', tone: 'amber', target: true },
        ],
        result:
          'Amber **type unknown** means we do not know it. Valuations on that deal assume terraced.',
      },
      {
        title: 'Run the offer and read the warning',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/sample-deal',
        action: 'click',
        screen: [
          {
            kind: 'button',
            label: 'Generate suggested offer',
            variant: 'primary',
            target: true,
          },
          {
            kind: 'card',
            title: 'Offer generated',
            text: 'The property type is unknown so it was valued as terraced. Check the type before using this offer.',
          },
        ],
        result:
          'The same note goes on the deal activity and the approve-offer card. **Fix the type first.**',
      },
    ],
  },

  '2026-10-11-investor-packs': {
    area: 'Pipeline',
    who: 'Sam or Ant, once a price is agreed with a seller',
    value:
      'Earn a **fee on deals we do not buy** ourselves. Investors see one fixed price, never the seller’s price or our fee, and every interest lands as a card.',
    prs: [130],
    steps: [
      {
        title: 'On the deal, open **Investment pack**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/sample-deal',
        action: 'click',
        screen: [
          {
            kind: 'card',
            title: 'Investment pack',
            text: 'Back-to-back: offer this deal to your investors at a fixed price.',
          },
          {
            kind: 'button',
            label: 'Build pack',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'The pack editor opens.',
      },
      {
        title: 'Type the **seller price** and **our fee**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/sample-deal',
        action: 'type',
        screen: [
          {
            kind: 'input',
            label: 'Agreed with seller (£)',
            value: '185000',
            target: true,
          },
          { kind: 'input', label: 'Our fee (£)', value: '10000' },
          { kind: 'stat', label: 'Price to investors', value: '£195,000' },
          {
            kind: 'text',
            text: 'Investors only ever see the price to investors. The seller price and fee stay private.',
          },
        ],
        result: 'The investor price is worked out for you.',
      },
      {
        title: 'Press **Draft with AI**, then edit',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/sample-deal',
        action: 'click',
        screen: [
          {
            kind: 'button',
            label: 'Draft with AI',
            variant: 'outline',
            target: true,
          },
          {
            kind: 'input',
            label: 'Headline',
            placeholder:
              'Headline, e.g. Three-bed terrace in NG7, below market value',
          },
        ],
        result:
          'Edit the words. Add photos, renders and a floor plan. **Preview as investor** shows their page.',
      },
      {
        title: 'Press **Send to investors**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/sample-deal',
        action: 'click',
        screen: [
          { kind: 'button', label: 'Save', variant: 'primary' },
          { kind: 'button', label: 'Preview as investor', variant: 'outline' },
          {
            kind: 'button',
            label: 'Send to investors',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'A check asks first: **Yes, send**. Each investor gets their own link. Interest closes in **two weeks**.',
      },
      {
        title: 'Interest lands on **Home**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'When you have time' },
          {
            kind: 'row',
            cells: ['Investor interest: Example Investor on AB1 2CD'],
            target: true,
          },
        ],
        result:
          'One card per investor per deal. Packs are listed on **Investors**. Close or withdraw a pack from the deal.',
      },
    ],
  },

  '2026-10-11-ai-slow-not-silent': {
    area: 'Marketing',
    who: 'Sam and Ant, in the Action Centre and Marketing',
    value:
      'Long writing jobs were cutting out and leaving **nothing**. Now the weekly guide, LinkedIn topics, ad copy and the founder desk get the time they need, so the drafts actually arrive.',
    prs: [131],
    steps: [
      {
        title: 'Open the **Action Centre**',
        surface: 'dashboard',
        path: '/actions',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Action Centre' },
          { kind: 'stat', label: 'Pending', value: '5' },
          {
            kind: 'card',
            title: 'Suggested #1',
            text: 'Call the seller at 14 Sample Street to book the viewing.',
            target: true,
          },
        ],
        result:
          'The founder desk is back: each action opens with a **suggested call**.',
      },
      {
        title: 'Check the drafts in **Marketing → Queue**',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/queue',
        action: 'look',
        screen: [
          {
            kind: 'tabs',
            items: ['Queue', 'Guides', 'Calendar', 'Performance'],
            active: 0,
          },
          {
            kind: 'row',
            cells: [
              'This week’s guide: What happens after probate is granted?',
            ],
            target: true,
          },
          {
            kind: 'row',
            cells: ['Approve LinkedIn topics for week of 12 Oct (5 angles)'],
          },
        ],
        result:
          'Drafts take **minutes, not seconds**. A blank or broken answer now tries the next model.',
      },
    ],
  },

  '2026-10-10-draft-guide-now': {
    area: 'Marketing',
    who: 'Sam, when he wants this week’s guide now',
    value:
      'No week lost waiting for Saturday. If a draft fails, the **reason shows on the page**, not a blank error screen.',
    prs: [128, 129],
    steps: [
      {
        title: 'Open **Marketing → Guides**',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides',
        action: 'click',
        screen: [
          {
            kind: 'tabs',
            items: ['Queue', 'Guides', 'Calendar', 'Performance'],
            active: 1,
            target: true,
          },
        ],
        result: 'The list of guides opens.',
      },
      {
        title: 'Press **Draft a guide now**',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides',
        action: 'click',
        screen: [
          {
            kind: 'text',
            text: 'One guide is drafted every Saturday from the evergreen question list.',
          },
          {
            kind: 'button',
            label: 'Draft a guide now',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'It says **Drafting… (1–3 minutes)**. Stay on the page.',
      },
      {
        title: 'Read what happened',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: '✅ Draft ready',
            text: 'It is in the list below. Read it in the Queue, then press Publish.',
            target: true,
          },
          {
            kind: 'text',
            text: 'Or: ❌ No draft, with the exact reason.',
          },
        ],
        result: 'A failure shows its reason right here.',
      },
      {
        title: 'Open the guide and press **Publish**',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides/sample-guide',
        action: 'click',
        screen: [
          { kind: 'button', label: 'Read', variant: 'outline' },
          { kind: 'button', label: 'Edit', variant: 'outline' },
          { kind: 'button', label: 'Approve', variant: 'outline' },
          {
            kind: 'button',
            label: 'Publish',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'It asks first. Live at /guides within five minutes. **It never publishes itself.**',
      },
    ],
  },

  '2026-10-03-site-analytics': {
    area: 'Website',
    who: 'Sam and Ant, reading the numbers in PostHog',
    value:
      'Shows **where the offer form loses sellers**, so we fix the step that costs enquiries. No cookie and no IP stored, so the privacy notice still holds.',
    prs: [127],
    steps: [
      {
        title: 'Each form step is counted',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          {
            kind: 'input',
            label: 'House number and postcode',
            placeholder: 'House number and postcode',
            target: true,
          },
          { kind: 'button', label: 'Continue →', variant: 'primary' },
        ],
        result:
          'Started, each **Continue**, sent. Never a name, email, phone or street address.',
      },
      {
        title: 'Private pages stay private',
        surface: 'website',
        path: 'wearekept.co.uk/track/[private]',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Your sale' },
          {
            kind: 'badge',
            label: 'No page view sent',
            tone: 'green',
            target: true,
          },
        ],
        result:
          'Private links are cut before anything is sent, so no secret link leaves the site.',
      },
      {
        title: 'Read the funnel in **PostHog**',
        surface: 'website',
        path: 'app.posthog.com',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Sell form funnel' },
          { kind: 'row', cells: ['sell_form_started'] },
          { kind: 'row', cells: ['sell_form_step'], target: true },
          { kind: 'row', cells: ['sell_form_submitted'] },
        ],
        result:
          'The drop between steps is the number to watch. The PostHog key must be set on **bellwood-web** in Vercel, or nothing records.',
      },
    ],
  },

  '2026-10-03-avm-evidence-gate': {
    area: 'Valuation',
    who: 'Sam and Ant, before any offer',
    value:
      'A valuation with no sale behind it once priced a £750k semi at £345k. Now **no evidence means no number and no offer**, so we never offer off a placeholder.',
    prs: [121],
    steps: [
      {
        title: 'Open a lead in **Scout**',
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
            cells: ['22 Example Road', 'Semi · 3 bed'],
            target: true,
          },
        ],
        result: 'The lead page opens.',
      },
      {
        title: 'No sale found? It says **No valuation**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample-lead',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'No valuation — no sold evidence found.' },
          { kind: 'stat', label: 'Market value (AVM)', value: 'none' },
          { kind: 'stat', label: 'Our offer', value: 'blocked' },
          {
            kind: 'button',
            label: '↻ Re-appraise',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'Check the address and type, then **Re-appraise**. Still nothing? Value it by hand from the portals.',
      },
      {
        title: 'Read **where the number came from**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample-lead',
        action: 'look',
        screen: [
          { kind: 'stat', label: 'Confidence', value: 'Low' },
          { kind: 'badge', label: '0 sold comps', tone: 'red', target: true },
          {
            kind: 'card',
            title: '⚠ Sector-level evidence — nothing sold within half a mile.',
            text: 'Real, but wide: treat the number as a bracket and check the comps by hand.',
          },
        ],
        result:
          'Under **Confidence** you see the feed and comp count. Red **0 sold comps** on an old row means it was never a real valuation.',
      },
      {
        title: 'Check the **Verdict** labels',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample-lead',
        action: 'look',
        screen: [
          {
            kind: 'badge',
            label: 'Above modelled value — verify',
            tone: 'amber',
            target: true,
          },
          {
            kind: 'card',
            title: 'From the agent’s listing',
            text: 'The agent’s own words, not our assessment.',
          },
        ],
        result:
          'A low-confidence AVM says **verify** instead of ruling a lead out on its own.',
      },
    ],
  },

  '2026-10-01-kept-in-chatgpt': {
    area: 'AI assistants',
    who: 'Sellers asking ChatGPT or Claude; Sam and Ant see their enquiries',
    value:
      'Sellers get an honest, useful answer where they already ask, and a link to **our own form** when they want us. No Kept figure is ever shown. The same release stopped quote emails showing a figure before a person had sent the offer.',
    prs: [122],
    steps: [
      {
        title: 'A seller asks about an **inherited home**',
        surface: 'assistant',
        path: 'chatgpt.com',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: 'My dad left me his house. What do I do first?',
          },
          {
            kind: 'card',
            title: 'Plan for an inherited home',
            text: 'Dated steps from today, on the seller’s own figures.',
            target: true,
          },
        ],
        result:
          'The public plugin answers with **their** figures. It never values the home.',
      },
      {
        title: 'They **compare ways to sell**',
        surface: 'assistant',
        path: 'chatgpt.com',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: 'Compare ways to sell a home',
            text: 'Which routes finish by their date, and what they keep.',
            target: true,
          },
          {
            kind: 'text',
            text: 'When an estate agent is likely to get more, it says so.',
          },
        ],
        result:
          'Renovation budgets and public-record facts are there too. Six read-only tools in all.',
      },
      {
        title: 'Want Kept? They get **a link**',
        surface: 'assistant',
        path: 'chatgpt.com',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: 'Get a link to ask Kept for a written offer',
            text: 'Opens Kept’s own form. The seller fills it in.',
            target: true,
          },
        ],
        result:
          'Since 28 Nov the plugin **never takes their details**. It also works in Claude now.',
      },
      {
        title: 'Nothing to do in the Action Centre now',
        surface: 'dashboard',
        path: '/actions',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Action Centre' },
          {
            kind: 'text',
            text: 'No "via ChatGPT" cards for now. The Pro plugin for agents and investors is parked.',
            target: true,
          },
        ],
        result:
          'Pro was parked after the agent side of the site was hidden (11 Oct). Plugin enquiries arrive through the normal form.',
      },
    ],
  },
};

/**
 * Changes from 2026-10 that never had a What's New popup: whole entries.
 * Newest first.
 */
export const EXTRA: ChangelogEntry[] = [
  {
    id: '2026-10-24-deal-update-emails',
    date: '2026-10-24',
    emoji: '✉️',
    title: 'Seller emails now look and sound like Kept',
    intro:
      'The update emails sellers get now link to our own site and promise what the site promises.',
    bullets: [
      {
        emoji: '🔗',
        text: '**Timeline links** go to **wearekept.co.uk**, not an old test address.',
      },
      {
        emoji: '🏷️',
        text: '**Kept footer:** kept., the website and our email. The company name sits below as the legal line.',
      },
      {
        emoji: '⏰',
        text: '**Within 24 hours, Monday to Friday.** The "we have your details" note said "same working day". It now matches the site.',
      },
    ],
    area: 'Email & calendar',
    who: 'Sellers read them; nothing for you to do',
    value:
      'A link to an old address, or a promise the site does not make, costs a seller’s trust. Now every email matches the live site.',
    prs: [149],
    steps: [
      {
        title: 'The seller gets an update email',
        surface: 'gmail',
        path: 'Inbox',
        action: 'look',
        screen: [
          {
            kind: 'heading',
            text: 'Your cash offer is being prepared · 14 Sample Street',
          },
          {
            kind: 'text',
            text: 'Live timeline: wearekept.co.uk/track/…',
            target: true,
          },
          { kind: 'text', text: 'kept. · wearekept.co.uk' },
        ],
        result: 'The link opens their timeline on our own domain.',
      },
      {
        title: 'Their timeline says **24 hours**',
        surface: 'website',
        path: 'wearekept.co.uk/track/[private]',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: 'We have your details',
            text: 'A person reads every request and will be in touch within 24 hours, Monday to Friday, to arrange a viewing.',
            target: true,
          },
        ],
        result: 'No figure until we have seen the property.',
      },
    ],
  },
  {
    id: '2026-10-22-gtm-advertising-consent',
    date: '2026-10-22',
    emoji: '🍪',
    title: 'Ad tags load only after a yes to advertising',
    intro:
      'A live test found Meta firing for visitors who had only said yes to analytics. Fixed.',
    bullets: [
      {
        emoji: '🛑',
        text: '**Google Tag Manager** now loads only after **advertising** consent. It carries the Meta Pixel.',
      },
      {
        emoji: '🔄',
        text: '**Change of mind?** Turning advertising off reloads the page, so the tags really stop.',
      },
      {
        emoji: '🧹',
        text: '**Old ad cookies are cleared** when advertising is off.',
      },
      {
        emoji: '📜',
        text: '**Privacy notice v1.4** says so.',
      },
    ],
    area: 'Website',
    who: 'Website visitors; your ads person runs Tag Manager',
    value:
      'Firing ad tags without consent breaks UK cookie law and our own privacy notice. That is a **fine and a trust risk**, now closed.',
    prs: [147],
    steps: [
      {
        title: 'A visitor presses **Choose**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Cookies: your choice' },
          { kind: 'button', label: 'Accept all', variant: 'primary' },
          { kind: 'button', label: 'Reject all', variant: 'outline' },
          {
            kind: 'button',
            label: 'Choose',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'Two boxes appear, both unticked.',
      },
      {
        title: 'Analytics only, then **Save my choice**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          {
            kind: 'checkbox',
            label:
              'Analytics. Google Analytics counts visits so we can see which pages are useful.',
            checked: true,
          },
          {
            kind: 'checkbox',
            label:
              'Advertising. Google and Meta learn which of our adverts brought you here…',
            checked: false,
          },
          {
            kind: 'button',
            label: 'Save my choice',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'Tag Manager and Meta stay off.',
      },
      {
        title: 'Change it later from **Cookie settings**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Legal' },
          { kind: 'text', text: 'Privacy notice' },
          { kind: 'text', text: 'Regulatory status' },
          {
            kind: 'button',
            label: 'Cookie settings',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'The banner opens again. Turning advertising off reloads the page.',
      },
    ],
  },
  {
    id: '2026-10-21-seller-form-replies-fast',
    date: '2026-10-21',
    emoji: '⚡',
    title: 'The seller form replies straight away',
    intro:
      'A real seller waited about 26 seconds on "Sending…". Now the thank-you shows at once.',
    bullets: [
      {
        emoji: '⚡',
        text: '**Instant thank-you.** We save the enquiry and send the "we have your details" note first. The pricing runs in the background.',
      },
      {
        emoji: '🧾',
        text: '**Nothing lost.** If the background step fails, the enquiry is kept as a draft.',
      },
      {
        emoji: '📊',
        text: '**Market signals fixed.** A PropertyData call asked for too much at once and always failed. Valuations now get those signals.',
      },
      {
        emoji: '🔌',
        text: '**One dead call dropped.** It always failed and held up the seller.',
      },
    ],
    cta: { label: 'Open the Enquiry log', href: '/quotes' },
    area: 'Website',
    who: 'Sellers on the website; Sam and Ant see the enquiry',
    value:
      'A form that hangs at the last step loses sellers. The thank-you now shows at once, and valuations get market signals they were missing.',
    prs: [145],
    steps: [
      {
        title: 'The seller presses **Send to Kept**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          { kind: 'input', label: 'Your name', value: 'Sample Seller' },
          { kind: 'input', label: 'Phone', value: '07700 900000' },
          {
            kind: 'button',
            label: 'Send to Kept →',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'No long wait on **Sending…**.',
      },
      {
        title: 'The thank-you shows at once',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Enquiry received' },
          {
            kind: 'heading',
            text: 'Thank you. We will be in touch.',
            target: true,
          },
          {
            kind: 'text',
            text: 'One of us will come back to you within 24 hours, Monday to Friday.',
          },
        ],
        result:
          'No figure is shown. A person sends the offer after the viewing.',
      },
      {
        title: 'It lands in the **Enquiry log**',
        surface: 'dashboard',
        nav: 'Enquiry log',
        path: '/quotes',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Enquiry log' },
          {
            kind: 'row',
            cells: ['14 Sample Street, AB1 2CD', 'Sample Seller'],
            target: true,
          },
        ],
        result: 'Same as before. Only the seller’s wait has changed.',
      },
    ],
  },
  {
    id: '2026-10-18-site-copy-24-hours',
    date: '2026-10-18',
    emoji: '📝',
    title: 'Site copy: 1 in 4, and a reply within 24 hours',
    intro: 'Founder notes from 18 Oct, now on wearekept.co.uk.',
    bullets: [
      {
        emoji: '📉',
        text: '**Fall-throughs: about 1 in 4.** "Roughly a quarter" of agreed sales never complete.',
      },
      {
        emoji: '⏰',
        text: '**"Within 24 hours"** replaces "same day" everywhere on the site.',
      },
      {
        emoji: '🔗',
        text: '**The six situation boxes** on /sell now open their own pages.',
      },
      {
        emoji: '✂️',
        text: '**What we won’t buy** drops the price bands, so it no longer caps what we buy.',
      },
    ],
    area: 'Website',
    who: 'Sellers on the website; anyone writing new copy checks it first',
    value:
      'The site now promises a reply time we can always keep. Each seller gets one click to the page for their situation.',
    prs: [143],
    steps: [
      {
        title: 'See the new figures on **/sell**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          {
            kind: 'stat',
            label: 'agreed sales collapse',
            value: '~1 in 4',
            target: true,
          },
          { kind: 'stat', label: 'You get in touch', value: 'Within 24 hours' },
        ],
        result:
          'The plugin and the docs repeat these words, so they were changed together.',
      },
      {
        title: 'Click a **situation box**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          {
            kind: 'card',
            title: 'You’re the executor of an estate',
            target: true,
          },
          { kind: 'card', title: 'Your buyer pulled out' },
          { kind: 'card', title: 'You need a clean break' },
        ],
        result: 'Each box opens its own page, here **/probate**.',
      },
    ],
  },
  {
    id: '2026-10-11-one-mailbox',
    date: '2026-10-11',
    emoji: '📮',
    title: 'One email address for everything',
    intro:
      'hello@ and deals@ never existed, and the old Bellwood addresses are retired. Everything now points at Sam’s Kept mailbox.',
    bullets: [
      {
        emoji: '🌐',
        text: '**Every address on the site** is the one live Kept mailbox.',
      },
      {
        emoji: '🔔',
        text: '**Alerts and seller emails** use it too, including the signed-offer return address.',
      },
      {
        emoji: '🗑️',
        text: '**Old Bellwood addresses** are gone from the site and the emails.',
      },
    ],
    area: 'Website',
    who: 'Sam reads the mailbox; sellers and agents write to it',
    value:
      'An email to an address that does not exist is a **lost enquiry**. Now every reply lands in one mailbox a person reads.',
    prs: [134],
    steps: [
      {
        title: 'Any contact link goes to **one mailbox**',
        surface: 'website',
        path: 'wearekept.co.uk/why-we-wont-buy-any-home',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'What we won’t buy' },
          {
            kind: 'card',
            title: 'Every email address on the site',
            text: 'Now the one live Kept mailbox. The hello@, deals@ and Bellwood addresses are gone.',
            target: true,
          },
        ],
        result: 'Nothing to do. Just keep an eye on that one inbox.',
      },
    ],
  },
  {
    id: '2026-10-11-agent-side-hidden',
    date: '2026-10-11',
    emoji: '🙈',
    title: 'Agent pages hidden from the public site, for now',
    intro:
      'Founder decision, 11 Oct: the site speaks to sellers only until the agent offer is ready.',
    bullets: [
      {
        emoji: '🚫',
        text: '**Hidden:** For agents, Save a sale, partner sign-up and the methodology page. They show "not found".',
      },
      {
        emoji: '🔗',
        text: '**Every link is gone:** header, footer, sitemap, /sell, About and the situation pages.',
      },
      {
        emoji: '🔀',
        text: '**Chain-break sellers** on What we won’t buy now go to /chain-break, not the agent form.',
      },
      {
        emoji: '🤝',
        text: '**Existing partners keep** their sign-in, portal and referral links.',
      },
    ],
    area: 'Website',
    who: 'Sellers on the website; existing partner agents',
    value:
      'One clear audience on the site. No half-ready agent offer in front of agents, and no methodology claim we are not publishing.',
    prs: [132],
    steps: [
      {
        title: 'The footer shows **sellers’ pages only**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Sellers' },
          { kind: 'text', text: 'Sell your home' },
          { kind: 'text', text: 'Probate guide' },
          { kind: 'text', text: 'Chain break' },
          {
            kind: 'badge',
            label: 'No "For agents" link',
            tone: 'grey',
            target: true,
          },
        ],
        result:
          'Still hidden today. Bringing it back is one switch, and a founder decision. The Pro plugin is parked for the same reason.',
      },
    ],
  },
  {
    id: '2026-10-11-under-the-hood',
    date: '2026-10-11',
    emoji: '🔧',
    title: 'Under the hood: October fixes',
    intro: 'Quiet fixes that make other things work. Nothing new to learn.',
    bullets: [
      {
        emoji: '🤖',
        text: '**AI drafts are back.** A prompt-format bug kept the marketer and the morning briefing silent from 12 Sep to 3 Oct. Fixed.',
      },
      {
        emoji: '🔀',
        text: '**OpenRouter only.** The overnight research job left the retired Anthropic account and now runs through OpenRouter like everything else.',
      },
      {
        emoji: '🖼️',
        text: '**Uploads fixed.** Photos and signed offer PDFs go to the new public store, with links nobody can guess.',
      },
      {
        emoji: '✨',
        text: '**What’s New shows bold**, not stray asterisks.',
      },
    ],
    area: 'Behind the scenes',
    who: 'Nobody day to day; you notice drafts arriving again',
    value:
      'These jobs were failing quietly. Now drafts and briefings arrive and uploads work, without anyone chasing them.',
    prs: [125, 133, 141],
    steps: [
      {
        title: 'Drafts land in **Marketing → Queue** again',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/queue',
        action: 'look',
        screen: [
          {
            kind: 'tabs',
            items: ['Queue', 'Guides', 'Calendar', 'Performance'],
            active: 0,
          },
          {
            kind: 'row',
            cells: ['Approve LinkedIn topics for week of 12 Oct (5 angles)'],
            target: true,
          },
        ],
        result: 'Nothing to do. The drafts simply arrive.',
      },
      {
        title: 'Every AI call shows in **LLM usage**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/ai',
        action: 'look',
        screen: [
          {
            kind: 'row',
            cells: ['Feature', 'Model', 'Calls', 'Success'],
          },
          {
            kind: 'row',
            cells: ['linkedin_topics', 'Sample model', '4', '100%'],
            tone: 'green',
            target: true,
          },
        ],
        result: 'A feature stuck at 0% success is the sign something broke.',
      },
    ],
  },
  {
    id: '2026-10-03-cookie-consent',
    date: '2026-10-03',
    emoji: '🍪',
    title: 'A cookie banner, and a new privacy notice',
    intro:
      'The public site now asks before any tracking, and every page shares one footer.',
    bullets: [
      {
        emoji: '✋',
        text: '**Two questions:** analytics and advertising, asked separately. Both stay off until a yes.',
      },
      {
        emoji: '🔒',
        text: '**Private pages** (offer, timeline, viewing, address links) never reach any tag.',
      },
      {
        emoji: '📜',
        text: '**Privacy notice v1.2** explains each tool.',
      },
      {
        emoji: '🦶',
        text: '**One footer on every page**, from one list that also builds the sitemap.',
      },
    ],
    area: 'Website',
    who: 'Website visitors; your ads person uses the tags',
    value:
      'UK law needs a yes before tracking. Asking properly lets us **measure the ads without legal risk**.',
    prs: [124],
    steps: [
      {
        title: 'A visitor sees **Cookies: your choice**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Cookies: your choice' },
          {
            kind: 'text',
            text: 'They stay off unless you say yes, and you can change your mind any time.',
            target: true,
          },
          { kind: 'button', label: 'Accept all', variant: 'primary' },
          { kind: 'button', label: 'Reject all', variant: 'outline' },
          { kind: 'button', label: 'Choose', variant: 'outline' },
        ],
        result:
          'Since 22 Oct, Tag Manager also waits for a yes to **advertising**.',
      },
      {
        title: 'Every page has the **shared footer**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Legal' },
          { kind: 'text', text: 'Privacy notice' },
          { kind: 'text', text: 'Regulatory status' },
          {
            kind: 'button',
            label: 'Cookie settings',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'A new public page must go in the site map list, or it has no footer link.',
      },
    ],
  },
];
