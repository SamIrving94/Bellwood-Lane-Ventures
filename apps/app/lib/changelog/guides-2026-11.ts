import type { ChangeGuide, ChangelogEntry } from './types';

/**
 * Guides for changes shipped in 2026-11, keyed by their What's New id
 * (lib/whats-new.ts). Newest first.
 */
export const GUIDES: Record<string, ChangeGuide> = {
  '2026-11-27-more-mailboxes': {
    area: 'Email & calendar',
    who: 'Sam or Ant adds the mailbox once; the email log reads it after that',
    value:
      'Deal emails that only reached a colleague’s or a shared mailbox were never seen. Now they land on the deal too, so **nothing slips past** the log.',
    prs: [169],
    steps: [
      {
        title: 'Open **Settings → Google**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Settings' },
          {
            kind: 'card',
            title: 'Google · Gmail, Calendar, Drive',
            text: 'Connect the Kept Google account.',
            target: true,
          },
          { kind: 'card', title: 'Booking · Calls with sellers' },
        ],
        result: 'The Google page opens.',
      },
      {
        title: 'Under **Other Kept mailboxes**, press **Add a mailbox**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/google',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Other Kept mailboxes' },
          {
            kind: 'text',
            text: 'It is used for nothing else: no drafts, calendar or Drive.',
          },
          { kind: 'text', text: 'Only Kept accounts can be added.' },
          {
            kind: 'button',
            label: 'Add a mailbox',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'Google asks you to sign in to that mailbox. A personal Gmail or another domain is **refused**.',
      },
      {
        title: 'Check it is on the list',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/google',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: 'Mailbox added. Its deal emails reach the log at the next check, within 30 minutes.',
          },
          {
            kind: 'row',
            cells: ['office@example.co.uk', 'Added 28/11/2026'],
            target: true,
          },
          { kind: 'button', label: 'Remove', variant: 'outline' },
        ],
        result:
          '**Remove** stops it being read. Emails already in the log stay.',
      },
      {
        title: 'Open **Email log** from the menu',
        surface: 'dashboard',
        nav: 'Email log',
        path: '/deals/email-log',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Email log' },
          {
            kind: 'text',
            text: 'Reading main@example.co.uk, office@example.co.uk.',
            target: true,
          },
          { kind: 'text', text: 'Latest emails' },
        ],
        result:
          'Both mailboxes are read. The same email in two mailboxes is stored **once**.',
      },
    ],
  },
  '2026-11-27-where-enquiries-came-from': {
    area: 'Marketing',
    who: 'Sam and Ant; since 13 Dec the ads person sees the same on the Marketing report',
    value:
      'Shows **which advert brings real sellers**, so ad money goes where it works. It counts people who say no to cookies too, which Google’s and Meta’s own numbers miss.',
    prs: [168],
    steps: [
      {
        title: 'Open **Enquiry log** and read the sources table',
        surface: 'dashboard',
        nav: 'Enquiry log',
        path: '/quotes',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Enquiry log' },
          {
            kind: 'text',
            text: 'Where enquiries came from · last 90 days',
          },
          {
            kind: 'row',
            cells: ['Source', 'Enquiries', 'Offer accepted', 'Became a deal'],
          },
          {
            kind: 'row',
            cells: ['Google Ads', '6', '1', '1'],
            target: true,
          },
          { kind: 'row', cells: ['Facebook / Instagram', '4', '0', '0'] },
          { kind: 'row', cells: ['Search (unpaid)', '3', '1', '0'] },
        ],
        result:
          'Each source shows enquiries, accepted offers and deals. Tagged adverts get a second table by name.',
      },
      {
        title: 'Open one enquiry',
        surface: 'dashboard',
        nav: 'Enquiry log',
        path: '/quotes',
        action: 'click',
        screen: [
          {
            kind: 'row',
            cells: ['Property', 'Submitter', 'Came from'],
          },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Sample Seller', 'Google Ads'],
            target: true,
          },
          {
            kind: 'row',
            cells: ['3 Example Road', 'Test Person', 'Not recorded'],
          },
        ],
        result: 'The enquiry opens.',
      },
      {
        title: 'Read the **Came from** card',
        surface: 'dashboard',
        nav: 'Enquiry log',
        path: '/quotes/quote-123',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: 'Came from',
            text: 'Google Ads',
            target: true,
          },
          { kind: 'row', cells: ['Campaign', 'Campaign 123456'] },
          { kind: 'row', cells: ['Landed on', '/probate'] },
        ],
        result:
          'Want the **advert’s name**? Tag the ad’s link once. Older enquiries say **Not recorded**.',
      },
    ],
  },
  '2026-11-27-meta-leads': {
    area: 'Pipeline',
    who: 'Whoever makes first contact with sellers',
    value:
      'No more copying leads out of Meta by hand. A lead is in front of you **within seconds**, so you can call inside 24 hours while they still remember filling in the form.',
    prs: [167],
    steps: [
      {
        title: 'Spot the **New Meta lead** card on **Today**',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Needs your decision' },
          {
            kind: 'card',
            title: 'New Meta lead: Sample Seller',
            text: 'Filled in an instant form on Facebook or Instagram. Nothing has been sent to them. Call or email within 24 hours.',
            target: true,
          },
          { kind: 'badge', label: 'high', tone: 'amber' },
        ],
        result:
          'The card holds their phone, email and answers. It opens the enquiry.',
      },
      {
        title: 'Read the enquiry',
        surface: 'dashboard',
        nav: 'Enquiry log',
        path: '/quotes/quote-123',
        action: 'look',
        screen: [
          { kind: 'heading', text: '14 Sample Street' },
          { kind: 'badge', label: 'draft', tone: 'grey' },
          { kind: 'row', cells: ['Form', 'meta instant form'], target: true },
          { kind: 'card', title: 'Came from', text: 'Meta ads' },
        ],
        result:
          'Saved as a draft. **No valuation is run and nothing is sent.** First contact is yours.',
      },
      {
        title: 'Find its card on the **Pipeline**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline',
        action: 'look',
        screen: [
          {
            kind: 'tabs',
            items: ['New', 'Talking', 'Viewing', 'Offer sent'],
            active: 0,
          },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'Facebook form'],
            target: true,
          },
        ],
        result:
          'Since 5 Dec every enquiry also gets a pipeline card. Every 30 minutes Kept checks Meta for anything missed, and tells you if Meta stops answering.',
      },
    ],
  },
  '2026-11-23-deal-email-log': {
    area: 'Email & calendar',
    who: 'Sam and Ant, on every live deal',
    value:
      'Every deal’s emails sit on the deal, with no filing by hand. Matching is strict, so **a seller’s email never lands on the wrong deal**.',
    prs: [159, 166],
    steps: [
      {
        title: 'Open **Email log**',
        surface: 'dashboard',
        nav: 'Email log',
        path: '/deals/email-log',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Email log' },
          {
            kind: 'text',
            text: 'Kept reads your Gmail every 30 minutes. You do nothing.',
          },
          {
            kind: 'text',
            text: 'If no single deal matches, it waits here. It is never guessed.',
            target: true,
          },
        ],
        result:
          'It needs **Google connected**. If you see **Switch on the email log**, press it once: it adds one empty table.',
      },
      {
        title: 'File an email that **Needs a deal**',
        surface: 'dashboard',
        nav: 'Email log',
        path: '/deals/email-log',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Needs a deal 1' },
          {
            kind: 'row',
            cells: ['From them', 'seller@example.com', 'About the house'],
          },
          { kind: 'input', label: 'Deal', value: '14 Sample Street, AB1 2CD' },
          {
            kind: 'button',
            label: 'File on this deal',
            variant: 'primary',
            target: true,
          },
        ],
        result: 'It moves to that deal, with the rest of its conversation.',
      },
      {
        title: 'Read the deal’s **Emails** panel',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/deal-123',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Emails 3 · 1 waiting on us' },
          {
            kind: 'row',
            cells: ['From them', 'Seller', 'Asks when the viewing is'],
            badge: 'Waiting on us',
            tone: 'amber',
          },
          {
            kind: 'button',
            label: 'Email the seller',
            variant: 'outline',
            target: true,
          },
          { kind: 'button', label: 'Find older emails', variant: 'outline' },
        ],
        result:
          'Each email has a **two-line read**. **Email the seller** opens a Gmail draft in the Kept account. You write it and press send.',
      },
      {
        title: 'Log anything else with the **Kept/Log** label',
        surface: 'gmail',
        path: 'mail.google.com',
        action: 'click',
        screen: [
          {
            kind: 'row',
            cells: ['agent@example.co.uk', 'Notes on 14 Sample Street'],
          },
          {
            kind: 'button',
            label: 'Kept/Log',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'It is stored at the next check and gets **Kept/Logged**. Everything else in the mailbox is left alone.',
      },
    ],
  },
  '2026-11-23-google-workspace': {
    area: 'Email & calendar',
    who: 'Sam and Ant; whoever holds the Kept Google account connects it once',
    value:
      'Less copying between Kept and Google: drafts, viewings and deal folders appear on their own. Emails still need **you** to press send, so nothing reaches a seller unchecked.',
    prs: [155],
    steps: [
      {
        title: 'Open **Settings → Google**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Settings' },
          {
            kind: 'card',
            title: 'Google · Gmail, Calendar, Drive',
            text: 'Emails go to your Gmail drafts, viewings go in your calendar, each deal gets a Drive folder.',
            target: true,
          },
        ],
        result: 'The Google page opens.',
      },
      {
        title: 'Press **Connect Google**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/google',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Google' },
          { kind: 'text', text: 'Not connected yet.' },
          {
            kind: 'text',
            text: 'Press Connect and sign in with the Kept account, not a personal one.',
          },
          {
            kind: 'button',
            label: 'Connect Google',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'Sign in with the Kept account. The page says **Connected** and everything is switched on.',
      },
      {
        title: 'Send a reviewed email **To Gmail drafts**',
        surface: 'dashboard',
        nav: 'Outreach',
        path: '/outreach/holds',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Vendor Email Review' },
          {
            kind: 'row',
            cells: ['seller@example.com', 'About 14 Sample Street'],
          },
          { kind: 'button', label: 'Reject', variant: 'outline' },
          {
            kind: 'button',
            label: 'To Gmail drafts',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'It lands in your Gmail drafts. **Not sent yet.**',
      },
      {
        title: 'Send it yourself from Gmail',
        surface: 'gmail',
        path: 'mail.google.com',
        action: 'look',
        screen: [
          { kind: 'tabs', items: ['Inbox', 'Drafts'], active: 1 },
          {
            kind: 'row',
            cells: ['seller@example.com', 'About 14 Sample Street'],
            badge: 'Draft',
            tone: 'grey',
          },
          { kind: 'button', label: 'Send', variant: 'primary', target: true },
        ],
        result: '**You** press Send. Kept never sends it for you.',
      },
      {
        title: 'See viewings in your calendar',
        surface: 'calendar',
        path: 'calendar.google.com',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: 'Viewing: 14 Sample Street, AB1 2CD',
            text: 'Booked in Kept',
          },
          {
            kind: 'card',
            title: 'Offer due: 14 Sample Street, AB1 2CD',
            text: 'Two working days after the viewing',
            target: true,
          },
        ],
        result:
          'Each deal also gets a **Drive folder** (Photos, Legal, Offer, Comps), and a short **morning brief** arrives by email.',
      },
    ],
  },
  '2026-11-22-email-inbox': {
    area: 'Email & calendar',
    who: 'Sam and Ant',
    value:
      'Replies to our emails were bouncing. Now they reach a real mailbox and show in one place. **A lost reply can be a lost deal.**',
    prs: [160],
    steps: [
      {
        title: 'Open **Inbox**',
        surface: 'dashboard',
        nav: 'Inbox',
        path: '/inbox',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Inbox' },
          {
            kind: 'text',
            text: 'Every email we sent and every reply. One conversation per person.',
          },
          { kind: 'text', text: 'Conversations (1)' },
          {
            kind: 'row',
            cells: ['seller@example.com', 'They wrote: Re: Your viewing'],
            badge: '1 new',
            tone: 'blue',
            target: true,
          },
          { kind: 'text', text: 'Sent, no reply yet (4)' },
        ],
        result: 'The whole conversation opens.',
      },
      {
        title: 'Write a reply',
        surface: 'dashboard',
        nav: 'Inbox',
        path: '/inbox/seller%40example.com',
        action: 'type',
        screen: [
          { kind: 'card', title: 'We sent: Your viewing', text: 'Delivered' },
          {
            kind: 'card',
            title: 'They wrote: Re: Your viewing',
            text: 'Thursday morning works for us.',
          },
          {
            kind: 'input',
            label: 'Reply',
            placeholder: 'Write your reply. It is sent exactly as you type it.',
            value: 'Thank you. See you Thursday at 10.',
            target: true,
          },
          { kind: 'button', label: 'Send reply', variant: 'primary' },
        ],
        result:
          'Press **Send reply**. You write it, you send it. Nothing is sent for you.',
      },
      {
        title: 'Watch for **Not delivered**',
        surface: 'dashboard',
        nav: 'Inbox',
        path: '/inbox',
        action: 'look',
        screen: [
          {
            kind: 'row',
            cells: ['old@example.com', 'We sent: Your offer'],
            badge: 'Not delivered',
            tone: 'red',
            target: true,
          },
        ],
        result:
          'Inside, the email says **Bounced**, and a card appears on **Today** so you can find another way to reach them.',
      },
    ],
  },
  '2026-11-22-guide-editor': {
    area: 'Marketing',
    who: 'Sam and Ant review each Saturday guide; Counsel (the compliance check) adds notes',
    value:
      'Fixing a guide takes minutes in one screen, not a trip through code. **Nothing goes live until you press Publish**, so the site only says what you approved.',
    prs: [156, 157, 158],
    steps: [
      {
        title: 'Open **Marketing → Guides** and press **Preview**',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides',
        action: 'click',
        screen: [
          {
            kind: 'tabs',
            items: ['Queue', 'Guides', 'Calendar', 'Performance'],
            active: 1,
          },
          { kind: 'text', text: '3 live · 1 waiting for review' },
          {
            kind: 'row',
            cells: ['Selling an inherited home', 'probate', 'draft'],
          },
          {
            kind: 'button',
            label: 'Preview',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'The whole guide opens as readers will see it. A blog card on **Today** opens the same page.',
      },
      {
        title: 'Use **Find in text** on Counsel’s notes',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides/guide-123',
        action: 'click',
        screen: [
          { kind: 'button', label: 'Read', variant: 'primary' },
          { kind: 'button', label: 'Edit', variant: 'outline' },
          {
            kind: 'card',
            title: 'Counsel’s notes',
            text: 'Fix: name the source for this figure.',
          },
          {
            kind: 'button',
            label: 'Find in text',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'The guide jumps to the line Counsel flagged.',
      },
      {
        title: 'Press **Edit** and fix the words',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides/guide-123',
        action: 'type',
        screen: [
          { kind: 'input', label: 'Title (browser tab and Google)' },
          {
            kind: 'input',
            label: 'Google description',
            value: 'What to do first when you inherit a home.',
            target: true,
          },
          { kind: 'input', label: 'Body' },
          { kind: 'text', text: 'Unsaved changes' },
        ],
        result: 'You can also edit the body and the closing line.',
      },
      {
        title: 'Press **Save & approve** or **Save & publish**',
        surface: 'dashboard',
        nav: 'Marketing',
        path: '/marketing/guides/guide-123',
        action: 'click',
        screen: [
          { kind: 'button', label: 'Save', variant: 'outline' },
          { kind: 'button', label: 'Save & approve', variant: 'outline' },
          {
            kind: 'button',
            label: 'Save & publish',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'Publish asks first. Then it is live at /guides within five minutes. **Approve** keeps it off the site.',
      },
    ],
  },
  '2026-11-22-clear-all-keep-blogs': {
    area: 'Pipeline',
    who: 'Sam and Ant, on Today',
    value:
      'Clears a pile of stale cards in **one click** instead of dozens. Blog reviews stay, and nothing is deleted, so no real work is lost.',
    prs: [154],
    steps: [
      {
        title: 'Press **Clear all (keep blogs)** on **Today**',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Needs your decision' },
          {
            kind: 'button',
            label: 'Clear all (keep blogs)',
            variant: 'outline',
            target: true,
          },
          { kind: 'text', text: '14 items' },
        ],
        result: 'It asks before it clears.',
      },
      {
        title: 'Say **OK**',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'click',
        screen: [
          {
            kind: 'card',
            title: 'Clear 12 notifications?',
            text: 'Blog reviews stay. Everything else is dismissed.',
          },
          { kind: 'button', label: 'Cancel', variant: 'outline' },
          { kind: 'button', label: 'OK', variant: 'primary', target: true },
        ],
        result: 'The list empties down to the blog reviews.',
      },
      {
        title: 'Only blog reviews are left',
        surface: 'dashboard',
        nav: 'Today',
        path: '/',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: 'Review guide: Selling an inherited home',
            text: 'approve blog draft · 2 hours ago',
            target: true,
          },
        ],
        result: 'The rest are **dismissed, not deleted**.',
      },
    ],
  },
  '2026-11-15-evidence-second-check': {
    area: 'Valuation',
    who: 'Sam and Ant, before any offer goes out',
    value:
      'Catches the valuations most likely to be wrong **before** an offer is made. A wrong offer can cost the deal or money; a flag costs one look.',
    prs: [148],
    steps: [
      {
        title: 'Open a lead and look for the amber box',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/lead-123',
        action: 'look',
        screen: [
          { kind: 'stat', label: 'Market value (AVM)', value: '£350,000' },
          { kind: 'stat', label: 'Confidence', value: 'medium' },
          {
            kind: 'card',
            title: '⚠ Second check required before any offer.',
            text: 'This home sold for £300,000 in Mar 2023. The estimate is 17% above that. Check what has changed.',
            target: true,
          },
        ],
        result:
          'It names the problem: nearest sales far from the rest, the home’s **own last sale**, or the **EPC** saying a different kind of home.',
      },
      {
        title: 'Find the same flag on the enquiry',
        surface: 'dashboard',
        nav: 'Enquiry log',
        path: '/quotes/quote-123',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Reasoning (6 lines)' },
          {
            kind: 'text',
            text: '⚠ Second check: Valued as semi-detached, but this home’s EPC says "Flat". The comps may be the wrong kind of home.',
            target: true,
          },
        ],
        result:
          'A flagged quote goes to your **review queue**. The flag **never changes a number**.',
      },
    ],
  },
  '2026-11-15-size-led-avm': {
    area: 'Valuation',
    who: 'Sam and Ant, when reading a valuation',
    value:
      'Valuations land closer to the real sale price. On a test of 209 real sales the typical miss fell from **15.6% to 12.3%**. Closer numbers mean fewer offers pitched too high or too low.',
    prs: [151],
    steps: [
      {
        title: 'Open a lead in **Scout**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'row',
            cells: ['14 Sample Street', 'AB1 2CD', 'Added 14 Nov'],
            target: true,
          },
          { kind: 'row', cells: ['3 Example Road', 'AB1 3EF', 'Added 12 Nov'] },
        ],
        result: 'The lead page opens.',
      },
      {
        title: 'Look for **sqft_led** under the valuation',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/lead-123',
        action: 'look',
        screen: [
          { kind: 'stat', label: 'Market value (AVM)', value: '£350,000' },
          { kind: 'stat', label: 'Size', value: '85 m² (915 sq ft)' },
          {
            kind: 'text',
            text: 'via propertydata_sold_distance(3@0.25mi/9@0.5mi)+hmlr_hpi+epc+sqft_led(8)',
            target: true,
          },
        ],
        result:
          '**sqft_led(8)** means price per sq ft led the valuation (70%), from 8 nearby sales of known size.',
      },
      {
        title: 'Check the **£/sqft** column on the sold comps',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/lead-123',
        action: 'look',
        screen: [
          { kind: 'row', cells: ['Address', 'Sold', 'Dist.', '£/sqft'] },
          {
            kind: 'row',
            cells: ['2 Example Road', '£340,000', '0.2 mi', '£390'],
            target: true,
          },
          {
            kind: 'row',
            cells: ['9 Sample Close', '£365,000', '0.4 mi', '£405'],
          },
        ],
        result:
          'Every nearby sale is now **sized from its EPC**, not just a handful.',
      },
    ],
  },
  '2026-11-15-leads-newest-first': {
    area: 'Scout',
    who: 'Sam and Ant, when checking new leads',
    value:
      'Fresh leads are on top, so a new one is not buried under old high scores. **Last scout run** tells you at a glance if the scout has gone quiet.',
    prs: [152, 163],
    steps: [
      {
        title: 'Open **Scout**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: 'Last scout run: 14 Nov, 09:12',
            target: true,
          },
          {
            kind: 'tabs',
            items: ['Newest', 'Top score'],
            active: 0,
          },
          {
            kind: 'row',
            cells: ['14 Sample Street', 'AB1 2CD', '· Added 14 Nov'],
          },
        ],
        result:
          'It counts only real scout runs. The scout runs when you press **Run scout now** in Settings → Scouting.',
      },
      {
        title: 'Press **Top score** for a ranking pass',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Order by' },
          { kind: 'button', label: 'Newest', variant: 'primary' },
          {
            kind: 'button',
            label: 'Top score',
            variant: 'outline',
            target: true,
          },
        ],
        result: 'The best scores come first. Press **Newest** to go back.',
      },
      {
        title: 'Hover the **Added** date',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'look',
        screen: [
          {
            kind: 'row',
            cells: ['3 Example Road', 'AB1 3EF', '· Added 12 Nov'],
            target: true,
          },
        ],
        result: 'It shows the exact time the lead came in.',
      },
    ],
  },
};

