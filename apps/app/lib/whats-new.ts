/**
 * What's New — the release notes behind the login "moment of joy" popup.
 *
 * HOW TO ANNOUNCE A FEATURE: add an entry to the TOP of WHATS_NEW with a
 * fresh `id`. The popup shows the newest entry once to each of us, on
 * whichever phone or computer they open first (app/api/whats-new), so a new
 * id = a new moment for everyone at next login.
 *
 * Copy rules (the founders read fast, one is dyslexic): short lines, bold
 * keywords, one emoji per bullet, playful but concrete — say what they can
 * DO now, not what was implemented.
 */

export type WhatsNewEntry = {
  /** Stable slug — changing it re-shows the popup to everyone. */
  id: string;
  /** ISO date, display only. */
  date: string;
  emoji: string;
  title: string;
  intro: string;
  bullets: { emoji: string; text: string }[];
  cta?: { label: string; href: string };
};

/** Newest first. The popup shows index 0. */
export const WHATS_NEW: WhatsNewEntry[] = [
  {
    id: '2026-12-27-calls-made-easy',
    date: '2026-12-27',
    emoji: '📞',
    title: 'Calls that look after themselves',
    intro: 'Sellers pick the time. You say yes. Then just talk.',
    bullets: [
      {
        emoji: '📅',
        text: 'Set **your hours** once. Sellers **pick a time** from our text. No calendar to open up.',
      },
      {
        emoji: '👍',
        text: 'You get a text. Reply **YES** and it goes **in your calendar**. Until then we only tell them it is **held**.',
      },
      {
        emoji: '⏰',
        text: 'Your phone **buzzes ten minutes before** a call.',
      },
      {
        emoji: '🎙️',
        text: 'After a call, tap **Say how it went** and talk. Kept **writes the note** and fills in their page. You check it, then save.',
      },
    ],
    cta: { label: 'Set your hours', href: '/settings/booking' },
  },
  {
    id: '2026-12-27-low-balance-check',
    date: '2026-12-27',
    emoji: '🔋',
    title: 'We tell you before it runs out',
    intro: 'Every morning, Kept checks the services that run on credit.',
    bullets: [
      {
        emoji: '💬',
        text: '**Texts:** you both get an email when the **Twilio balance** is under 5.',
      },
      {
        emoji: '🤖',
        text: '**AI:** you get an email when **OpenRouter** has **no credit**.',
      },
      {
        emoji: '✉️',
        text: '**Email:** you hear when most of the **free Resend allowance** is used.',
      },
      {
        emoji: '✅',
        text: 'The email says **what to press**. The card on Home **closes itself** once it is fixed.',
      },
    ],
  },
  {
    id: '2026-12-26-a-fresh-look',
    date: '2026-12-26',
    emoji: '✨',
    title: 'A fresh look, and nothing gets lost',
    intro: 'Same sellers, same jobs. Easier to read, and harder to miss one.',
    bullets: [
      {
        emoji: '⏰',
        text: 'A call you booked goes to the **top of the list** when it is time. Reminders **skip weekends and bank holidays**.',
      },
      {
        emoji: '🏡',
        text: 'Seen a home? Say **how the viewing went**. Kept then tells you the day to **send the offer**.',
      },
      {
        emoji: '🔎',
        text: '**Find** knows every seller, home and page, even with a **spelling mistake**. Pages have plainer names now, and it knows the **old names** too.',
      },
      {
        emoji: '📶',
        text: '**No signal?** Carry on. How a call went is **kept on your phone**, and saved when you are back online.',
      },
    ],
    cta: { label: 'Open Home', href: '/' },
  },
  {
    id: '2026-12-24-one-list-one-thread',
    date: '2026-12-24',
    emoji: '🏠',
    title: 'One list. One thread.',
    intro:
      'Home shows who needs you. Deal with someone and they leave the list.',
    bullets: [
      {
        emoji: '🔢',
        text: '**Ask Kept** and **Today** are now one screen, called **Home**. The big number, the red badge and the list always match.',
      },
      {
        emoji: '👍',
        text: 'Tap **Call**, then say **how it went**. The next step **books itself**, and they are off your list until then.',
      },
      {
        emoji: '💬',
        text: 'Every **text, email and call** with a seller is in **one thread**. Write back from there too.',
      },
      {
        emoji: '🧹',
        text: 'Sellers gone quiet? Go through them **one at a time**. Book a date, or let them go.',
      },
      {
        emoji: '❓',
        text: 'A text from a **number we do not know** shows on Home too. You say **whose it is**.',
      },
      {
        emoji: '↩️',
        text: 'Tapped the wrong thing? Press **Undo**.',
      },
    ],
    cta: { label: 'Open Home', href: '/' },
  },
  {
    id: '2026-12-24-calmer-today',
    date: '2026-12-24',
    emoji: '🧘',
    title: 'A calmer Today page',
    intro: 'The numbers now match, and the long list is in groups.',
    bullets: [
      {
        emoji: '🔴',
        text: 'The red number is **sellers to chase**. It goes down as you book their **next step**.',
      },
      {
        emoji: '💬',
        text: 'Each seller card shows the **latest update**. Sellers **waiting for your reply** come first.',
      },
      {
        emoji: '🗂️',
        text: 'Everything else sits in **a few groups**. Tap one to open it.',
      },
      {
        emoji: '✌️',
        text: 'No more repeats. “Stuck” warnings are gone from Today, because those sellers are **already on the list**.',
      },
    ],
    cta: { label: 'Open Home', href: '/' },
  },
  {
    id: '2026-12-22-inbox-chat',
    date: '2026-12-22',
    emoji: '📬',
    title: 'The Inbox reads like a chat',
    intro: 'You see what they said, not our own email over and over.',
    bullets: [
      {
        emoji: '✂️',
        text: 'Replies show **only the new words**. The old email under them is one tap away.',
      },
      {
        emoji: '👤',
        text: 'The seller’s **name and home** are at the top, not just an email address.',
      },
      {
        emoji: '✍️',
        text: 'The **reply box stays at the bottom** of the screen. No more scrolling to find it.',
      },
      {
        emoji: '🟠',
        text: '**Waiting for you**, at the top, shows who still needs an answer.',
      },
    ],
    cta: { label: 'Open the Inbox', href: '/inbox' },
  },
  {
    id: '2026-12-22-holiday-text',
    date: '2026-12-22',
    emoji: '🎄',
    title: 'A holiday text for sellers',
    intro: 'While you are away, the second text says when you are back.',
    bullets: [
      {
        emoji: '💬',
        text: 'Sellers get a **thank you** and the **day you are back**, not “is later today better?”.',
      },
      {
        emoji: '📅',
        text: 'It is **on now**, with **Monday 4 January**. It **stops by itself** that day.',
      },
      {
        emoji: '✏️',
        text: 'Change the **words**, the **date**, or switch it off in **Settings → Messages**.',
      },
    ],
    cta: { label: 'Open Messages', href: '/settings/messages' },
  },
  {
    id: '2026-12-20-card-text-button',
    date: '2026-12-20',
    emoji: '📱',
    title: 'Text a seller from the card',
    intro: 'The seller card now has a Text button and a proper chat screen.',
    bullets: [
      {
        emoji: '📱',
        text: 'A **Messages** button next to Call. It opens the **chat full screen**, like your phone’s messages.',
      },
      {
        emoji: '📩',
        text: 'The **last few messages** are on the card too.',
      },
      {
        emoji: '📅',
        text: 'A **booked call** shows at the top of the card.',
      },
      {
        emoji: '💷',
        text: 'On **New** and **Talking** cards, the offer, money and investor parts **fold away** until you need them.',
      },
    ],
    cta: { label: 'Open the pipeline', href: '/pipeline' },
  },
  {
    id: '2026-12-20-ask-kept-charts',
    date: '2026-12-20',
    emoji: '📊',
    title: 'Ask Kept now draws charts',
    intro: 'Ask a numbers question and get a picture back, not just words.',
    bullets: [
      {
        emoji: '📈',
        text: 'Ask **“leads by week”** for a bar chart, split by **where they came from**.',
      },
      {
        emoji: '🪜',
        text: 'Ask **“where do leads drop out?”** to see the **biggest drop** and why we lost them.',
      },
      {
        emoji: '📞',
        text: 'Ask **“who should I call today?”** for a **numbered call list**. Tap a name to open the card.',
      },
      {
        emoji: '🔢',
        text: 'Every number is **counted from the pipeline**, never guessed by the AI. Questions **never change anything**.',
      },
    ],
    cta: { label: 'Open Ask Kept', href: '/' },
  },
  {
    id: '2026-12-20-text-number',
    date: '2026-12-20',
    emoji: '☎️',
    title: 'Seller calls go to Ant',
    intro: 'The Kept text number now takes calls too, and has its own page.',
    bullets: [
      {
        emoji: '📞',
        text: 'A seller who **rings the text number** is put through to **Ant’s mobile**. You see the seller’s own number.',
      },
      {
        emoji: '✏️',
        text: '**Change who takes calls** any time in **Settings → Text number**.',
      },
      {
        emoji: '💬',
        text: 'No answer? They hear **“please text us, we reply within 24 hours”**.',
      },
      {
        emoji: '✅',
        text: 'One page shows **if it’s all working**, with a **Connect** button and a **test text**.',
      },
    ],
    cta: {
      label: 'Open Settings → Text number',
      href: '/settings/text-number',
    },
  },
  {
    id: '2026-12-20-seller-texts',
    date: '2026-12-20',
    emoji: '📱',
    title: 'Sellers get a text in a minute',
    intro: 'Every new enquiry with a mobile hears from Kept straight away.',
    bullets: [
      {
        emoji: '⚡',
        text: 'A **first text within a minute** of every enquiry, 8am to 9pm.',
      },
      {
        emoji: '🤖',
        text: 'The **assistant asks four things**: address, why selling, full name, a time to call. Then it sends your **booking link**.',
      },
      {
        emoji: '🚫',
        text: '**Never a price.** Anything odd and it stops and emails you.',
      },
      {
        emoji: '💬',
        text: 'Every text and email is on the card under **Messages**. **Reply from there**, no phone needed.',
      },
      {
        emoji: '🎛️',
        text: '**Edit every text we send** in **Settings → Messages**, or switch it off.',
      },
      {
        emoji: '🧪',
        text: '**A/B test** the first text. See which gets more replies, keep the winner in one tap.',
      },
    ],
    cta: { label: 'Open Settings → Messages', href: '/settings/messages' },
  },
  {
    id: '2026-12-20-phone-app',
    date: '2026-12-20',
    emoji: '📱',
    title: 'Kept is on your phone',
    intro: 'Ask it anything. Get a buzz the moment a lead lands.',
    bullets: [
      {
        emoji: '✨',
        text: '**Ask Kept** is the new home: type or speak a question, like “Who do I call today?”',
      },
      {
        emoji: '🧭',
        text: 'It **opens the right page**, shows the cards, and sets up a change for **one tap**.',
      },
      {
        emoji: '🔔',
        text: '**Alerts** for new leads, seller emails and booked calls. Turn on in **Settings → Phone app**.',
      },
      {
        emoji: '🏠',
        text: 'Add it to your **home screen**: no app store, no cost.',
      },
      {
        emoji: '👆',
        text: 'On a phone: **swipe** through the pipeline, and a card shows **Call** first.',
      },
    ],
    cta: { label: 'Set up my phone', href: '/settings/phone' },
  },
  {
    id: '2026-12-20-chase-steps',
    date: '2026-12-20',
    emoji: '🎯',
    title: 'Three tries, then let go',
    intro: 'Sellers who never answer stop clogging the board.',
    bullets: [
      {
        emoji: '🔢',
        text: 'Each New card shows **Try 1 of 3**. A call with no answer, a WhatsApp or an email is a try.',
      },
      {
        emoji: '📅',
        text: 'The **next try books itself**: tomorrow, then in 3 days.',
      },
      {
        emoji: '👋',
        text: 'After 3 tries, tap **Close: no reply**. Bring them back any time.',
      },
      {
        emoji: '✍️',
        text: 'Write your own **WhatsApp message** in **Settings → Messages**.',
      },
      {
        emoji: '📊',
        text: 'Numbers now show **who gave a phone number**, Talking and Completed.',
      },
      {
        emoji: '🐛',
        text: 'Fixed: finished website enquiries now land in **New**, not Talking.',
      },
    ],
    cta: { label: 'Open the pipeline', href: '/pipeline' },
  },
  {
    id: '2026-12-19-dont-count-me',
    date: '2026-12-19',
    emoji: '🙈',
    title: 'Your own visits can stop counting',
    intro:
      'One switch per browser, and testing the site no longer shows up as customers.',
    bullets: [
      {
        emoji: '🔗',
        text: 'Open **wearekept.co.uk/internal** and press **Don’t count this browser**.',
      },
      {
        emoji: '📱',
        text: 'Do it **once in every browser** you use: phone, laptop, work computer.',
      },
      {
        emoji: '📊',
        text: 'PostHog leaves your visits **out of the numbers**.',
      },
      {
        emoji: '🎯',
        text: 'Your test enquiries are **not reported to Google or Meta** as leads.',
      },
    ],
  },
  {
    id: '2026-12-13-pipeline-six',
    date: '2026-12-13',
    emoji: '🚀',
    title: 'The pipeline got faster',
    intro: 'Six things to save you clicks and keep sellers from going quiet.',
    bullets: [
      {
        emoji: '📞',
        text: '**Call and WhatsApp from the board.** No need to open the card first.',
      },
      {
        emoji: '🔎',
        text: '**Find a seller** by postcode, name or phone, at the top of Pipeline.',
      },
      {
        emoji: '⏸️',
        text: '**Not now.** Tap ✕ Remove, then pick 1, 3 or 6 months. They come back on Home on that date.',
      },
      {
        emoji: '🔁',
        text: '**Cards move on by themselves.** A seller who books a call or emails us moves from New to Talking.',
      },
      {
        emoji: '📊',
        text: '**Numbers tab.** New sellers, reached in 24 hours, calls, viewings, offers, and why we lost them.',
      },
      {
        emoji: '✨',
        text: '**A one-line AI summary** on each card, updated when something changes. For you only.',
      },
    ],
  },
  {
    id: '2026-12-13-avm-own-sale',
    date: '2026-12-13',
    emoji: '🏠',
    title: 'The valuation now knows what the home itself sold for',
    intro:
      "Most of the big misses were flats on estates and small homes among bigger ones. Nearby sales cannot see that. The home's own last sale can.",
    bullets: [
      {
        emoji: '📜',
        text: "**Its own last sale counts now.** Brought up to today's prices with the local price index, then blended with the nearby sales.",
      },
      {
        emoji: '⚖️',
        text: '**Recent sale, bigger say.** Sold in the last 12 years: **60%** of the figure. Older: **30%**.',
      },
      {
        emoji: '🎯',
        text: '**Tested on 208 real sales first.** Typical error fell from **13.8% to 9.7%**. Flats: **19.7% to 12.0%**.',
      },
      {
        emoji: '🔍',
        text: "**See it on the lead page,** under the source trail: the sale, today's price, and what nearby sales alone said.",
      },
      {
        emoji: '📏',
        text: '**An honest range under the figure.** "8 in 10 homes like this sell within ±16%", measured on real sales for each kind of home. **Just for you two**, never a seller.',
      },
      {
        emoji: '🧱',
        text: "**No nearby sales still means no valuation.** The home's own sale never values on its own.",
      },
    ],
  },
  {
    id: '2026-12-13-changelog',
    date: '2026-12-13',
    emoji: '🗂️',
    title: 'Every change, with a guide that shows you how',
    intro:
      'Six months of changes in one place. Each one says why it matters and plays a short walk-through of the screens. Ant can comment on any of them.',
    bullets: [
      {
        emoji: '🗂️',
        text: '**Changelog** in the sidebar. Every change since June, newest first, grouped by month.',
      },
      {
        emoji: '▶️',
        text: 'Open one and press **Play**. A pointer shows where to click, step by step.',
      },
      {
        emoji: '💡',
        text: '**Why it matters** sits at the top of each change: the time, money or risk it saves.',
      },
      {
        emoji: '💬',
        text: '**Comments** under every change. Say what works and what does not.',
      },
      {
        emoji: '🧭',
        text: 'Every new change from now on arrives with its own guide. The popup links to it.',
      },
    ],
    cta: { label: 'Open the changelog', href: '/changelog' },
  },
  {
    id: '2026-12-13-marketing-access',
    date: '2026-12-13',
    emoji: '📣',
    title: 'A login for your ads person',
    intro:
      'The person running your Google and Meta ads can now sign in and see one page. Not the whole dashboard.',
    bullets: [
      {
        emoji: '➕',
        text: '**Settings → Marketing access.** Type their email, press **Give access**. No Vercel, no deploy.',
      },
      {
        emoji: '📊',
        text: '**They see the Marketing report.** Every enquiry, the **advert, campaign and keyword** it came from, and its **stage now**.',
      },
      {
        emoji: '📇',
        text: '**Contact details are on it** (name, phone, email, address), as you asked. So get an NDA signed first.',
      },
      {
        emoji: '🔒',
        text: '**They do not see** offers, valuations, notes, the email log or Settings. They cannot change or send anything.',
      },
      {
        emoji: '🚪',
        text: '**Remove** takes them off straight away. Do it the day the work ends.',
      },
    ],
    cta: { label: 'Open Marketing access', href: '/settings/marketing-access' },
  },
  {
    id: '2026-12-13-avm-worst-misses',
    date: '2026-12-13',
    emoji: '🎯',
    title: 'Where the valuation misses worst, and why',
    intro:
      'The monthly accuracy check gave one headline number. Now it also shows the worst misses and what they have in common.',
    bullets: [
      {
        emoji: '📉',
        text: '**Valuation accuracy → Worst misses.** The worst tenth of the matched sales, each with its estimate, its sale price and the gap.',
      },
      {
        emoji: '🧮',
        text: '**What they share, counted by code.** How many of the worst are flats, had no verified size or had few comps, set against **all** matched sales.',
      },
      {
        emoji: '🤖',
        text: '**A model reads them once a month.** It points at a combination and writes the words. **Code does the counting**, and a pattern that does not hold up is dropped.',
      },
      {
        emoji: '🧪',
        text: '**Each note ends with "To test first".** It is a guess to try on past sales. **Nothing here changes the valuation.**',
      },
      {
        emoji: '⏳',
        text: '**It needs 30 matched sales** before it says anything. Until then the page tells you how many there are.',
      },
      {
        emoji: '☎️',
        text: '**Also new today:** Auctions → **Worth a call**, the unsold lots sorted for you every morning.',
      },
    ],
    cta: { label: 'Open Valuation accuracy', href: '/appraisals/backtest' },
  },
  {
    id: '2026-12-13-unsold-lots-worth-a-call',
    date: '2026-12-13',
    emoji: '☎️',
    title: 'Unsold lots, sorted: who is worth a call',
    intro:
      'The unsold list was 400 rows of addresses. Now each lot is read for you every morning and the best ones rise to the top, with the reason beside them.',
    bullets: [
      {
        emoji: '⭐',
        text: '**Auctions → Worth a call.** The short list, best first: about **30 homes out of 420** on day one.',
      },
      {
        emoji: '🏷️',
        text: '**The reason is on the row.** Executor sale, vacant, needs work, **failed at 2 sales**, guide cut, days unsold.',
      },
      {
        emoji: '💷',
        text: '**Real sold prices beside the guide.** The middle Land Registry price for that kind of home nearby. It is a sorting aid, **not a valuation**.',
      },
      {
        emoji: '⚠️',
        text: '**Amber "Check" flags** for a short lease, cash buyers only, structural trouble or knotweed. Those stay off the short list.',
      },
      {
        emoji: '📞',
        text: '**The branch phone number** is on each row. You ring the auctioneer. Nothing is sent for you.',
      },
      {
        emoji: '🆓',
        text: '**Still free.** No paid lookups and no AI calls. Clive Emson lots have less detail, so few of them make the short list yet.',
      },
    ],
    cta: { label: 'Open Auctions', href: '/auctions' },
  },
  {
    id: '2026-12-13-unsold-auction-lots',
    date: '2026-12-13',
    emoji: '🔨',
    title: 'Unsold auction lots, every morning',
    intro:
      'A home that went to auction and did not sell has a full address, a seller in a hurry, and a named firm to ring. You now get a list of them, free.',
    bullets: [
      {
        emoji: '📋',
        text: '**Auctions → Unsold lots, still available.** Read each morning from **Auction House UK** (about 400 lots) and **Clive Emson** (about 30, the south).',
      },
      {
        emoji: '📍',
        text: '**Your scan areas come first.** A new lot in one of them raises a card on your actions list.',
      },
      {
        emoji: '☎️',
        text: '**Ring the auctioneer, not the owner.** Each row shows the branch and links to the lot. Nothing is sent for you.',
      },
      {
        emoji: '✅',
        text: 'Tick **Contacted** or **Not for us** to clear a row. A lot that sells drops off by itself.',
      },
      {
        emoji: '💷',
        text: '**No cost.** No paid lookups and no AI calls. Savills and Allsop are not covered yet.',
      },
    ],
    cta: { label: 'Open Auctions', href: '/auctions' },
  },
  {
    id: '2026-12-10-probate-notices',
    date: '2026-12-10',
    emoji: '📜',
    title: 'The scout can see inherited homes now',
    intro:
      'Probate notices were being found and then thrown away. Every stored lead was a home already listed for sale. That is fixed.',
    bullets: [
      {
        emoji: '🏠',
        text: '**Probate notices in your scan areas** now reach the Scout page. Up to **10 a run**. These homes are not on the market yet.',
      },
      {
        emoji: '✉️',
        text: 'Each one shows **who to write to**: the firm handling the estate. Plus the **date claims close** and a link to the notice.',
      },
      {
        emoji: '🧹',
        text: '**Care homes and overseas addresses are dropped.** The address comes from the notice’s own address field, not a guess.',
      },
      {
        emoji: '💷',
        text: 'Each notice costs **a few paid PropertyData lookups** (about 4 to 6). Capped at 10 notices a run. Run the scout from **Settings → Scouting** to see them.',
      },
    ],
    cta: { label: 'Open Scout', href: '/leads' },
  },
  {
    id: '2026-12-05-one-pipeline',
    date: '2026-12-05',
    emoji: '🧭',
    title: 'One pipeline for every seller',
    intro:
      'Quotes and Pipeline were two lists of the same people. Now there is one. Every enquiry gets a card the moment it arrives.',
    bullets: [
      {
        emoji: '📥',
        text: '**Every enquiry lands in the Pipeline**, at **New**. Website, Facebook and Instagram forms, agents. No more waiting for a “yes”.',
      },
      {
        emoji: '🔭',
        text: '**Leads is now Scout.** Found one worth chasing? Tap **Move to pipeline**.',
      },
      {
        emoji: '🏷️',
        text: '**Every card says where they came from**: Facebook form, Website · Google Ads, Agent, Scout.',
      },
      {
        emoji: '✕',
        text: '**Remove** a card in one tap (spam, test, duplicate). It moves to Closed. Nothing is deleted.',
      },
      {
        emoji: '⏱️',
        text: 'New cards show a **timer**: green in the first hour, amber up to 24 hours, **red after**.',
      },
      {
        emoji: '📞',
        text: 'Every card has **Call**, **WhatsApp** and **Email** buttons. WhatsApp opens on your phone with a short draft. **Nothing sends until you press Send.**',
      },
      {
        emoji: '📅',
        text: 'Give every seller a **next step and a date**. No next step, or overdue? The card goes **red** and shows up on **Home**.',
      },
      {
        emoji: '📳',
        text: 'A new **Meta lead emails you straight away**, so your phone buzzes.',
      },
      {
        emoji: '🗂️',
        text: '**Quotes is now the Enquiry log** (under Comms). The form answers open from each card.',
      },
    ],
    cta: { label: 'Open the Pipeline', href: '/pipeline' },
  },
  {
    id: '2026-12-03-scout-tune-up',
    date: '2026-12-03',
    emoji: '🔧',
    title: 'The scout got a tune-up',
    intro:
      'Three small things were quietly wrong. All three are fixed. The scout can now be measured, and the full research report on what to improve next is in the repo.',
    bullets: [
      {
        emoji: '🏚️',
        text: 'The **“ripe for modernisation”** check now reads the **listing’s own description**. Before, it only saw the address, so “needs full modernisation” in a blurb never counted.',
      },
      {
        emoji: '📊',
        text: 'The **weekly review** now shows the **real number of new leads**. It was reading zero every week.',
      },
      {
        emoji: '🚦',
        text: 'Source health now counts **3 core sources**, not 4. The court probate source can never go live, and the **short-lease scan** is off until it has real data.',
      },
      {
        emoji: '🔎',
        text: 'The scout now **checks its own quotes**. When the model says a listing shows a motivated seller, the code checks the words it quoted are **really in the listing**, and counts the ones that are not.',
      },
      {
        emoji: '📝',
        text: 'New: a **test set** you can run by hand. Label about 100 listing blurbs once, and it tells you **how often the scout agrees with you**. Guide: `packages/scouting/evals/README.md`.',
      },
      {
        emoji: '🧊',
        text: 'Every lead’s **first score is now frozen**. Later re-scores and star ratings used to overwrite it, so nobody could check whether the scout’s first call was right. **One step needed from you:** run `pnpm migrate:add-only` to add the new table.',
      },
      {
        emoji: '⚖️',
        text: 'The scout no longer **pays twice for the same fact**. A repossession on the repossessed list used to earn extra points when its blurb also said “repossessed”. Now the listing text only adds points for something **the list did not already say**. Some leads will score a little lower from the next scout run.',
      },
      {
        emoji: '🔢',
        text: 'One command prints the **five numbers** the report asks for: leads per source, leads with no house number, company leads on a registered office, rated and converted leads, and which model the scout uses. See `scripts/scout-numbers.mts`.',
      },
    ],
    cta: { label: 'See leads', href: '/leads' },
  },
  {
    id: '2026-12-01-book-a-call',
    date: '2026-12-01',
    emoji: '📅',
    title: 'Sellers can book a call themselves',
    intro:
      'No more emails back and forth to find a slot. Paste a booking link once and sellers pick a time in your calendar.',
    bullets: [
      {
        emoji: '🔗',
        text: 'In **Google Calendar**, press **Create → Appointment schedule**. Copy its link into **Settings → Booking** and tick **Show it to sellers**.',
      },
      {
        emoji: '🙋',
        text: 'Sellers see **Book a call** right after they enquire, in our **“We have your details” email**, and on their **track page** until a call is booked.',
      },
      {
        emoji: '📋',
        text: 'Every **quote** has a **Copy booking link** button for your replies and texts.',
      },
      {
        emoji: '✅',
        text: 'Bookings land in **Ant’s calendar**, and show up on the **quote**, in **Actions** and on the seller’s **track page** by themselves.',
      },
    ],
    cta: { label: 'Set up booking', href: '/settings/booking' },
  },
  {
    id: '2026-11-27-more-mailboxes',
    date: '2026-11-28',
    emoji: '📮',
    title: 'Every Kept mailbox can feed the email log',
    intro:
      'Add a colleague’s or a shared Kept mailbox, and its deal emails land on the deal too.',
    bullets: [
      {
        emoji: '➕',
        text: 'Go to **Settings → Google → Other Kept mailboxes** and press **Add a mailbox**.',
      },
      {
        emoji: '👯',
        text: 'Same email in two mailboxes? It is stored **once**.',
      },
      {
        emoji: '🔒',
        text: 'Extra mailboxes are for the **email log only**. Drafts, calendar and Drive stay on the main account.',
      },
      {
        emoji: '🧭',
        text: '**Email log** now has its own spot in the menu, under Pipeline.',
      },
    ],
    cta: { label: 'Add a mailbox', href: '/settings/google' },
  },
  {
    id: '2026-11-27-where-enquiries-came-from',
    date: '2026-11-27',
    emoji: '🧭',
    title: 'See which advert brought each enquiry',
    intro:
      'Every enquiry from the website now says where the person came from.',
    bullets: [
      {
        emoji: '📍',
        text: 'Open any quote. A new **Came from** card names the source: **Google Ads**, **Facebook / Instagram**, a search, or another site.',
      },
      {
        emoji: '📊',
        text: 'The Quotes page has a new table: **enquiries, accepted offers and deals** for each source.',
      },
      {
        emoji: '🍪',
        text: 'It counts **everyone**, including people who say no to cookies. Google and Meta only count the ones who say yes.',
      },
      {
        emoji: '🏷️',
        text: 'Want the **advert’s name** too? Tag the ad’s link once. The advert itself does not change.',
      },
      {
        emoji: '🕰️',
        text: 'Older enquiries show **Not recorded**. It starts now.',
      },
      {
        emoji: '📝',
        text: '**Meta Instant Forms** show as **Meta ads** once the Meta setup is done.',
      },
    ],
    cta: { label: 'Open Quotes', href: '/quotes' },
  },
  {
    id: '2026-11-27-meta-leads',
    date: '2026-11-27',
    emoji: '📥',
    title: 'Facebook and Instagram leads land in Quotes',
    intro:
      'Someone fills in a form on one of our ads. They now show up here on their own. No more copying from Meta.',
    bullets: [
      {
        emoji: '⚡',
        text: 'A lead from a Meta **instant form** appears in **Quotes** within seconds.',
      },
      {
        emoji: '🔔',
        text: 'You get a **New Meta lead** card with their phone, email and answers. It is due in **24 hours**.',
      },
      {
        emoji: '🧹',
        text: 'Every **30 minutes** Kept checks Meta for anything it missed. If Meta stops answering, **you get told**.',
      },
      {
        emoji: '🤝',
        text: '**Nothing is sent to the seller.** First contact is still yours.',
      },
      {
        emoji: '🔧',
        text: 'It needs a **one-off setup** in Meta before it switches on. Steps are in docs/META-LEADS.md.',
      },
    ],
    cta: { label: 'Open Quotes', href: '/quotes' },
  },
  {
    id: '2026-11-23-deal-email-log',
    date: '2026-11-23',
    emoji: '📬',
    title: 'Your deal emails now file themselves',
    intro:
      'Kept reads your Gmail and puts each deal’s emails on its page. You do nothing.',
    bullets: [
      {
        emoji: '✉️',
        text: 'Emails with a deal’s **seller or solicitor** land on that deal on their own. So do the replies.',
      },
      {
        emoji: '🧾',
        text: 'Each one gets a **two-line read**: who wrote, what they said, and whether they are **waiting on us**.',
      },
      {
        emoji: '🏷️',
        text: 'Want something else logged? Put the **Kept/Log** label on it in Gmail. Stored emails get **Kept/Logged**, so you can see it worked.',
      },
      {
        emoji: '🧭',
        text: '**No guessing.** If the deal is not clear, the email waits in the log for one click from you.',
      },
      {
        emoji: '📨',
        text: '**Email the seller** and **Email the solicitor** buttons open a Gmail draft in the Kept account.',
      },
      {
        emoji: '🔒',
        text: 'It only reads. **Nothing is sent or drafted**, and the rest of your mailbox is left alone.',
      },
      {
        emoji: '🛠️',
        text: 'It needs **Google connected** in Settings. The email log page says if anything is missing.',
      },
    ],
    cta: { label: 'Open the email log', href: '/deals/email-log' },
  },
  {
    id: '2026-11-23-google-workspace',
    date: '2026-11-23',
    emoji: '🔗',
    title: 'Kept now talks to Google',
    intro:
      'Connect the Kept Google account once. Gmail, Calendar and Drive do the busywork.',
    bullets: [
      {
        emoji: '✉️',
        text: '**To Gmail drafts.** Reviewed emails land in your drafts. **You** press send.',
      },
      {
        emoji: '📅',
        text: '**Viewings in your calendar**, with an **Offer due** marker two working days later.',
      },
      {
        emoji: '📁',
        text: '**A Drive folder per deal**: Photos, Legal, Offer, Comps.',
      },
      {
        emoji: '🏷️',
        text: 'Mail from **sellers, solicitors and agents** gets labelled for you.',
      },
      {
        emoji: '☀️',
        text: 'A short **morning brief** in your inbox, and a **partner sheet** with no names or addresses.',
      },
    ],
    cta: { label: 'Connect Google', href: '/settings/google' },
  },
  {
    id: '2026-11-22-email-inbox',
    date: '2026-11-22',
    emoji: '📬',
    title: 'An inbox, and replies that arrive',
    intro:
      'Replies to our emails were bouncing: they went to an address with no mailbox. Fixed, and now you can see the whole conversation.',
    bullets: [
      {
        emoji: '↩️',
        text: '**Replies reach sam@wearekept.co.uk.** Every email the app sends now says where to reply.',
      },
      {
        emoji: '🗂️',
        text: '**New Inbox page:** every email we sent, one conversation per person.',
      },
      {
        emoji: '✍️',
        text: '**Reply from the app.** You write it, you send it. Nothing is sent for you.',
      },
      {
        emoji: '🔔',
        text: '**A card on Home** when a seller we know writes back (once inbound mail is connected).',
      },
      {
        emoji: '🚧',
        text: '**Bounced? You hear about it.** Each email shows Delivered or Bounced, and a bounce raises a card.',
      },
    ],
    cta: { label: 'Open the Inbox', href: '/inbox' },
  },
  {
    id: '2026-11-22-guide-editor',
    date: '2026-11-22',
    emoji: '✍️',
    title: 'Read, fix and approve guides in one place',
    intro:
      'The full guide, Counsel’s notes beside it, and the edit box right there.',
    bullets: [
      {
        emoji: '📖',
        text: '**Read full post** shows the **whole guide** as formatted text.',
      },
      {
        emoji: '🔎',
        text: '**Find in text** jumps straight to the line **Counsel** flagged.',
      },
      {
        emoji: '✏️',
        text: '**Edit** the title, Google description, body and closing line, then **Save**.',
      },
      {
        emoji: '✅',
        text: '**Save & approve** or **Save & publish**. Nothing goes live until you click Publish.',
      },
    ],
    cta: { label: 'Open guides', href: '/marketing/guides' },
  },
  {
    id: '2026-11-22-clear-all-keep-blogs',
    date: '2026-11-22',
    emoji: '🧹',
    title: 'Clear the decks in one click',
    intro:
      'Today piling up? Sweep it clean and keep only what needs a real read.',
    bullets: [
      {
        emoji: '🧹',
        text: '**Clear all** sits next to "When you have time" on **Home**.',
      },
      {
        emoji: '📝',
        text: '**Blog reviews stay.** Everything else is dismissed.',
      },
      {
        emoji: '↩️',
        text: 'Nothing is **deleted**. It asks before it clears.',
      },
    ],
    cta: { label: 'Go to Home', href: '/' },
  },
  {
    id: '2026-11-15-evidence-second-check',
    date: '2026-11-15',
    emoji: '🔎',
    title: 'The AVM now says when its own evidence disagrees',
    intro:
      'A narrow range is not the same as being right. Now the valuation flags it when the evidence argues with itself.',
    bullets: [
      {
        emoji: '📍',
        text: '**Nearest sales vs the rest:** flagged when 1–3 nearby sales sit **25%+** away from the wider area.',
      },
      {
        emoji: '🏷️',
        text: '**Its own last sale:** flagged when the estimate is **10%+** off what the home sold for (last 5 years, at today’s prices).',
      },
      {
        emoji: '🏠',
        text: '**Wrong kind of home:** flagged when the sheet says house but the **EPC says flat** (or detached vs terrace).',
      },
      {
        emoji: '✋',
        text: 'Flags **never change a number.** They put the quote in your review queue and say why.',
      },
    ],
  },
  {
    id: '2026-11-15-size-led-avm',
    date: '2026-11-15',
    emoji: '📐',
    title: 'The AVM now values by size when it can',
    intro:
      'Tested on 209 real sales first: valuations land closer to the real price.',
    bullets: [
      {
        emoji: '📏',
        text: 'When we know the home’s size, **£ per sq ft leads** the valuation (70%).',
      },
      {
        emoji: '🔍',
        text: 'Every nearby sale is now **sized from its EPC**, not just a handful.',
      },
      {
        emoji: '🎯',
        text: 'On the test: typical miss **15.6% → 12.3%**, and **44%** land within 10% (was 32%).',
      },
      {
        emoji: '🏷️',
        text: 'Look for **sqft_led** in a valuation’s sources to see it in action.',
      },
    ],
  },
  {
    id: '2026-11-15-leads-newest-first',
    date: '2026-11-15',
    emoji: '🗓️',
    title: 'Leads now show when they came in',
    intro: 'Open Leads and the freshest ones are on top.',
    bullets: [
      { emoji: '🆕', text: 'Leads are ordered **newest first**.' },
      { emoji: '📅', text: 'Every lead says the **date it was added**.' },
      { emoji: '⏱️', text: '**Last scout run** sits at the top of the page.' },
      { emoji: '🏆', text: 'Want the best first? Tap **Top score**.' },
    ],
    cta: { label: 'See your leads', href: '/leads' },
  },
  {
    id: '2026-10-24-ad-tracking',
    date: '2026-10-24',
    emoji: '🎯',
    title: 'Ads can now see the whole journey',
    intro:
      'Google and Meta now hear about every step, so the ads can learn who to find.',
    bullets: [
      {
        emoji: '📨',
        text: 'Every form sent fires **generate_lead** (Meta gets **Lead**).',
      },
      {
        emoji: '👣',
        text: 'Every **form step** is an event too, for building conversions.',
      },
      {
        emoji: '🔐',
        text: '**Offer, timeline and viewing pages** count under a safe stand-in link.',
      },
      {
        emoji: '🧩',
        text: '**Hashed** email and phone go with a lead, for better matching.',
      },
    ],
  },
  {
    id: '2026-10-21-backtest-floor-area',
    date: '2026-10-21',
    emoji: '📏',
    title: 'Valuation accuracy, split by home size source',
    intro:
      'Did sizing homes from their own EPC help? The accuracy page will show it.',
    bullets: [
      {
        emoji: '🆕',
        text: '**New table:** accuracy by **where the floor area came from**.',
      },
      {
        emoji: '🆚',
        text: '**Own EPC vs address match** sit side by side.',
      },
      {
        emoji: '🌫️',
        text: 'Any row **under 100 sales** is greyed out and marked **too few**.',
      },
      {
        emoji: '📅',
        text: 'It fills in from the **next monthly check** (28th).',
      },
    ],
    cta: { label: 'Open Valuation accuracy', href: '/appraisals/backtest' },
  },
  {
    id: '2026-10-21-provider-health',
    date: '2026-10-21',
    emoji: '🩺',
    title: 'A morning check-up for our data keys',
    intro:
      'A dead data key once went unnoticed and quietly weakened every UPRN match. Never again.',
    bullets: [
      {
        emoji: '⏰',
        text: '**Every morning at 06:45** we test EPC, PropertyData and its UPRN lookup.',
      },
      {
        emoji: '🚨',
        text: '**One card in the Action Centre** the day a key stops working, with the exact error.',
      },
      {
        emoji: '🤫',
        text: '**No nagging:** close the card and it stays closed until the key fails again.',
      },
      {
        emoji: '✅',
        text: '**Fixed the key? The card closes itself** after the next passing check.',
      },
    ],
  },
  {
    id: '2026-10-18-avm-own-certificate',
    date: '2026-10-18',
    emoji: '📐',
    title: 'Valuations use each home’s own size',
    intro:
      'The AVM sometimes borrowed a neighbour’s floor area, or had none. Now it reads the home’s own EPC.',
    bullets: [
      {
        emoji: '🆔',
        text: '**Leads with a UPRN** get their size from **their own EPC certificate**.',
      },
      {
        emoji: '🎯',
        text: '**No more neighbour mix-ups**, like Flat 5 at No. 38 sizing Flat 5 at No. 22.',
      },
      {
        emoji: '📊',
        text: '**The backtest tracks it**, so we’ll see if it lands closer to sale prices.',
      },
      {
        emoji: '🔎',
        text: 'Look for **“this home’s own certificate”** next to floor area on a lead.',
      },
    ],
  },
  {
    id: '2026-10-18-pin-the-home',
    date: '2026-10-18',
    emoji: '📍',
    title: 'Pin the home on street-only leads',
    intro:
      'Lots of listings say "Ecclesall Road" and nothing more. Now you can tell us which house it is.',
    bullets: [
      {
        emoji: '📍',
        text: '**Shortlist a street-only lead** and a "Which home is this?" box appears.',
      },
      {
        emoji: '🔎',
        text: '**Search the postcode’s homes**, open the listing, tap the right one.',
      },
      {
        emoji: '🏠',
        text: '**Rightmove listings get checked for you** straight after each scout run.',
      },
      {
        emoji: '🆔',
        text: '**65 leads now have their UPRN**, most of them confirmed two ways.',
      },
    ],
  },
  {
    id: '2026-10-17-deal-property-types',
    date: '2026-10-17',
    emoji: '🏠',
    title: 'Deals now know if they’re a flat or a house',
    intro:
      'Converting a lead used to label the deal "probate" and value it as a terraced house. Fixed.',
    bullets: [
      {
        emoji: '🔁',
        text: '**New deals keep the real type** and bedrooms from the lead.',
      },
      {
        emoji: '⚠️',
        text: '**"Type unknown"** shows on a deal when we don’t know it.',
      },
      {
        emoji: '✋',
        text: '**Offers on an unknown type are flagged** before you approve them.',
      },
      {
        emoji: '🆔',
        text: '**Every lead is getting a UPRN**, one ID per home, checked two ways.',
      },
    ],
  },
  {
    id: '2026-10-11-investor-packs',
    date: '2026-10-11',
    emoji: '🏡',
    title: 'Investment packs for back-to-back deals',
    intro:
      'Agreed a price with a seller? Build a beautiful pack and offer the deal to your investors at a fixed price.',
    bullets: [
      {
        emoji: '🧮',
        text: '**Price = seller price + your fee.** Investors only see the total.',
      },
      {
        emoji: '✨',
        text: '**Draft with AI**, then edit. Add photos, renders and a floor plan.',
      },
      {
        emoji: '📬',
        text: '**Send to investors** in one click. Each gets their own link.',
      },
      {
        emoji: '🙋',
        text: '**Register interest** for two weeks. Each one lands in your actions.',
      },
    ],
    cta: { label: 'Open Investors', href: '/investors' },
  },
  {
    id: '2026-10-11-ai-slow-not-silent',
    date: '2026-10-11',
    emoji: '🐢',
    title: 'The AI now takes its time instead of giving up',
    intro:
      'Guides, LinkedIn topics, ad copy and the founder desk were quietly cutting out. They now wait for a full answer.',
    bullets: [
      {
        emoji: '✍️',
        text: '**Guide drafts land in Actions.** The weekly guide can finally reach its writer.',
      },
      {
        emoji: '⏳',
        text: '**Minutes, not seconds.** Long writing gets the time it needs.',
      },
      {
        emoji: '🔁',
        text: '**Blank answer? Next model.** An empty or broken reply now tries the next one.',
      },
      {
        emoji: '🧭',
        text: '**Founder desk is back.** Every action opens with a suggested call again.',
      },
    ],
    cta: { label: 'Open Actions', href: '/actions' },
  },
  {
    id: '2026-10-10-draft-guide-now',
    date: '2026-10-10',
    emoji: '✍️',
    title: 'Draft a guide whenever you like',
    intro:
      'No more waiting for Saturday. One button writes this week’s guide now, so you can read it and decide.',
    bullets: [
      {
        emoji: '🔘',
        text: '**Draft a guide now** on Marketing → Guides. Takes 1–3 minutes.',
      },
      {
        emoji: '🩺',
        text: '**Tells you what happened.** Draft ready, or the exact reason it failed.',
      },
      {
        emoji: '🔒',
        text: '**Still never publishes itself.** Going live is always your click.',
      },
    ],
    cta: { label: 'Open Guides', href: '/marketing/guides' },
  },
  {
    id: '2026-10-03-site-analytics',
    date: '2026-10-03',
    emoji: '📈',
    title: 'The public site now counts its visitors',
    intro:
      'Until today wearekept.co.uk recorded nothing: no page views, no idea where the offer form lost people. PostHog now watches the whole site, cookie-free, so the privacy notice still holds.',
    bullets: [
      {
        emoji: '📊',
        text: '**Every page counted.** Views, referrers and UTM tags, so a Google Ads click and a probate guide read are told apart.',
      },
      {
        emoji: '🪜',
        text: '**The form, step by step.** Started, each Continue, sent. The drop-off between steps is the number to watch.',
      },
      {
        emoji: '🍪',
        text: '**No cookie, no banner.** Nothing stored on the visitor’s device, IP not recorded, never a name or email. The privacy notice says so, in the same change.',
      },
      {
        emoji: '🔑',
        text: '**One thing to do.** Paste the PostHog project key into Vercel (bellwood-web) or none of this records. Then app.posthog.com is where the numbers live.',
      },
    ],
  },
  {
    id: '2026-09-17-guides-pipeline',
    date: '2026-10-03',
    emoji: '📚',
    title: 'One guide a week, written for Google, published by you',
    intro:
      'Every Saturday the marketer listens to the UK property press and the housing forums, picks the evergreen question they point at, and drafts the answer in Kept voice. You read it, you press Publish, it is live.',
    bullets: [
      {
        emoji: '🎧',
        text: '**Listens first.** Trade feeds and HM Land Registry news every week; Reddit’s UK housing subs once the key is set.',
      },
      {
        emoji: '🧭',
        text: '**Evergreen questions only.** “What happens to a house after probate is granted?” ranks in March and in September. The news supplies the opening line, never the topic.',
      },
      {
        emoji: '🖱️',
        text: '**Publish is a click.** New **Guides** tab in Marketing. Approve keeps it, Publish puts it at wearekept.co.uk/guides in five minutes, Unpublish pulls it back.',
      },
      {
        emoji: '🧾',
        text: '**Sources you can check.** Every guide lists what it cited. The model cannot cite anything it was not shown.',
      },
    ],
    cta: { label: 'Open Guides', href: '/marketing/guides' },
  },
  {
    id: '2026-10-03-avm-evidence-gate',
    date: '2026-10-03',
    emoji: '🧾',
    title: 'The AVM now shows its receipts',
    intro:
      'A 3-bed semi in SW16 got “valued” at £345k with zero sold comps behind it. That number was a placeholder. No more: every valuation now says where it came from, and with no evidence there is no number at all.',
    bullets: [
      {
        emoji: '🚫',
        text: '**No comps, no number.** With nothing sold nearby the AVM now says **“No valuation”** and blocks the offer, instead of pricing off an area average.',
      },
      {
        emoji: '🗺️',
        text: '**New evidence source.** When the half-mile and postcode come up empty, it widens to same-type **Land Registry sales across the postcode sector** — free, no credits, flagged as wide.',
      },
      {
        emoji: '🧾',
        text: '**Source on every valuation.** Under Confidence you now see **which feed** priced it and **how many comps** at what radius. **0 sold comps** shows in red.',
      },
      {
        emoji: '⚖️',
        text: '**“Above market” now checks itself.** A low-confidence AVM can no longer rule a lead out on its own — it says **verify** instead.',
      },
      {
        emoji: '🗣️',
        text: '**The agent’s blurb is labelled.** The listing description under The Verdict is now marked **“From the agent’s listing”** — it was never our assessment.',
      },
    ],
    cta: { label: 'Re-appraise a thin lead', href: '/leads' },
  },
  {
    id: '2026-10-01-kept-in-chatgpt',
    date: '2026-10-01',
    emoji: '💬',
    title: 'Kept now lives inside ChatGPT (dark launch)',
    intro:
      'Two ChatGPT plugins are built and tested. They run in developer mode only until a real user has tried them.',
    bullets: [
      {
        emoji: '🧭',
        text: '**Public plugin**: compare ways to sell, a **dated plan for an inherited home**, renovation budgets and public-record facts. No Kept figure, ever.',
      },
      {
        emoji: '🤝',
        text: '**Pro plugin** for partner agents and investors: refer a fall-through in one sentence, check referral status, browse released deals.',
      },
      {
        emoji: '📥',
        text: 'Agent referrals and investor interest land in your **Action Centre** as "via ChatGPT" cards. Nothing is sent to a vendor.',
      },
      {
        emoji: '🛡️',
        text: 'Fixed: quote requests **no longer email the seller a figure** before a person has sent the offer.',
      },
    ],
    cta: { label: 'Open the Action Centre', href: '/actions' },
  },
  {
    id: '2026-09-17-propertydata-signals-live',
    date: '2026-09-17',
    emoji: '🔌',
    title: 'Flood, demand, yield and sold comps now live on batch rows',
    intro:
      'Eleven PropertyData feeds were plugged into the wrong socket since day one — paid for on every run, never read. They are wired to the real responses now.',
    bullets: [
      {
        emoji: '🌊',
        text: '**Flood, demand and yield** fill in on every batch-appraised row. Upload the pipeline sheet again and the three columns populate.',
      },
      {
        emoji: '🏘️',
        text: '**Sold comps by distance** now feed the AVM — real Land Registry sales within half a mile, not the postcode fallback.',
      },
      {
        emoji: '📐',
        text: '**Real floor areas** from the EPC register match by house number. Sizes arrive in square feet and are converted once, properly.',
      },
      {
        emoji: '🕵️',
        text: '**Agent prospecting** lists who is actually selling in each postcode, by live instruction count.',
      },
      {
        emoji: '🔒',
        text: '**Tenure stays honest.** PropertyData has no per-address lease data, so the short-lease screen says "not performed" rather than guessing. Every quote still lands with a person.',
      },
    ],
    cta: { label: 'Open the batch tool', href: '/batch' },
  },
  {
    id: '2026-09-17-marketer-kept-voice',
    date: '2026-09-17',
    emoji: '🪶',
    title: 'The marketer now writes like Kept',
    intro:
      'Every blog, Instagram, LinkedIn, paid-ad and outreach draft now starts from the same voice rules as the homepage. The Beth Sims bar, in code, in one place.',
    bullets: [
      {
        emoji: '🤝',
        text: '**Only the real promise.** No more "24-hour cash backup", "4-hour SLA" or "8 weeks" in any draft. Two working days after viewing, held for a week, weeks not months.',
      },
      {
        emoji: '🕊️',
        text: '**Probate copy has no numbers.** No tax clock, no carrying costs. Closure, not a deadline.',
      },
      {
        emoji: '🔗',
        text: '**Blog CTAs link to pages that exist.** Plus two new segments: **separation** and **relocation**.',
      },
      {
        emoji: '🧭',
        text: '**One rulebook.** Change the voice in one file and all five drafters follow. Drafts are still held for your review, always.',
      },
    ],
    cta: { label: 'Open your actions', href: '/actions' },
  },
  {
    id: '2026-09-12-appraisal-signals-and-size',
    date: '2026-09-12',
    emoji: '🫀',
    title: 'Valuations now read body language',
    intro:
      'The AVM used to price a property and stop. Now every appraisal reads how the LISTING is behaving, what else is struggling nearby — and what the size is actually worth.',
    bullets: [
      {
        emoji: '⏱️',
        text: '**Days on market**, **price cuts** and how fast they’re coming — stamped on every valuation, on leads and deals alike.',
      },
      {
        emoji: '🚩',
        text: 'A clear badge when the property sits on a **distress list** (reduced, slow-to-sell, unmodernised, back-on-market…).',
      },
      {
        emoji: '🏘️',
        text: '**Nearby distress**: the other flagged listings within a quarter mile, deepest cuts first — the street’s mood at a glance.',
      },
      {
        emoji: '🔒',
        text: 'Display only — **no score or offer changes**. And no guessing: a listing is matched to a property only on solid address evidence.',
      },
    ],
    cta: { label: 'Open your leads', href: '/leads' },
  },
  {
    id: '2026-09-12-avm-backtest',
    date: '2026-09-12',
    emoji: '🎯',
    title: 'The valuation engine now gets marked against real sales',
    intro:
      'Every appraisal is frozen the moment it is made. Once a month it is checked against what the house actually sold for, using Land Registry. No more guessing whether the AVM is any good.',
    bullets: [
      {
        emoji: '🧊',
        text: '**Frozen at decision time** — every valuation from leads, deals, quotes and batch uploads is saved with what the engine knew then.',
      },
      {
        emoji: '📬',
        text: "**Monthly check** — on the 28th, each frozen appraisal is matched to the property's first Land Registry sale after it. Homes we bought are left out.",
      },
      {
        emoji: '📊',
        text: '**Valuation accuracy page** — median error, which way it leans, and how often the range catches the sale, split by confidence, comps path and price band.',
      },
      {
        emoji: '🛑',
        text: '**Honest about sample size** — under 30 sales it says "too few". The first matches land a few months from now.',
      },
    ],
    cta: { label: 'See Valuation accuracy', href: '/appraisals/backtest' },
  },
  {
    id: '2026-09-12-scout-reads-desk-drafts',
    date: '2026-09-12',
    emoji: '🔍',
    title: 'The scout now reads the listing. The desk now drafts your call.',
    intro:
      'Sam said "action everything in the report, scout first". Five things landed in one go.',
    bullets: [
      {
        emoji: '📖',
        text: 'Every listing description is **read for motivation** — executor sale, cash buyers only, relocation. It can **lift the lead type** and the score, and the quote is on the lead page.',
      },
      {
        emoji: '🔨',
        text: '**Savills and Clive Emson** auction lots now come in. Watch the first Monday scan.',
      },
      {
        emoji: '🗂️',
        text: 'Every card on the **Action Centre** opens with a **suggested call and the why**, ranked. The morning briefing leads with #1.',
      },
      {
        emoji: '📱',
        text: '**WhatsApp leads** are scored by the same scorer as the rest of the inbox, so the numbers finally compare.',
      },
      {
        emoji: '🎛️',
        text: 'Photo screening and WhatsApp parsing are now rows on **Settings → AI models** too.',
      },
    ],
    cta: { label: 'Open the Action Centre', href: '/actions' },
  },
  {
    id: '2026-09-12-deep-appraisal-second-opinion',
    date: '2026-09-12',
    emoji: '🧠',
    title:
      'The full appraisal now argues with the AVM — and you pick the brain',
    intro:
      'Sam asked "if we put an LLM over the AVM, would it not make sense for some reasoning to look at it?" Yes. It now does, and the model behind it is yours to choose.',
    bullets: [
      {
        emoji: '⚖️',
        text: 'Every deep appraisal now gets the **in-house AVM figure** and must **agree or challenge it** — with the evidence. Look for "vs in-house AVM" under ARV.',
      },
      {
        emoji: '🎛️',
        text: 'Deep appraisal is now a row on **Settings → AI models**. Point it at an **open-weights model via OpenRouter** for a fraction of the cost, no deploy.',
      },
      {
        emoji: '👥',
        text: 'Use the **shadow model** column to run a challenger silently first. Compare cost and quality on the usage stats before you flip it.',
      },
    ],
    cta: { label: 'Open AI models', href: '/settings/ai' },
  },
  {
    id: '2026-09-12-openrouter-first',
    date: '2026-09-12',
    emoji: '🔀',
    title:
      'AI calls now go through OpenRouter, and an empty balance no longer stops them',
    intro:
      'The Anthropic account ran dry and four features went quiet for days: deep appraisal, the photo screener, the morning briefing and the marketer. That failure mode is gone.',
    bullets: [
      {
        emoji: '💳',
        text: 'One bill. Set OPENROUTER_API_KEY in Vercel and every AI feature routes through it, Claude included.',
      },
      {
        emoji: '🛟',
        text: 'Out of credits, rate-limited or provider down? The call falls through to the next model instead of failing.',
      },
      {
        emoji: '🧪',
        text: 'Test open-weight models: pick a shadow model per feature in Settings → AI models, then compare on the LLM usage page. Suggested ids are pre-filled.',
      },
    ],
    cta: { label: 'Open AI models', href: '/settings/ai' },
  },
  {
    id: '2026-09-12-batch-upload-big-number',
    date: '2026-09-12',
    emoji: '📄',
    title: 'Fixed: a batch upload no longer dies on one oversized figure',
    intro:
      'The 11 Sep pipeline sheet had one Acceptable Trade Offer cell of 110,000,000 — a hundred times too big for the database. The whole upload failed silently before a batch was created, so "Run appraisals" never appeared.',
    bullets: [
      {
        emoji: '✅',
        text: 'Upload the same sheet again — every row now loads. The bad cell is left blank and that row shows as "no benchmark" so you can spot it.',
      },
      {
        emoji: '🔎',
        text: 'The limit is about £21.4m per cell. Anything above it is skipped, never guessed — fix the cell in the sheet and re-upload.',
      },
    ],
    cta: { label: 'Open Value a list', href: '/batch' },
  },
  {
    id: '2026-09-12-price-per-square-foot',
    date: '2026-09-12',
    emoji: '📐',
    title: 'Square footage is in — and the AVM now prices by it',
    intro:
      'Sam asked why size was not part of the valuation. It is now. Every lead shows its floor area in sqft, and the AVM checks the whole-house comps against what nearby sold homes fetched per square foot.',
    bullets: [
      {
        emoji: '📏',
        text: "Leads list: **sqft on every card** — EPC-verified when the AVM has matched the house number, the listing's own figure before that, each labelled.",
      },
      {
        emoji: '💷',
        text: 'Appraised leads show **£/sqft for this house** next to the **nearby sold £/sqft** — sold comps matched to their own EPC floor areas, never a postcode average.',
      },
      {
        emoji: '⚖️',
        text: "The AVM now has a **size pillar**: rate × this house's sqft carries 25–30% of the blend when 2+ comps match. A house 40% bigger than its street no longer prices like its neighbours.",
      },
      {
        emoji: '🔍',
        text: 'Lead page: a **£/sqft panel** under the comps — ¼-mile vs ½-mile rates, the size-based value, and how far it sits from the whole-house comps.',
      },
    ],
    cta: { label: 'See the leads', href: '/leads' },
  },
  {
    id: '2026-09-12-two-doors-have-pages',
    date: '2026-09-12',
    emoji: '🚪',
    title: 'The two new doors now open onto their own pages',
    intro:
      'Both new reasons on /sell now lead somewhere: a page for the property with a problem or one that needs work, and a page for everyone whose reason is something else. Same template as probate and chain-break, same four steps, same honest version.',
    bullets: [
      {
        emoji: '🏠',
        text: '/problem-property: what buyers and lenders walk away from, we price and carry. Nothing to fix first, no lender to say no, honest about the price.',
      },
      {
        emoji: '🤫',
        text: '/your-situation: quickly, quietly, discreetly. No board, no listing, one visit, your date. Its honest version points to StepChange and Citizens Advice.',
      },
      {
        emoji: '📣',
        text: 'Organic only for now. Counsel reads the your-situation page before any ads point at it, as the marketing plan asks.',
      },
    ],
  },
  {
    id: '2026-09-07-new-areas-scan-first',
    date: '2026-09-07',
    emoji: '📍',
    title: 'Add an area, run the scout — it is in THAT run',
    intro:
      'A freshly added area used to slip to the back of the 6-a-day rotation, so the run you triggered for it could skip it. Fixed.',
    bullets: [
      {
        emoji: '📍',
        text: 'New areas now go to the FRONT of the rotation. Add Wanstead (E11), add South Woodford (E18), click "Run scout now" — both are scanned in that run.',
      },
      {
        emoji: '★',
        text: 'Want a patch checked on EVERY run, not just the next one? Mark it ★ Prime. That also tells the classifier to treat £700k+ finds there as prime stock.',
      },
    ],
    cta: { label: 'Open scouting areas', href: '/settings/scouting' },
  },
  {
    id: '2026-09-06-equity-proxy-flip',
    date: '2026-09-06',
    emoji: '⚖️',
    title: 'Fixed: the score no longer rewards the OPPOSITE of a discount',
    intro:
      'Sam asked "is anything else being marked down that should score up?" — and yes. Before appraisal, a house priced 50% ABOVE its street scored 15 points while one 40% UNDER it scored 3. That is now the right way round.',
    bullets: [
      {
        emoji: '💎',
        text: 'A discount WITH a condition reason (EPC evidence, unmodernised badge, dated heating) now scores top of the range: the deeper the explained discount, the more points.',
      },
      {
        emoji: '⚠️',
        text: 'A discount with NO reason keeps the honest treatment: low points and "check why" — an unexplained cheap house usually hides an unfixable problem.',
      },
      {
        emoji: '🚫',
        text: 'A price under 40% of the street earns a token whatever the evidence — that is usually a flat wearing a house’s postcode.',
      },
      {
        emoji: '🎛️',
        text: 'All eight weights are founder-tunable in the scorer config. The sourcing-gate calibration is unchanged: 285/285 tests green.',
      },
    ],
    cta: { label: 'See the leads', href: '/leads' },
  },
  {
    id: '2026-09-06-ripe-for-modernisation',
    date: '2026-09-06',
    emoji: '🔧',
    title: 'The scout now hunts the unmodernised — and badges the big tickets',
    intro:
      'Two changes to how leads rank and read: the scout finally rewards houses that have NOT been touched (it used to mark them down), and £1.5M+ prime leads wear their own badge.',
    bullets: [
      {
        emoji: '🔎',
        text: 'Each shortlisted lead now gets its OWN energy certificate read: an F or G band, a lapsed 10-year-old certificate, back boilers or storage heaters, and decades since the last sale all now ADD points instead of nothing.',
      },
      {
        emoji: '🔧',
        text: 'A new "Ripe for modernisation" pill on lead cards — hover it to see the evidence verbatim (e.g. "EPC F: heating and insulation untouched · no recorded sale since 1998").',
      },
      {
        emoji: '⭐',
        text: 'Probate leads finally show real condition proof: an old F-rated certificate now counts as the "why it is cheap" reason instead of "check why".',
      },
      {
        emoji: '◆',
        text: 'Cornerstone badge: prime leads at £1.5M+ (own value or street average) show ◆ in violet, so the big-ticket book triages first. Floor unchanged — £700k prime stands.',
      },
      {
        emoji: '🔑',
        text: 'Needs EPC_API_TOKEN on bellwood-api (same key as the web project — the launch board step now covers both). Without it, leads score as before, honestly.',
      },
    ],
    cta: { label: 'See the leads', href: '/leads' },
  },
  {
    id: '2026-09-05-two-more-doors',
    date: '2026-09-05',
    emoji: '🚪',
    title: 'Two more doors on the front page',
    intro:
      'The "why are you selling?" list on /sell now speaks to two more sellers: the property that has a problem or needs work, and anyone whose situation is something else and needs handling quickly, quietly and discreetly. Each has its own card, and its own answer in the form.',
    bullets: [
      {
        emoji: '🏠',
        text: 'Problem or needs work: major refurbishments, structural issues, knotweed. The form records it as problem_property.',
      },
      {
        emoji: '🤫',
        text: 'Something else? A tailored process for whatever the situation is. The form records it as other.',
      },
      {
        emoji: '📄',
        text: 'Their own pages are still to build. Counsel reads any financial-pressure page before ads point at it.',
      },
    ],
  },
  {
    id: '2026-09-05-phone-front-door',
    date: '2026-09-05',
    emoji: '📱',
    title: 'The front door now leads with the door on phones',
    intro:
      'Open the public site on your phone. The threshold photograph and the seal are on the first screen, where they always were on desktop. The form is one thumb-scroll down, and Get started still jumps straight to it.',
    bullets: [
      {
        emoji: '🚪',
        text: 'Photo first: on phones the photograph now sits between the headline and the form, instead of a full screen down.',
      },
      {
        emoji: '✂️',
        text: 'Less crowding: shorter step labels on phones, a tighter header, and the trust marks sit under the photo as a caption.',
      },
      {
        emoji: '🖥️',
        text: 'Desktop unchanged: same grid, same spacing, same copy. Nothing in the signed-off wording moved.',
      },
    ],
  },
  {
    id: '2026-08-30-launch-board',
    date: '2026-08-30',
    emoji: '🚀',
    title: 'The October launch board is live — one next step each',
    intro:
      'No more lists in chat. The Launch page shows Sam, Ant and Claude each ONE green "do this now" card with exact steps and a Done button. Tick it, the next one appears. Both of you see the same live board.',
    bullets: [
      {
        emoji: '✅',
        text: 'One task at a time: the green card is the only thing to look at. Steps are literal — open this, paste this, click Done.',
      },
      {
        emoji: '📋',
        text: 'Commands come with a Copy button. No retyping, no hunting through chat history.',
      },
      {
        emoji: '⏳',
        text: '"Waiting on others" shows why a task is parked — in plain words, no list numbers.',
      },
      {
        emoji: '💼',
        text: 'The PPC freelancer brief is written, with a starter shortlist and 5 screening questions: docs/marketing/freelancer-brief-ppc.md.',
      },
    ],
    cta: { label: 'Open the launch board', href: '/launch' },
  },
  {
    id: '2026-08-29-prime-2m-keyhole',
    date: '2026-08-29',
    emoji: '🗝️',
    title: 'The £2M+ trial, a district truth machine, and Keyhole is live',
    intro:
      'Three decisions, shipped together: the scout can hunt the super-prime fringe, the district list can finally be MEASURED instead of guessed, and professionals get a free report tool that quietly sends us leads.',
    bullets: [
      {
        emoji: '🏰',
        text: 'W11 + NW3 fringe trial, one command: seed-london-prime now takes --districts=W11,NW3. There was never a price ceiling in the code, only a scanning gap.',
      },
      {
        emoji: '📏',
        text: 'New arbitrage-rank script: Land Registry sales matched to EPC certificates, per district, giving real unmodernised vs refurbished £/sqft. The list stops being a hypothesis.',
      },
      {
        emoji: '🗝️',
        text: 'Keyhole is live at /keyhole (invite-only, unlisted): solicitors, surveyors and wealth managers get a one-page condition-and-value report. Never a valuation, never auto-contact.',
      },
      {
        emoji: '🤝',
        text: 'Their referrals land in deals@ with the report attached, opt-in only. The first-look playbook for buying agents is in docs/templates.',
      },
      {
        emoji: '🔑',
        text: 'One env to add: EPC_API_TOKEN on the web project, or Keyhole reports skip the EPC section (honestly, with a note).',
      },
    ],
  },
  {
    id: '2026-08-27-scout-on-demand',
    date: '2026-08-27',
    emoji: '🎯',
    title: 'The scout runs when YOU run it — and never loses a day again',
    intro:
      'Two changes: the scout is now on-demand (you trigger it, you control the spend), and a run can never again time out and throw away everything it found.',
    bullets: [
      {
        emoji: '🔧',
        text: 'Fixed: since Sunday the daily run was timing out and losing ALL its leads — four days of finds evaporated. A run now banks its leads no matter what.',
      },
      {
        emoji: '▶️',
        text: 'Run it yourself: Settings → Scouting → "Run scout now". A full sweep takes ~10 minutes; leads land on the Leads page and the review card appears in Actions.',
      },
      {
        emoji: '💷',
        text: 'You control the spend: no more automatic 7am run burning PropertyData credits daily. Run it when you want fresh stock — same-day re-runs are mostly cached, so they cost little.',
      },
      {
        emoji: '⏱️',
        text: 'If a run does run long, it says so: "ran out of time for X — leads kept, some with less detail" instead of failing silently.',
      },
      {
        emoji: '🤫',
        text: 'The watchdog no longer nags about the scout being "silent" — quiet days are your choice now, not a fault.',
      },
    ],
    cta: { label: 'Run the scout', href: '/settings/scouting' },
  },
  {
    id: '2026-08-23-ch-stream-and-connections',
    date: '2026-08-23',
    emoji: '⚡',
    title: 'Lender trouble now surfaces in minutes, not tomorrow',
    intro:
      'The scout now listens to the Companies House live stream — fresh charges and insolvencies on property companies in your patch land as leads within the half-hour. Plus: leads now show what we already know around them.',
    bullets: [
      {
        emoji: '📡',
        text: 'Live stream, every 30 minutes: a new charge or insolvency on a property company in your areas becomes a lead the same morning it is filed — the old daily check stays on as the safety net.',
      },
      {
        emoji: '🚨',
        text: 'Fresh catches get their own high-priority card — the office-holder clock is running, so you hear about it first.',
      },
      {
        emoji: '🕸️',
        text: 'New Connections panel on lead pages: the company behind a lead, its lender, and the OTHER properties it holds charges over — links no address list could show. Review-only; it never changes a score.',
      },
    ],
    cta: { label: 'See your leads', href: '/pipeline?tab=leads' },
  },
  {
    id: '2026-08-23-zillow-uncertainty-discipline',
    date: '2026-08-23',
    emoji: '📏',
    title: 'The AVM now tells you when NOT to trust it',
    intro:
      'Zillow lost $500m acting on confident-sounding prices built on thin evidence. Every valuation now measures its own uncertainty — and owns up when it needs a human.',
    bullets: [
      {
        emoji: '📐',
        text: 'Every appraisal records its **interval width** — how wide the honest price range is vs the headline number — plus the comps behind it.',
      },
      {
        emoji: '🖐️',
        text: '**Second check required**: leads with a too-wide interval get a clear amber banner — check the sold comps by hand before any offer. Scores and offers are untouched.',
      },
      {
        emoji: '📉',
        text: 'The Sunday review now watches the **portfolio trend**: if intervals widen materially week-over-week, you get one card saying model confidence is slipping — the Zillow failure mode, caught early.',
      },
      {
        emoji: '🌡️',
        text: 'Same card watches for a **market shift**: days-on-market or price-drop share jumping week-over-week means the comps behind our numbers aged fast.',
      },
      {
        emoji: '🎛️',
        text: 'The width bounds are **yours to tune** from the valuation config (avm_confidence) — no code change needed.',
      },
    ],
    cta: { label: 'See your leads', href: '/leads' },
  },
  {
    id: '2026-08-22-prime-gold-dust-capture',
    date: '2026-08-22',
    emoji: '💎',
    title: 'Prime gold dust can no longer slip through the net',
    intro:
      'Prime and block leads now ride OUTSIDE every daily limit and queue — captured the moment they appear, appraised first, and no ticket size is ever "too big".',
    bullets: [
      {
        emoji: '🛡️',
        text: 'Guaranteed capture: prime/block candidates (and probate notices in your prime areas) can no longer be squeezed out of the daily shortlist by volume leads.',
      },
      {
        emoji: '💷',
        text: 'The discount IS the deal: a house priced well under its own prime street — the deepest-margin case — now classifies as prime instead of hiding in volume.',
      },
      {
        emoji: '🔨',
        text: 'Auction guides are read as floors: near-£700k guides inside a prime area now flag as prime BEFORE the sale, and your marked prime areas count.',
      },
      {
        emoji: '⚡',
        text: 'Prime leads jump the appraisal queue (AVM and deep appraisal) — numbers ready the same day, not when the volume queue drains.',
      },
      {
        emoji: '🔍',
        text: 'Prime areas scan three extra distress lists: chain-free, cash-only and poor-EPC — the classic executor / stuck-owner / needs-work signals.',
      },
    ],
    cta: { label: 'See your leads', href: '/pipeline?tab=leads' },
  },
  {
    id: '2026-08-22-homepage-v3-situation-pages',
    date: '2026-08-22',
    emoji: '🏡',
    title:
      'The new homepage is live, and every reason to sell has its own page',
    intro:
      'The signed-off design is in production: new hero with the threshold photo and wax seal, the four-step offer form, and a landing page for each seller situation.',
    bullets: [
      {
        emoji: '✨',
        text: 'Homepage rebuilt end to end: "Selling your property shouldn\'t be painful. We make sure it isn\'t." with the promise, the honest sections and the 7-question FAQ.',
      },
      {
        emoji: '🧭',
        text: 'Four situation pages: /probate, /chain-break, /separation and /relocation, each with its own intake form. /about ("Kept\'s story") is live too.',
      },
      {
        emoji: '🤝',
        text: 'The promise is now: offer in writing within TWO WORKING DAYS of viewing, binding upon Kept for a WEEK. Every page, email and the backend lock all say the same thing.',
      },
      {
        emoji: '🧹',
        text: '"Legally binding", "indicative" and the old 24-48 hour wording are gone from every vendor-facing surface.',
      },
    ],
  },
  {
    id: '2026-08-21-prime-scout-thesis',
    date: '2026-08-21',
    emoji: '🎯',
    title: 'The prime scout now spots the money, not just the price tag',
    intro:
      'Prime leads are judged on the actual strategy: priced below their own street AND needing the work that explains why. And your prime areas now mean it.',
    bullets: [
      {
        emoji: '⭐',
        text: 'Leads that fit the thesis wear a "Prime opportunity · N% under street" badge, with the evidence spelled out on the lead page.',
      },
      {
        emoji: '🗺️',
        text: 'Mark ANY area as prime and the classifier honours it — your geography extends the built-in London list, never loses to it.',
      },
      {
        emoji: '🌆',
        text: 'Ten London prime districts seeded and scanning daily: Battersea, Balham, Tooting, Wandsworth, Clapham, Streatham, Fulham, East Dulwich, Dulwich Village and Herne Hill.',
      },
      {
        emoji: '🔧',
        text: 'Five areas were silently scanning dead postcodes (SW3, S17, M19, M20, SK5) — all repaired, so tomorrow morning is the first fully-working scout run in a while.',
      },
    ],
  },
  {
    id: '2026-08-04-receiverships-and-allsop',
    date: '2026-08-04',
    emoji: '🕵️',
    title: 'Two new hunting grounds for the scout',
    intro:
      'Deep research found where the distressed prime and block stock actually surfaces — both channels are now live.',
    bullets: [
      {
        emoji: '🏦',
        text: '**Receiverships** — when a lender seizes a property, the receiver **must sell, fast**. The scout now reads Gazette receiver notices and digs the property addresses out of Companies House charges. Appointments are running at **3× 2022 levels**, 65% residential.',
      },
      {
        emoji: '🔨',
        text: '**Allsop auctions** — the big one we were missing. One catalogue = **344 lots**, including whole London blocks (18 flats in Finsbury Park at £1.6M guide = under £90k a unit). Now feeds the Monday auction scan.',
      },
      {
        emoji: '⚖️',
        text: "Receivership deals get one extra legal check: **validate the receiver's appointment** before exchange — an invalid one can void the sale.",
      },
      {
        emoji: '📚',
        text: 'The full research with sources is in the repo, and the **Strategy proposal is updated** — Ant, the two-track decisions are still waiting on you.',
      },
    ],
    cta: { label: 'Read the proposal', href: '/strategy' },
  },
  {
    id: '2026-08-04-two-track-prime-blocks',
    date: '2026-08-04',
    emoji: '⭐',
    title: 'The scout now hunts big game too',
    intro:
      'Two businesses, one engine: volume sourcing for investors, prime + blocks for the Kept book.',
    bullets: [
      {
        emoji: '⭐',
        text: '**Prime track** — £700k+ properties are no longer buried by the volume scorer. They **skip the gate** and land on your desk with a ★ Prime badge. Architect refurb → £1M+ exits.',
      },
      {
        emoji: '🏢',
        text: '**Blocks detected** — "block of 6 flats", "freehold building", "portfolio" now get caught in listings **and** auction catalogues. They used to be dropped as development sites.',
      },
      {
        emoji: '🚨',
        text: 'Prime/block finds raise their **own daily high-priority card** — separate from the volume review pile.',
      },
      {
        emoji: '🔍',
        text: 'New **Prime / Block filter** on Leads, badges on Pipeline and deal pages. Track carries lead → deal automatically.',
      },
      {
        emoji: '📋',
        text: '**Ant: a second proposal in Strategy** — the two-track buy-box, architect terms, and blocks appetite need your call.',
      },
    ],
    cta: { label: 'See prime leads', href: '/leads?filter=primeblock' },
  },
  {
    id: '2026-08-03-field-network-legal-works',
    date: '2026-08-03',
    emoji: '🏗️',
    title: 'The back half of the deal just got a machine',
    intro:
      'Viewings, conveyancing and refurbs — the three stages that ate your week — now run on rails.',
    bullets: [
      {
        emoji: '👷',
        text: '**Builders** — add builders and retired contractors at /network. Assign one to a viewing and they get a **magic-link report form** for their phone: photos, condition scores, refurb gut-feel, how keen the seller is.',
      },
      {
        emoji: '📱',
        text: 'When their report lands you get a **high-priority action card** — review it, then confirm or tweak the offer. Their eyes, your judgement.',
      },
      {
        emoji: '⚖️',
        text: '**Legal is alive.** Going under offer now seeds a **12-step conveyancing checklist** with target days. Tick steps off on the deal page and log the panel firm.',
      },
      {
        emoji: '✉️',
        text: 'A weekday **legal chaser** drafts a nudge to the solicitor when steps run late — you review and hit send, it never fires on its own.',
      },
      {
        emoji: '🔨',
        text: '**Works tracker** — once a property is yours, open a refurb project: budget vs quoted vs actual, one work order per trade, late flags. Your builders double as the contractor pool.',
      },
      {
        emoji: '📋',
        text: "**Ant: a proposal awaits you in Strategy** — go Farringdon-first (Orbital's AI-native law firm) for conveyancing. Read it, pick the backup firm, decide who makes the call.",
      },
    ],
    cta: { label: 'Open Builders', href: '/network' },
  },
  {
    id: '2026-08-01-sell-page-shows-its-maths',
    date: '2026-08-01',
    emoji: '🧮',
    title: 'The seller page now shows its maths',
    intro:
      'Design-review round one shipped: the honest breakdown, real proof, a real face.',
    bullets: [
      {
        emoji: '🧮',
        text: 'New **"The maths"** section on /sell — market estimate → **our margin, named** → the figure we sign. The agent route is shown beside it and **wins the price line on purpose**.',
      },
      {
        emoji: '🧾',
        text: 'A **proof band** on /sell and /agents — one claim, one clickable third-party proof (PRS, TPO, HMRC AML, ICO). No more take-our-word-for-it.',
      },
      {
        emoji: '🙋',
        text: '**Anthony’s face is on the page** — "Software does the maths. A person makes the promise."',
      },
      {
        emoji: '📖',
        text: 'New **/probate guide** for executors — six plain-English steps, the two deadlines that bite, and where we honestly fit (and don’t).',
      },
      {
        emoji: '📍',
        text: 'Agents get the **live-timeline story** — one link, seller, agent and solicitor all see the same page.',
      },
      {
        emoji: '🚫',
        text: 'The old **£1,000 walk-away cover is retired everywhere** — offer PDF, emails, docs — matching the July terms review.',
      },
      {
        emoji: '🚪',
        text: 'The **front door is fixed** — typing the bare domain now lands sellers on the seller page, not the agent pitch. Full UX review in `docs/UX-REVIEW-2026-08.md`.',
      },
      {
        emoji: '🔏',
        text: 'A real **privacy notice** now lives at /legal/privacy — the ICO claim finally has the page to back it up.',
      },
    ],
  },
  {
    id: '2026-07-30-dashboard-wears-kept',
    date: '2026-07-30',
    emoji: '🌿',
    title: 'Your dashboard wears Kept. now too',
    intro:
      'The last room in the house got painted. Cream walls, forest ink, leaf buttons.',
    bullets: [
      {
        emoji: '🎨',
        text: 'The whole dashboard is on the **Kept palette** — same rules as the site: **leaf** for actions, **wax** only for the dot.',
      },
      {
        emoji: '✒️',
        text: 'The sidebar now carries the **kept.** wordmark on a deep forest rail.',
      },
      {
        emoji: '🌙',
        text: '**Dark mode** came along — forest-tinted, easy on late-night deal reviews.',
      },
      {
        emoji: '🏷️',
        text: 'Every page title and internal mention now says **Kept** — including two vendor-facing quote messages that were hiding in here.',
      },
    ],
  },
  {
    id: '2026-07-30-kept-is-live',
    date: '2026-07-30',
    emoji: '🎉',
    title: 'You said go — the company is now Kept.',
    intro:
      'The name flipped today. The whole front door reads kept. — wax dot and all.',
    bullets: [
      {
        emoji: '✍️',
        text: 'The public site, the offer letter and the emails now all say **Kept** — the three old name variants are gone in one move.',
      },
      {
        emoji: '🌐',
        text: 'The site still lives at **bellwoodslane.co.uk** for now — the 301 to **wearekept.co.uk** stays off until the new domain and mailboxes are wired up.',
      },
      {
        emoji: '⏪',
        text: 'Instant rollback if ever needed: one env setting (`NEXT_PUBLIC_BRAND_PHASE=legacy`) brings Bellwoods back — no code change.',
      },
    ],
  },
  {
    id: '2026-07-29-kept-brand-ready',
    date: '2026-07-29',
    emoji: '🟢',
    title: 'Meet Kept. — the new brand, built and waiting',
    intro: 'A price given is a price kept. The whole front door now wears it.',
    bullets: [
      {
        emoji: '🟢',
        text: '**Leaf green** for every action, **wax red** kept only for the promise — the two-accent rule, enforced in the code.',
      },
      {
        emoji: '📄',
        text: 'The site, the offer letter and the emails are all re-skinned — **not one word of copy changed** (a build check proves it).',
      },
      {
        emoji: '🔒',
        text: "Public name stays **Bellwoods Lane** until the trademark clears. When you say go, it's **one setting** to flip.",
      },
      {
        emoji: '🎨',
        text: 'It all maps to the **Kept.** design project (claude.ai/design), so design and code stay one system.',
      },
    ],
  },
  {
    id: '2026-07-29-scout-picks-the-best',
    date: '2026-07-29',
    emoji: '🔦',
    title: 'The scout now picks the best — and tells you when it is blind',
    intro:
      'It was finding 180 properties a day and keeping the first 30. Not the best 30. The first 30.',
    bullets: [
      {
        emoji: '🏆',
        text: 'Every property found is now ranked before we spend a penny on it. You get the best 30, not a random 30.',
      },
      {
        emoji: '🆕',
        text: 'Your daily card now says how many leads are actually NEW. "30 found — 0 NEW" instead of pretending all 30 need review.',
      },
      {
        emoji: '⚖️',
        text: 'Leads are no longer judged on data we have not bought yet. A missing price history used to quietly sink a good lead.',
      },
      {
        emoji: '🚨',
        text: 'New alert when a lead source goes dark — how many are still live, and exactly which key to set.',
      },
      {
        emoji: '🕳️',
        text: 'Heads up: 3 of your 4 distress sources are off right now. Open the alert, it lists the fix.',
      },
    ],
    cta: { label: 'Check your Action Centre', href: '/actions' },
  },
  {
    id: '2026-07-23-voice-notes-and-learning',
    date: '2026-07-23',
    emoji: '🎙️',
    title: 'Your scout now learns from your voice',
    intro: 'Big one. The platform just got ears — and a memory.',
    bullets: [
      {
        emoji: '🎙️',
        text: 'Tap the mic when rating a lead. Say what you like or dislike — it types itself.',
      },
      {
        emoji: '🧠',
        text: 'Every note is mined into your Taste Profile — what you love, what you hate, in your own words.',
      },
      {
        emoji: '🚫',
        text: 'Say "never buy next to a railway" once — the scout screens every future lead against it. Automatically.',
      },
      {
        emoji: '🎯',
        text: 'The calibration page now suggests scorer tweaks with one-click Apply. The more you talk, the sharper it gets.',
      },
    ],
    cta: { label: 'See your Taste Profile', href: '/leads/calibration' },
  },
];

/**
 * Whether to show the newest note. Never on somebody's first day: it is all
 * new to them, so there is nothing to announce.
 */
export function showNews({
  id,
  here,
  known,
}: {
  id: string;
  /** The last one this phone or computer remembers. */
  here: string | null;
  /** The last one this person is known to have seen, on anything. */
  known: string | null;
}): boolean {
  if (here === id || known === id) {
    return false;
  }
  return Boolean(here || known);
}

export function latestWhatsNew(): WhatsNewEntry | null {
  return WHATS_NEW[0] ?? null;
}
