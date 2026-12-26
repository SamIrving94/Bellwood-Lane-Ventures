import type { ChangeGuide, ChangelogEntry } from './types';

/**
 * Guides for changes shipped in 2026-09, keyed by their What's New id
 * (lib/whats-new.ts). Newest first.
 *
 * Three ids here carry a September date in their name but reached master
 * on 3 Oct 2026 (guides-pipeline #119, propertydata-signals-live #126,
 * marketer-kept-voice #117). They live here because the id says 09.
 */
export const GUIDES: Record<string, ChangeGuide> = {
  '2026-09-17-guides-pipeline': {
    area: 'Marketing',
    who: 'The marketer drafts on Saturdays; Sam or Ant reads and presses Publish',
    value:
      'A guide that answers a real seller question can bring people in from Google for years, with **no ad spend**. Nothing goes live until you press **Publish**, so a wrong claim never reaches a seller.',
    prs: [119],
    steps: [
      {
        title: 'Open **Marketing**, then the **Guides** tab',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Marketing' },
          {
            kind: 'tabs',
            items: ['Queue', 'Guides', 'Calendar', 'Performance'],
            active: 0,
            target: true,
          },
        ],
        result: 'The list of guides opens: what is live and what is waiting.',
      },
      {
        title: 'Open the draft that is **waiting for review**',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides',
        action: 'click',
        screen: [
          { kind: 'text', text: '3 live · 1 waiting for review' },
          { kind: 'button', label: 'Draft a guide now', variant: 'outline' },
          {
            kind: 'row',
            cells: [
              'What happens to a house after probate is granted?',
              'probate',
            ],
            badge: 'draft',
            tone: 'amber',
            target: true,
          },
          {
            kind: 'row',
            cells: ['Selling a home with a sitting tenant', 'other'],
            badge: 'published',
            tone: 'green',
          },
        ],
        result: 'The guide opens to read, with **Counsel’s notes** beside it.',
      },
      {
        title: 'Read it, then press **Publish**',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides/example',
        action: 'click',
        screen: [
          {
            kind: 'heading',
            text: 'What happens to a house after probate is granted?',
          },
          {
            kind: 'card',
            title: 'Counsel’s notes',
            text: 'Anything that needs a source or a signpost is listed here.',
          },
          { kind: 'button', label: 'Approve', variant: 'outline' },
          {
            kind: 'button',
            label: 'Publish',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'Confirm, and it is live at **wearekept.co.uk/guides** within five minutes, with its **Sources** listed. **Approve** keeps it without going live.',
      },
      {
        title: 'Pull it back with **Unpublish** if needed',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides',
        action: 'click',
        screen: [
          {
            kind: 'row',
            cells: [
              'What happens to a house after probate is granted?',
              'probate',
            ],
            badge: 'published',
            tone: 'green',
          },
          {
            kind: 'button',
            label: 'Unpublish',
            variant: 'danger',
            target: true,
          },
        ],
        result: 'It leaves the public site. The draft stays here.',
      },
    ],
  },

  '2026-09-17-propertydata-signals-live': {
    area: 'Valuation',
    who: 'Sam and Ant, on batch upload day; the AVM on every appraisal',
    value:
      'We were **paying for eleven PropertyData feeds and reading none**. Now that money buys flood, demand and yield on every batch row, and real sold comps for the AVM.',
    prs: [126],
    steps: [
      {
        title: 'Open **Value a list** and upload the pipeline sheet',
        surface: 'dashboard',
        nav: 'Value a list',
        path: '/batch',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Value a list' },
          {
            kind: 'card',
            title: 'Upload pipeline spreadsheet',
            text: '.xls or .xlsx with an Opportunity Name column.',
          },
          {
            kind: 'button',
            label: 'Read this list',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'The batch page opens with every row loaded.',
      },
      {
        title: 'Press **Value them**',
        surface: 'dashboard',
        nav: 'Value a list',
        path: '/batch/example',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Example pipeline sheet' },
          {
            kind: 'button',
            label: 'Value them',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'Every property is valued. A full sheet takes a minute or two.',
      },
      {
        title: 'Read the **flood, demand and yield** tags under each address',
        surface: 'dashboard',
        nav: 'Value a list',
        path: '/batch/example',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Biggest discount first' },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Low', 'Balanced market', '4.1% yield'],
            target: true,
          },
          {
            kind: 'row',
            cells: [
              '3 Example Road',
              'Medium',
              'Seller’s market',
              '3.6% yield',
            ],
            badge: 'Medium flood',
            tone: 'amber',
          },
        ],
        result:
          'A **red or amber** flood tag is worth a look first. Lease length is not checked here: PropertyData has no per-home lease data, so it is never guessed.',
      },
    ],
  },

  '2026-09-17-marketer-kept-voice': {
    area: 'Marketing',
    who: 'Sam and Ant, approving marketing drafts',
    value:
      'A promise in an ad that we cannot keep costs a seller’s trust. Every draft now starts from the **live site’s promise**, so you fix less before you approve.',
    prs: [117],
    steps: [
      {
        title: 'Open **Marketing** and read the **Queue**',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/queue',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Marketing' },
          {
            kind: 'tabs',
            items: ['Queue', 'Guides', 'Calendar', 'Performance'],
            active: 0,
          },
          {
            kind: 'card',
            title: 'Instagram draft · separation',
            text: 'A clean break, on a date you both know. We view, then send a written offer.',
            target: true,
          },
        ],
        result:
          'No **4-hour** or **8-week** claims, no tax clock on probate posts, and no figure for a seller.',
      },
      {
        title: 'Press **Approve** or **Dismiss**',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/queue',
        action: 'click',
        screen: [
          { kind: 'card', title: 'Instagram draft · separation' },
          { kind: 'button', label: 'Dismiss', variant: 'outline' },
          {
            kind: 'button',
            label: 'Approve',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'Nothing is posted or sent by itself. **You always approve first.**',
      },
    ],
  },

  '2026-09-12-appraisal-signals-and-size': {
    area: 'Valuation',
    who: 'Sam and Ant, deciding who to call first',
    value:
      'You can see a seller under pressure at a glance: long on the market, price cut twice, street full of cuts. That tells you **who to call first**. It never changes the score or the offer.',
    prs: [100],
    steps: [
      {
        title: 'Open a lead from **Scout**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Scout' },
          {
            kind: 'row',
            cells: ['14 Sample Street', '3 bed'],
            badge: '↓ 8% price cut ×2',
            tone: 'amber',
            target: true,
          },
          { kind: 'row', cells: ['3 Example Road', '2 bed'] },
        ],
        result: 'The lead page opens.',
      },
      {
        title: 'Find **Market signals** under the deal decision',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/example',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Market signals' },
          {
            kind: 'badge',
            label: 'On a distress list',
            tone: 'amber',
            target: true,
          },
          {
            kind: 'text',
            text: '142 days on market · 2 price cuts (−8% from peak)',
          },
        ],
        result:
          'With no badge it says: **This property isn’t on any distress list right now.**',
      },
      {
        title: 'Read the **nearby** listings that are struggling too',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/example',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: '2 other distress-flagged listings within 0.25 miles, deepest cuts first:',
          },
          {
            kind: 'row',
            cells: ['5 Sample Street', '3 bed · £280,000 · −12% · 200d listed'],
            target: true,
          },
          {
            kind: 'row',
            cells: ['9 Example Road', '2 bed · £240,000 · −6% · 95d listed'],
          },
        ],
        result:
          'The mood of the street. **Display only**: the score and the offer do not move.',
      },
    ],
  },

  '2026-09-12-avm-backtest': {
    area: 'Valuation',
    who: 'Sam and Ant, before trusting an AVM number',
    value:
      'Every offer starts from the AVM. Now you can see **how close it gets to real sale prices**, so you know how far to trust it, and a method change can be judged on evidence.',
    prs: [114],
    steps: [
      {
        title: 'Open **Valuation accuracy**',
        surface: 'dashboard',
        nav: 'Valuation accuracy',
        path: '/appraisals/backtest',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Is the valuation engine any good?' },
          {
            kind: 'text',
            text: 'Too few matched sales to read yet. Every appraisal is frozen and checked monthly; this fills in on its own.',
            target: true,
          },
          { kind: 'stat', label: 'Frozen appraisals', value: '400' },
          { kind: 'stat', label: 'Waiting for a sale', value: '380' },
          { kind: 'stat', label: 'Matched sales', value: '20' },
        ],
        result:
          'Under 30 sales it says **too few**. Under 200 it says **directional only**.',
      },
      {
        title: 'Read the headline tiles',
        surface: 'dashboard',
        nav: 'Valuation accuracy',
        path: '/appraisals/backtest',
        action: 'look',
        screen: [
          {
            kind: 'stat',
            label: 'Median error',
            value: '10%',
            target: true,
          },
          { kind: 'stat', label: 'Median bias', value: '+2%' },
          { kind: 'stat', label: 'Within 10% / 20%', value: '50% / 80%' },
          { kind: 'stat', label: 'Range caught the sale', value: '75%' },
        ],
        result:
          '**Median error** is the headline. **Bias** says if it leans high or low.',
      },
      {
        title: 'Check the split tables',
        surface: 'dashboard',
        nav: 'Valuation accuracy',
        path: '/appraisals/backtest',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'By confidence label' },
          { kind: 'row', cells: ['high', '8%', '+1%'] },
          {
            kind: 'row',
            cells: ['low', '18%', '+6%'],
            badge: 'too few',
            tone: 'grey',
            target: true,
          },
        ],
        result:
          'The check runs on the **28th** of each month. Homes we bought are left out.',
      },
    ],
  },

  '2026-09-12-scout-reads-desk-drafts': {
    area: 'Scout',
    who: 'Sam and Ant, every morning',
    value:
      'Sellers often say they need to sell in the listing itself. The scout now **catches those words**, and the Action Centre opens each card with **a suggested call**, so the day starts with a plan.',
    prs: [112],
    steps: [
      {
        title: 'Open a lead and read **what the listing says**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/example',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'The verdict' },
          {
            kind: 'card',
            title: 'The listing says they need to sell',
            text: 'executor sale · cash buyers only',
            target: true,
          },
          {
            kind: 'text',
            text: '“Offered for sale on behalf of the executors. Cash buyers only.”',
          },
        ],
        result:
          'The quote is the listing’s own words. A strong read can **lift the lead type** and the score.',
      },
      {
        title: 'Open the **Action Centre** and read **Suggested #1**',
        surface: 'dashboard',
        path: '/actions',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Action Centre' },
          { kind: 'stat', label: 'Pending', value: '6' },
          {
            kind: 'card',
            title: 'Suggested #1 · Call the executor’s solicitor today',
            text: 'Second price cut this month and the listing says cash buyers only.',
            target: true,
          },
          {
            kind: 'card',
            title: 'Suggested #2 · Rate the five new leads',
            text: 'They are waiting on your score.',
          },
        ],
        result: 'Cards are ranked. The **morning briefing** leads with #1.',
      },
      {
        title: 'Check **Auctions** for Savills lots',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Coming up at auction' },
          {
            kind: 'row',
            cells: ['Savills', 'Lot 12 · 7 Sample Lane'],
            target: true,
          },
        ],
        result:
          'At the 7 Dec check only **Savills** still returned lots. Clive Emson’s upcoming page had moved. Its unsold lots come in another way now.',
      },
    ],
  },

  '2026-09-12-deep-appraisal-second-opinion': {
    area: 'Valuation',
    who: 'Sam and Ant, before a bid',
    value:
      'A second opinion on the AVM catches a **bad number before it becomes a bad offer**. Picking the model per job keeps the cost down.',
    prs: [112],
    steps: [
      {
        title: 'Open **Appraisals** and pick one',
        surface: 'dashboard',
        nav: 'Appraisals',
        path: '/appraisals',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Appraisals' },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'ARV (point) £320,000'],
            badge: 'bid with caveats',
            tone: 'amber',
            target: true,
          },
        ],
        result: 'The full appraisal opens.',
      },
      {
        title: 'Read **vs in-house AVM** under ARV',
        surface: 'dashboard',
        nav: 'Appraisals',
        path: '/appraisals',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'ARV' },
          { kind: 'text', text: 'vs in-house AVM' },
          { kind: 'row', cells: ['AVM point estimate', '£300,000'] },
          {
            kind: 'row',
            cells: ['Verdict', 'avm too low (+6.7%)'],
            target: true,
          },
        ],
        result:
          'It must **agree or challenge** the AVM and say which evidence it trusts more.',
      },
      {
        title: 'Try a cheaper model as a **shadow** first',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/ai',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'AI models' },
          { kind: 'text', text: 'deep_appraisal' },
          {
            kind: 'input',
            label: 'Shadow model (silent A/B)',
            value: 'qwen/qwen3.8-27b',
            target: true,
          },
          { kind: 'button', label: 'Save', variant: 'primary' },
        ],
        result:
          'Press **Save**. Live within 60 seconds. Compare cost and quality on **LLM usage** before you switch.',
      },
    ],
  },

  '2026-09-12-openrouter-first': {
    area: 'Settings & access',
    who: 'Sam, who pays the AI bill; everyone who uses an AI feature',
    value:
      'When one AI account ran dry, four features went quiet for days. Now every AI call goes through **OpenRouter on one bill**, and a failed call **falls through to the next model**. Since 3 Oct OpenRouter is the only route.',
    prs: [111, 115],
    steps: [
      {
        title: 'Open **Settings → AI models**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Settings' },
          { kind: 'card', title: 'Scouting · Target postcodes' },
          {
            kind: 'card',
            title: 'AI models · Routing & shadow evals',
            target: true,
          },
        ],
        result: 'One row per AI feature, with its calls in the last 30 days.',
      },
      {
        title: 'Type a **shadow model** for one feature',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/ai',
        action: 'type',
        screen: [
          { kind: 'text', text: 'morning_briefing · 30 calls · 30d' },
          {
            kind: 'input',
            label: 'Model (blank = code default)',
            placeholder: 'e.g. moonshotai/kimi-k2.6',
          },
          {
            kind: 'input',
            label: 'Shadow model (silent A/B)',
            value: 'minimax/minimax-m3',
            target: true,
          },
        ],
        result: 'Suggested model ids drop down as you type.',
      },
      {
        title: 'Press **Save**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/ai',
        action: 'click',
        screen: [
          {
            kind: 'input',
            label: 'Shadow model (silent A/B)',
            value: 'minimax/minimax-m3',
          },
          { kind: 'checkbox', label: 'PII-safe pinning', checked: true },
          { kind: 'button', label: 'Save', variant: 'primary', target: true },
        ],
        result:
          '**Saved — live within 60s.** The challenger runs silently. Nobody sees its answers.',
      },
      {
        title: 'Compare on **LLM usage**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/ai',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'LLM usage — last 7 days' },
          { kind: 'text', text: 'By feature' },
          {
            kind: 'row',
            cells: [
              'morning_briefing',
              'anthropic/claude-sonnet-4.5',
              '7 calls',
            ],
          },
          {
            kind: 'row',
            cells: [
              'morning_briefing__shadow',
              'minimax/minimax-m3',
              '7 calls',
            ],
            target: true,
          },
        ],
        result:
          'Check **success, speed and cost** side by side. Switch only when the challenger holds up.',
      },
    ],
  },

  '2026-09-12-batch-upload-big-number': {
    area: 'Valuation',
    who: 'Sam and Ant, on batch upload day',
    value:
      'One bad cell no longer **sinks a whole sheet**. Every other row loads, and the bad one is flagged so you can fix it.',
    prs: [111],
    steps: [
      {
        title: 'Upload the sheet again',
        surface: 'dashboard',
        nav: 'Value a list',
        path: '/batch',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Value a list' },
          { kind: 'card', title: 'Upload pipeline spreadsheet' },
          {
            kind: 'button',
            label: 'Read this list',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'Every row loads, even with one oversized figure.',
      },
      {
        title: 'Spot **No price on the sheet**',
        surface: 'dashboard',
        nav: 'Value a list',
        path: '/batch/example',
        action: 'look',
        screen: [
          { kind: 'badge', label: 'Carried over 20', tone: 'grey' },
          {
            kind: 'badge',
            label: 'No price on the sheet: 1 home',
            tone: 'amber',
            target: true,
          },
          {
            kind: 'button',
            label: 'Value them',
            variant: 'primary',
          },
        ],
        result:
          'That row’s cell was too big to store (over about £21.4m). It is left blank, never guessed. Fix it in the sheet and upload again.',
      },
    ],
  },

  '2026-09-12-price-per-square-foot': {
    area: 'Valuation',
    who: 'Sam and Ant, reading leads and valuations',
    value:
      'A big house on a street of small ones used to be priced like its neighbours. **Size now feeds the AVM**, so the number behind an offer fits the house.',
    prs: [113],
    steps: [
      {
        title: 'Read the **sqft** on each Scout card',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Scout' },
          {
            kind: 'row',
            cells: [
              '14 Sample Street',
              '3 bed',
              '1,050 sqft (EPC)',
              '£310/sqft · area £295',
            ],
            target: true,
          },
          {
            kind: 'row',
            cells: ['3 Example Road', '2 bed', '720 sqft (listing)'],
          },
        ],
        result:
          'The label says where the size came from: **EPC**, the **listing**, or **EPC?** when not yet verified.',
      },
      {
        title: 'Open the lead and find **Price per square foot**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/example',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Price per square foot' },
          { kind: 'stat', label: 'Nearby sold', value: '£295/sqft' },
          { kind: 'stat', label: 'This house', value: '£310/sqft' },
          { kind: 'stat', label: 'Size-based value', value: '£325,000' },
          {
            kind: 'stat',
            label: 'Size vs comps',
            value: '+28%',
            target: true,
          },
          {
            kind: 'text',
            text: 'big gap — whole-house comps mislead here',
          },
        ],
        result:
          'Since **18 Oct** the size comes from the home’s **own EPC**. Since **25 Oct** the size-based value leads the blend when 4+ comps have a size.',
      },
    ],
  },

  '2026-09-12-two-doors-have-pages': {
    area: 'Website',
    who: 'Sellers on the public site; Sam and Ant when briefing anyone',
    value:
      'Two more kinds of seller now land on a page **written for them**. Each page also says, unprompted, **when we are the wrong choice**.',
    prs: [110],
    steps: [
      {
        title: 'On **/sell**, tap a new reason',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          { kind: 'text', text: 'why are you selling?' },
          { kind: 'row', cells: ['I’m an executor', 'Probate'] },
          {
            kind: 'row',
            cells: [
              'My property has a problem or needs work',
              'Problem property',
            ],
            target: true,
          },
          { kind: 'row', cells: ['Something else?', 'Your situation'] },
        ],
        result: 'It opens **/problem-property**.',
      },
      {
        title: 'Read **/problem-property**',
        surface: 'website',
        path: 'wearekept.co.uk/problem-property',
        action: 'look',
        screen: [
          {
            kind: 'heading',
            text: 'Your property has a problem or needs work. We buy it as it is.',
          },
          {
            kind: 'card',
            title: 'the honest version',
            text: 'Some problems are worth fixing first.',
            target: true,
          },
          { kind: 'button', label: 'Send us your details', variant: 'primary' },
        ],
        result: 'Same template and four steps as probate and chain-break.',
      },
      {
        title: 'Read **/your-situation**',
        surface: 'website',
        path: 'wearekept.co.uk/your-situation',
        action: 'look',
        screen: [
          {
            kind: 'heading',
            text: 'Something else? Quickly, quietly, discreetly.',
          },
          {
            kind: 'card',
            title: 'We are not the answer to every situation.',
            text: 'Talk to StepChange or Citizens Advice first if a sale would leave you with debt.',
            target: true,
          },
        ],
        result:
          'Organic only. **Counsel reads this page** before any advert points at it.',
      },
    ],
  },

  '2026-09-07-new-areas-scan-first': {
    area: 'Scout',
    who: 'Sam and Ant, when adding a patch to hunt in',
    value:
      'A new area is scanned **in the very run you start**. No wasted PropertyData run that skips the patch you just added.',
    prs: [103],
    steps: [
      {
        title: 'Open **Settings → Scouting** and type an area',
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
            value: 'Exampleton',
            target: true,
          },
          { kind: 'button', label: '+ Add area', variant: 'primary' },
        ],
        result: 'Suggestions appear as you type.',
      },
      {
        title: 'Press **+ Add area**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'click',
        screen: [
          { kind: 'input', label: 'Area', value: 'Exampleton' },
          {
            kind: 'button',
            label: '+ Add area',
            variant: 'primary',
            target: true,
          },
          { kind: 'tabs', items: ['Volume', '★ Prime focus'], active: 0 },
        ],
        result: 'The area goes to the **front** of the rotation.',
      },
      {
        title: 'Press **Run scout now**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'click',
        screen: [
          { kind: 'heading', text: '4 areas · 120 listings' },
          { kind: 'row', cells: ['Exampleton', '0 listings'] },
          {
            kind: 'button',
            label: 'Run scout now',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'The new area is scanned **in this run**.',
      },
      {
        title: 'Want it every run? Press **Make prime**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'click',
        screen: [
          { kind: 'row', cells: ['Exampleton', '12 listings'] },
          {
            kind: 'button',
            label: 'Make prime',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'It shows **★ Prime** and is scanned every day. Finds of £700k+ there count as prime stock.',
      },
    ],
  },

  '2026-09-06-equity-proxy-flip': {
    area: 'Scout',
    who: 'Sam and Ant, reading lead scores',
    value:
      'A cheap house **with a reason** (old EPC, dated heating) is the deal we want. It now scores up, not down, so the best leads rise to the top of the list.',
    prs: [104],
    steps: [
      {
        title: 'Open a lead from **Scout**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Scout' },
          {
            kind: 'row',
            cells: ['14 Sample Street', '3 bed'],
            badge: '🔧 Ripe for modernisation',
            tone: 'green',
            target: true,
          },
        ],
        result: 'The lead page opens.',
      },
      {
        title: 'Read **What pushed it up** in the score breakdown',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/example',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Score breakdown' },
          { kind: 'text', text: 'What pushed it up' },
          {
            kind: 'row',
            cells: [
              'Discounted 30% vs area, condition explains it (ROI pending appraisal)',
              '+15',
            ],
            tone: 'green',
            target: true,
          },
        ],
        result: 'The deeper the explained discount, the more points.',
      },
      {
        title: 'A discount with **no reason** says check why',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/example',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Score breakdown' },
          {
            kind: 'row',
            cells: [
              'Priced 20% below area, no condition reason — check why (ROI pending appraisal)',
              '+3',
            ],
            target: true,
          },
        ],
        result:
          'An unexplained cheap house often hides a problem. **Find out why before you call.**',
      },
    ],
  },

  '2026-09-06-ripe-for-modernisation': {
    area: 'Scout',
    who: 'Sam and Ant, triaging Scout',
    value:
      'Unmodernised homes are where we add value. The scout now finds them **on evidence**, and the biggest tickets (£1.5M+) are marked so they get looked at first.',
    prs: [98],
    steps: [
      {
        title: 'Spot the **Ripe for modernisation** pill',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Scout' },
          {
            kind: 'badge',
            label: '🔧 Ripe for modernisation',
            tone: 'green',
            target: true,
          },
          {
            kind: 'text',
            text: 'EPC F: heating and insulation untouched · No recorded sale since 1990: very long tenure',
          },
        ],
        result: 'Hover the pill to see the evidence, word for word.',
      },
      {
        title: 'Look for the violet **◆ Cornerstone** badge',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'look',
        screen: [
          {
            kind: 'row',
            cells: ['1 Example Gardens', '5 bed'],
            badge: '◆ Cornerstone opportunity',
            tone: 'blue',
            target: true,
          },
          {
            kind: 'row',
            cells: ['22 Sample Avenue', '4 bed'],
            badge: '★ Prime opportunity',
            tone: 'green',
          },
        ],
        result:
          'Cornerstone is prime at **£1.5M+**. The prime floor stays at £700k.',
      },
    ],
  },

  '2026-09-05-two-more-doors': {
    area: 'Website',
    who: 'Sellers on the public site',
    value:
      'Sellers with a problem house, or a reason not on the list, now see **themselves** on the front page. Their enquiry says why they are selling, so the first call starts in the right place.',
    prs: [97, 105],
    steps: [
      {
        title: 'Open **/sell** and find **why are you selling?**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'text', text: 'why are you selling?' },
          { kind: 'row', cells: ['My buyer pulled out', 'Chain break'] },
          {
            kind: 'row',
            cells: [
              'My property has a problem or needs work',
              'Problem property',
            ],
            target: true,
          },
          { kind: 'row', cells: ['Something else?', 'Your situation'] },
        ],
        result: 'Two new rows, in the seller’s own words.',
      },
      {
        title: 'In the form, step four has **matching answers**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Four of five · why are you selling?' },
          { kind: 'button', label: 'Probate', variant: 'outline' },
          { kind: 'button', label: 'My buyer pulled out', variant: 'outline' },
          {
            kind: 'button',
            label: 'It has a problem or needs work',
            variant: 'outline',
            target: true,
          },
          { kind: 'button', label: 'Something else', variant: 'outline' },
        ],
        result:
          'The enquiry records **problem_property**. Something else records **other**.',
      },
    ],
  },

  '2026-09-05-phone-front-door': {
    area: 'Website',
    who: 'Sellers who find us on a phone',
    value:
      'Most sellers see us on a phone first. The **photo and the seal** are now on the first screen, so the page looks like us before anyone scrolls.',
    prs: [95],
    steps: [
      {
        title: 'Open **/sell** on your phone',
        surface: 'phone',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          {
            kind: 'heading',
            text: 'Selling your property shouldn’t be painful.',
          },
          { kind: 'text', text: 'Every promise, kept.' },
          {
            kind: 'card',
            title: 'The open front door, with the seal',
            text: 'Property Redress Scheme · HMRC AML supervised · No fees to you',
            target: true,
          },
        ],
        result:
          'The photo sits between the headline and the form. Desktop is unchanged.',
      },
      {
        title: 'Tap **Get started**',
        surface: 'phone',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          {
            kind: 'button',
            label: 'Get started',
            variant: 'primary',
            target: true,
          },
          { kind: 'text', text: '1 of 5 · the address' },
          {
            kind: 'input',
            label: 'House number and postcode',
            placeholder: 'House number and postcode',
          },
        ],
        result:
          'It jumps straight to the form. Step labels are shorter on phones.',
      },
    ],
  },
};