/**
 * Changes from 2026-11 that never had a What's New popup: whole entries.
 * Newest first.
 */
export const EXTRA: ChangelogEntry[] = [
  {
    id: '2026-11-29-plugin-every-situation',
    date: '2026-11-29',
    emoji: '🧩',
    title: 'Kept in ChatGPT and Claude: a plan for every situation',
    intro:
      'Sellers can ask ChatGPT or Claude about their sale. Kept’s tools now cover every situation we buy in, and hand over a link. They never take details.',
    bullets: [
      {
        emoji: '🗓️',
        text: '**Plan a sale with a reason or a deadline**: which ways of selling can finish by a date, money left after fees and the mortgage, a checklist, and when an **agent is better**.',
      },
      {
        emoji: '🔗',
        text: '**Link only.** A seller who wants an offer gets a link to our own form and fills it in themselves. The plugin **never asks for or sends** their details.',
      },
      {
        emoji: '🤝',
        text: 'Every next step says what the site says: written offer within two working days of the viewing, **binding upon Kept for a week**, completion in as little as **two weeks**. No price.',
      },
      {
        emoji: '📊',
        text: 'Tool use is counted in **PostHog**: which tool and which assistant. **Never** what the person typed.',
      },
      {
        emoji: '🛡️',
        text: 'Every tool is **read-only**, with size limits on what the server accepts.',
      },
      {
        emoji: '🅿️',
        text: 'The **Pro** version for agents and investors is parked for now.',
      },
    ],
    cta: { label: 'Open the Enquiry log', href: '/quotes' },
    area: 'AI assistants',
    who: 'Sellers use it in ChatGPT or Claude; Sam and Ant see the enquiries it sends',
    value:
      'Sellers ask assistants before they ask an agent. Kept now gives them an honest, sourced plan, and a way to reach us that **never handles their personal details** in the chat.',
    prs: [174, 177, 178, 183],
    steps: [
      {
        title: 'A seller asks their assistant',
        surface: 'assistant',
        path: 'claude.ai',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Kept' },
          {
            kind: 'input',
            label: 'Message',
            value: 'I need to sell my late mum’s house by spring',
            target: true,
          },
        ],
        result: 'The assistant calls Kept’s **Plan a sale** tool.',
      },
      {
        title: 'They get a plan, with the honest line',
        surface: 'assistant',
        path: 'claude.ai',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Plan a sale with a reason or a deadline' },
          {
            kind: 'row',
            cells: ['Estate agent', 'Fees', 'Can it finish by your date?'],
          },
          {
            kind: 'row',
            cells: ['Cash buyer', 'Fees', 'Can it finish by your date?'],
          },
          {
            kind: 'text',
            text: 'If you can wait for the open market, an estate agent will usually get you more.',
            target: true,
          },
        ],
        result:
          'Figures come from the seller. The tools **never value** a home.',
      },
      {
        title: 'They press **Ask Kept for a written offer**',
        surface: 'assistant',
        path: 'claude.ai',
        action: 'click',
        screen: [
          {
            kind: 'text',
            text: 'We view every home first and send a written offer within two working days of the viewing.',
          },
          {
            kind: 'button',
            label: 'Ask Kept for a written offer',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'Our own page for their situation opens. They fill in the form **themselves**.',
      },
      {
        title: 'See it arrive in the **Enquiry log**',
        surface: 'dashboard',
        nav: 'Enquiry log',
        path: '/quotes/quote-123',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: 'Came from',
            text: 'AI assistant',
            target: true,
          },
          { kind: 'row', cells: ['Campaign', 'get_enquiry_link'] },
          { kind: 'row', cells: ['Landed on', '/probate'] },
        ],
        result:
          'The link names the assistant, so you can see which ones send real sellers.',
      },
    ],
  },
  {
    id: '2026-11-29-privacy-notice-v1-8',
    date: '2026-11-29',
    emoji: '🔐',
    title: 'Privacy notice v1.8',
    intro:
      'The privacy notice now names the AI service we really use, and drops a claim we cannot back.',
    bullets: [
      {
        emoji: '🤖',
        text: 'It names **OpenRouter** as the AI processor. Every model call has gone through it since 3 Oct.',
      },
      {
        emoji: '🚫',
        text: 'The **ICO registration** line is gone: Kept is not registered. The right to complain to the ICO stays.',
      },
      {
        emoji: '🧩',
        text: 'v1.7, the same week, covers **Kept in ChatGPT and Claude**: it takes no personal details, and its logs never hold what people type.',
      },
    ],
    area: 'Website',
    who: 'Sellers read it; Sam and Ant check it before any new data use',
    value:
      'A privacy notice that names the wrong processor, or claims a registration we do not have, is a legal risk. Now it says **what is true**.',
    prs: [179],
    steps: [
      {
        title: 'Open the privacy notice',
        surface: 'website',
        path: 'wearekept.co.uk/legal/privacy',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Vercel — website and application hosting.' },
          {
            kind: 'text',
            text: 'Neon — the database your record is stored in.',
          },
          {
            kind: 'text',
            text: 'OpenRouter — we pass submission details through OpenRouter to an AI model, to summarise them for our team.',
            target: true,
          },
        ],
        result:
          'OpenRouter sends each request on to the model we choose for that task.',
      },
      {
        title: 'Check the version at the bottom',
        surface: 'website',
        path: 'wearekept.co.uk/legal/privacy',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: 'Last updated 29 November 2026 · version 1.8',
            target: true,
          },
        ],
        result: 'Any new use of seller data changes this page first.',
      },
    ],
  },
  {
    id: '2026-11-29-website-copy-fixes',
    date: '2026-11-29',
    emoji: '🧽',
    title: 'Website fixes: only what is true',
    intro:
      'A sweep of the public site. Claims we cannot back are gone, and a few pages say things more clearly.',
    bullets: [
      {
        emoji: '🚫',
        text: '**No "ICO registered" claim** anywhere: footer, FAQs, situation pages, the proof band (now three cards) and five email footers.',
      },
      {
        emoji: '🏷️',
        text: '**No "indicative"**: the offer page title, its link preview and the regulatory page’s back link (now **Back to selling your property**).',
      },
      {
        emoji: '⚱️',
        text: 'Probate page: the **5 days to register a death** start when the medical examiner’s office says you can register.',
      },
      {
        emoji: '✉️',
        text: 'Every public page now has an **Email us** line in the footer.',
      },
      {
        emoji: '🔧',
        text: 'The stand-in pages used for ad tracking had shown **page not found** since 24 Oct. Fixed.',
      },
    ],
    area: 'Website',
    who: 'Sellers and agents read it; check the live page before briefing anyone',
    value:
      'A claim we cannot back is a risk with sellers and regulators. Now the site only says **what we can prove**.',
    prs: [164, 170, 172, 173, 180, 182],
    steps: [
      {
        title: 'Look at the footer on any page',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Email us: hello@example.co.uk', target: true },
          {
            kind: 'text',
            text: 'Kept is a UK cash property buyer, not an FCA-authorised firm.',
          },
        ],
        result: 'No ICO line. The mailbox is the brand’s one live address.',
      },
      {
        title: 'Read **Are you regulated?** on /sell',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: 'Are you regulated?',
            text: 'Cash property buying is unregulated by the FCA. We are members of the Property Redress Scheme (PRS).',
            target: true,
          },
        ],
        result: 'The same fix is on /agents and every situation page.',
      },
      {
        title: 'Check the death registration step on /probate',
        surface: 'website',
        path: 'wearekept.co.uk/probate',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: 'Register the death',
            text: 'Within 5 days of the medical examiner’s office confirming you can register, unless a coroner is involved.',
            target: true,
          },
        ],
        result:
          'It also tells people to ask their register office for the exact date.',
      },
    ],
  },
  {
    id: '2026-11-28-ai-readable-site',
    date: '2026-11-28',
    emoji: '🤖',
    title: 'AI assistants can read the site properly',
    intro:
      'When someone asks an assistant about selling a hard home, we want Kept to be the source it quotes.',
    bullets: [
      {
        emoji: '🗺️',
        text: '**/llms.txt**: a plain-text map of the site, our promise and the guides, made for assistants.',
      },
      {
        emoji: '📄',
        text: 'Every published guide has a **plain-text copy** for assistants to read.',
      },
      {
        emoji: '❓',
        text: 'The six situation pages carry their **FAQ** in a form search engines and assistants read. Same signed-off words as the page.',
      },
      {
        emoji: '🕷️',
        text: '**robots.txt** names AI crawlers on purpose. Private pages stay closed to them.',
      },
      {
        emoji: '🏷️',
        text: 'Links from the plugin carry the **assistant’s name**, so the Enquiry log can say which one sent a seller.',
      },
    ],
    area: 'AI assistants',
    who: 'Assistants read it; Sam and Ant see the result in the Enquiry log',
    value:
      'More sellers ask ChatGPT or Claude before anyone else. Clear, quotable pages make it more likely they are **sent to us**, with our promise stated correctly.',
    prs: [176, 181],
    steps: [
      {
        title: 'Open **/llms.txt**',
        surface: 'website',
        path: 'wearekept.co.uk/llms.txt',
        action: 'look',
        screen: [
          { kind: 'heading', text: '# Kept' },
          { kind: 'text', text: '## How we work' },
          { kind: 'text', text: '## For sellers' },
          { kind: 'text', text: '## Guides', target: true },
        ],
        result:
          'The plugin’s address is listed only once **MCP_PUBLIC_URL** is set on the website project.',
      },
      {
        title: 'See the assistant on an enquiry',
        surface: 'dashboard',
        nav: 'Enquiry log',
        path: '/quotes/quote-123',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: 'Came from',
            text: 'AI assistant',
            target: true,
          },
          { kind: 'row', cells: ['Landed on', '/sell'] },
        ],
        result: 'An enquiry an assistant sent us says so.',
      },
    ],
  },
  {
    id: '2026-11-28-under-the-hood',
    date: '2026-11-28',
    emoji: '🔧',
    title: 'Under the hood: November',
    intro: 'Fixes and housekeeping. Mostly you will not see them.',
    bullets: [
      {
        emoji: '🗺️',
        text: '**OS Places retired.** Its trial lapsed and every call was failing quietly. Address checks use postcodes.io; UPRNs come from PropertyData.',
      },
      {
        emoji: '🧯',
        text: '**Database updates look first.** `pnpm migrate` now stops if it would delete a table, after two open branches nearly deleted each other’s.',
      },
      {
        emoji: '🛡️',
        text: '**Security updates** to the site, dashboard, API and plugin: 30 known issues, now none.',
      },
      {
        emoji: '📝',
        text: 'Docs: the plugin project is named **kept-plugin**, with a tick-box go-live checklist.',
      },
      {
        emoji: '📐',
        text: 'A valuation **evidence note** on Land Registry fallback sales. A proposal, not a change. A second idea was dropped after the hold-out test.',
      },
      {
        emoji: '🔭',
        text: 'A research report on **AI and agents**, and what could apply to Kept.',
      },
    ],
    area: 'Behind the scenes',
    who: 'Nobody day to day; nothing to do',
    value:
      'Fewer silent failures and **no surprise data loss**. A quiet failure, like the dead OS Places key, costs leads you never know you missed.',
    prs: [123, 146, 162, 165, 171, 174],
    steps: [
      {
        title: 'Where you might notice: **Add an area** in Settings → Scouting',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Add an area' },
          {
            kind: 'input',
            label: 'Area',
            placeholder: 'e.g. Manchester · M14 · SK4 4QR',
            target: true,
          },
          { kind: 'button', label: 'Run scout now', variant: 'outline' },
        ],
        result:
          'Suggestions as you type are now checked with postcodes.io. Nothing else changes for you.',
      },
    ],
  },
  {
    id: '2026-11-23-whatsapp-paste-only',
    date: '2026-11-23',
    emoji: '📋',
    title: 'WhatsApp leads: paste them in',
    intro:
      'The WhatsApp bridge is gone. To add a lead from WhatsApp, paste the message.',
    bullets: [
      {
        emoji: '🚫',
        text: 'The **bridge** that read WhatsApp groups was removed. It used an unofficial WhatsApp client, which risks the number being **banned**.',
      },
      {
        emoji: '📋',
        text: '**Paste a message** on the intake page. Kept turns it into a Scout lead, or a card for you to check.',
      },
      {
        emoji: '🔒',
        text: 'Nothing reads WhatsApp on its own now. The official route needs a **founder decision** first.',
      },
    ],
    cta: { label: 'Paste a message', href: '/intake' },
    area: 'Scout',
    who: 'Sam and Ant, when a lead comes in on WhatsApp',
    value:
      'Keeps the business WhatsApp number **safe from a ban**. Losing the number would cut off sellers and agents who message us.',
    prs: [159],
    steps: [
      {
        title: 'Go to **/intake** and paste the message',
        surface: 'dashboard',
        path: '/intake',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Paste a message' },
          {
            kind: 'input',
            label: 'Message',
            value: '3 bed terrace, probate sale, quick sale wanted',
            target: true,
          },
          { kind: 'input', label: 'Group name (optional)' },
          { kind: 'button', label: 'Submit', variant: 'primary' },
        ],
        result: 'Add the group and sender if you know them.',
      },
      {
        title: 'Press **Submit**',
        surface: 'dashboard',
        path: '/intake',
        action: 'click',
        screen: [
          { kind: 'input', label: 'Sender (optional)', value: 'Sample Agent' },
          { kind: 'button', label: 'Submit', variant: 'primary', target: true },
        ],
        result:
          'It says **Parsed into a ScoutLead**, or that it is queued for you to check.',
      },
      {
        title: 'Find it under **Recent intake**',
        surface: 'dashboard',
        path: '/intake',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Recent intake' },
          {
            kind: 'row',
            cells: ['Paste', '3 bed terrace, probate sale…', 'View lead'],
            badge: 'Parsed',
            tone: 'green',
            target: true,
          },
        ],
        result: '**View lead** opens it in Scout.',
      },
    ],
  },
  {
    id: '2026-11-23-kept-tab-icon',
    date: '2026-11-23',
    emoji: '🔖',
    title: 'The Kept k. in your browser tab',
    intro:
      'The site and the dashboard still had the template’s icon. Both now show the Kept **k.**',
    bullets: [
      {
        emoji: '🌿',
        text: 'Forest **k**, wax dot, cream ground. Drawn from the site’s own typeface, so it matches the wordmark.',
      },
      {
        emoji: '🌐',
        text: 'Every public page gets it, not only the home page.',
      },
      {
        emoji: '📱',
        text: 'It is also the icon when someone saves the site to a phone’s home screen.',
      },
    ],
    area: 'Website',
    who: 'Everyone who opens the site or the dashboard; nothing to do',
    value:
      'Sellers see **our brand**, not a template’s, even in a crowded row of tabs. Small, but it looks like a real company.',
    prs: [161],
    steps: [
      {
        title: 'Look at the browser tab',
        surface: 'website',
        path: 'wearekept.co.uk',
        action: 'look',
        screen: [
          {
            kind: 'tabs',
            items: ['k.  Kept', 'k.  Kept dashboard'],
            active: 0,
            target: true,
          },
          { kind: 'text', text: 'The same k. on the site and the dashboard.' },
        ],
        result: 'If you still see the old icon, reload the page once.',
      },
    ],
  },
];