/**
 * Changes from 2026-09 that never had a What's New popup: whole entries.
 * Newest first.
 */
export const EXTRA: ChangelogEntry[] = [
  {
    id: '2026-09-16-under-the-hood',
    date: '2026-09-16',
    emoji: '🔧',
    title: 'Under the hood: September fixes',
    intro:
      'Two things broke in September and were fixed for good. You only notice them when they fail.',
    bullets: [
      {
        emoji: '🔑',
        text: '**Run scout now works again.** A hidden character had crept into a pasted secret in Vercel. The dashboard now strips it before use.',
      },
      {
        emoji: '🗝️',
        text: '**Keyhole reports stopped failing.** The public site’s server was missing a database part. Every build now copies it in, and the build stops if it is missing.',
      },
    ],
    area: 'Behind the scenes',
    who: 'Nobody day to day. Sam and Ant see it when they run the scout or open Keyhole.',
    value:
      'The **scout button** works again, and **Keyhole reports** open instead of erroring. Nothing changes in how you use either.',
    prs: [101, 102, 116],
    steps: [
      {
        title: 'Press **Run scout now** as usual',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Where you buy' },
          { kind: 'row', cells: ['Exampleton', '12 listings'] },
          {
            kind: 'button',
            label: 'Run scout now',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'The scout runs. Before the fix it stopped with an error about a “ByteString”.',
      },
      {
        title: 'Generate a **Keyhole** report',
        surface: 'website',
        path: 'wearekept.co.uk/keyhole',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Keyhole' },
          {
            kind: 'input',
            label: 'First line of the address',
            value: '14 Sample Street',
          },
          {
            kind: 'button',
            label: 'Generate the report',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'The report builds. Before the fix it returned a server error.',
      },
    ],
  },
  {
    id: '2026-09-13-voice-notes-fixed',
    date: '2026-09-13',
    emoji: '🎙️',
    title: 'Fixed: voice notes work on iPhone, and say what is missing',
    intro:
      'Voice notes on a lead failed in two ways: iPhone audio never became text, and a bare “Transcription not configured” told nobody what to do. Both fixed.',
    bullets: [
      {
        emoji: '📱',
        text: '**iPhone voice notes** now turn into text. The phone records a different audio format, and we now label it correctly.',
      },
      {
        emoji: '🧭',
        text: 'If transcription is switched off, the message now **names the missing key** and the Vercel project it goes on.',
      },
    ],
    area: 'Scout',
    who: 'Sam, Ant and anyone rating leads from a phone',
    value:
      'Talking is faster than typing on a phone. Feedback on a lead now takes **seconds from an iPhone**, and a set-up problem tells you the fix.',
    prs: [107],
    steps: [
      {
        title: 'On a lead, tap **Voice note**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/example',
        action: 'click',
        screen: [
          {
            kind: 'heading',
            text: 'Scorer calibration — was this score right?',
          },
          {
            kind: 'input',
            label: 'Notes',
            placeholder: 'Notes — what do you like or dislike about it?',
          },
          {
            kind: 'button',
            label: 'Voice note',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'Recording starts. Say what you like or dislike.',
      },
      {
        title: 'Tap the red button to stop',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/example',
        action: 'click',
        screen: [
          {
            kind: 'button',
            label: 'Stop recording 0:12',
            variant: 'danger',
            target: true,
          },
        ],
        result:
          'It says **Transcribing…**, then your words land in the Notes box.',
      },
      {
        title: 'Check the words, then **Submit Feedback**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/example',
        action: 'click',
        screen: [
          {
            kind: 'input',
            label: 'Notes',
            value: 'Good street, but the garden backs onto the railway.',
          },
          {
            kind: 'button',
            label: 'Submit Feedback',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'Saved, and the scorer learns from it.',
      },
    ],
  },
  {
    id: '2026-09-13-batch-upload-limit',
    date: '2026-09-13',
    emoji: '📄',
    title: 'Fixed: bigger sheets upload, and a failed upload says why',
    intro:
      'Pipeline sheets over 1MB failed with a blank “something went wrong” page. The limit is now 4MB, and any failure tells you what happened.',
    bullets: [
      {
        emoji: '📄',
        text: '**Sheets up to 4MB** now upload.',
      },
      {
        emoji: '⚡',
        text: '**Too big?** You are told straight away, before the upload, with the file’s size.',
      },
      {
        emoji: '🧾',
        text: '**Any other failure** shows its reason on the page, not a blank error.',
      },
    ],
    cta: { label: 'Open Value a list', href: '/batch' },
    area: 'Valuation',
    who: 'Sam and Ant, on batch upload day',
    value:
      'No more dead ends on upload day. If a sheet will not go in, the page **says why**, so you can fix it in a minute.',
    prs: [109],
    steps: [
      {
        title: 'Pick the sheet and press **Read this list**',
        surface: 'dashboard',
        nav: 'Value a list',
        path: '/batch',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Value a list' },
          { kind: 'input', label: 'File', value: 'example-pipeline.xlsx' },
          {
            kind: 'button',
            label: 'Read this list',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'A sheet up to 4MB goes straight through to the batch page.',
      },
      {
        title: 'Too big? Read the message',
        surface: 'dashboard',
        nav: 'Value a list',
        path: '/batch',
        action: 'look',
        screen: [
          { kind: 'card', title: 'Upload pipeline spreadsheet' },
          {
            kind: 'text',
            text: 'That file is 5.2MB and the limit is 4MB. Delete unused sheets or save as .xlsx to shrink it.',
            target: true,
          },
        ],
        result: 'Do what it says and upload again.',
      },
    ],
  },
  {
    id: '2026-09-09-send-us-your-details',
    date: '2026-09-09',
    emoji: '🔘',
    title: 'Every “Get my offer” button now says “Send us your details”',
    intro:
      'None of those buttons got anyone an offer. They send details, and no figure is ever shown on screen. Now the words say so.',
    bullets: [
      {
        emoji: '🔘',
        text: '**Send us your details** on the situation pages, About, the site header and the /sell closing button.',
      },
      {
        emoji: '🕯️',
        text: '**Probate** keeps its own words: **Talk to us about the property**.',
      },
      {
        emoji: '✂️',
        text: 'The agent line on /sell lost “Fee agreed per deal, in writing.”',
      },
    ],
    area: 'Website',
    who: 'Sellers on the public site',
    value:
      'A button that promises an offer and then asks for a phone number feels like a trick. Honest words keep trust and match our rule: **no figure before a viewing**.',
    prs: [105, 106],
    steps: [
      {
        title: 'Open a situation page, e.g. **/chain-break**',
        surface: 'website',
        path: 'wearekept.co.uk/chain-break',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Your buyer pulled out.' },
          { kind: 'text', text: 'The chain doesn’t have to break.' },
          {
            kind: 'button',
            label: 'Send us your details',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'It jumps to the form. No offer, no figure.',
      },
      {
        title: 'On **/probate**, the closing button is gentler',
        surface: 'website',
        path: 'wearekept.co.uk/probate',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Probate, in plain English.' },
          {
            kind: 'button',
            label: 'Talk to us about the property',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'Executors are asked to talk, not to sell.',
      },
    ],
  },
  {
    id: '2026-09-06-keyhole-in-sidebar',
    date: '2026-09-06',
    emoji: '🔑',
    title: 'Keyhole now has a link in the sidebar',
    intro:
      'Keyhole is invite-only and unlisted on the public site, so you could not find it either. Now it sits in the sidebar and opens in a new tab.',
    bullets: [
      {
        emoji: '🔑',
        text: '**Keyhole** under Comms opens the tool in a new tab.',
      },
      {
        emoji: '🌐',
        text: 'The link follows the live web address, so the move to the Kept domain carried it.',
      },
      {
        emoji: '🔒',
        text: 'Still a **closed pilot**: hidden from Google, invite only, no outreach.',
      },
    ],
    area: 'Website',
    who: 'Sam and Ant, when showing Keyhole to a professional',
    value:
      '**One click** to show a solicitor or surveyor what Keyhole does, without hunting for a link.',
    prs: [99],
    steps: [
      {
        title: 'Click **Keyhole** in the sidebar',
        surface: 'dashboard',
        nav: 'Keyhole',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Comms' },
          { kind: 'button', label: 'Marketing', variant: 'outline' },
          { kind: 'button', label: 'Outreach', variant: 'outline' },
          {
            kind: 'button',
            label: 'Keyhole ↗',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'Keyhole opens on the public site in a new tab.',
      },
      {
        title: 'Generate a report as a professional would',
        surface: 'website',
        path: 'wearekept.co.uk/keyhole',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Keyhole' },
          {
            kind: 'input',
            label: 'First line of the address',
            value: '14 Sample Street',
          },
          {
            kind: 'button',
            label: 'Generate the report',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'A one-page condition and value context report. **Never a valuation**, never auto-contact.',
      },
    ],
  },
  {
    id: '2026-09-05-retire-sold-well-line',
    date: '2026-09-05',
    emoji: '✍️',
    title: 'Retired: “We’d rather you sold well than sold to us”',
    intro:
      'Founder decision, 5 Sep. The line is gone from every page. Where we say who we are wrong for, it now reads “If that’s you, we’ll say so.”',
    bullets: [
      {
        emoji: '🏠',
        text: '**/sell**: “If that’s you, we’ll say so.”',
      },
      {
        emoji: '📄',
        text: '**/about**: removed. The sentence before it already makes the promise.',
      },
      {
        emoji: '🔑',
        text: '**Keyhole** referral panel: “If that’s your client, we’ll say so.”',
      },
      {
        emoji: '📘',
        text: 'The brand guide marks the old line **retired**. Do not reuse it.',
      },
    ],
    area: 'Website',
    who: 'Sellers on the public site; anyone writing new copy',
    value:
      'Every page says it the same way, in the signed-off voice. A brief or a new draft will not bring the old line back.',
    prs: [96],
    steps: [
      {
        title:
          'On **/sell**, read **When we’re probably not the right answer**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          {
            kind: 'heading',
            text: 'When we’re probably not the right answer.',
          },
          {
            kind: 'text',
            text: 'If you can wait months for the right buyer, or your property is in excellent condition and high demand, get in touch with a local agent first. If that’s you, we’ll say so.',
            target: true,
          },
        ],
        result: 'We say who we are wrong for, unprompted.',
      },
    ],
  },
];
