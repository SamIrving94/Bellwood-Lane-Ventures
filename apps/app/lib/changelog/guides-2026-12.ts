import type { ChangeGuide, ChangelogEntry } from './types';

/**
 * Guides for changes shipped in 2026-12, keyed by their What's New id
 * (lib/whats-new.ts). Newest first.
 */
export const GUIDES: Record<string, ChangeGuide> = {
  '2026-12-27-calls-made-easy': {
    area: 'Pipeline',
    who: 'Ant, on every call',
    value:
      'Finding a time to talk was the slowest part, and what was said on a call lived in your head. Now the seller **picks the time**, your phone **reminds you**, and the notes take **30 seconds** of talking.',
    steps: [
      {
        title: 'Set **your hours**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/booking',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Booking a call' },
          { kind: 'checkbox', label: 'Let sellers pick a time', checked: true },
          { kind: 'input', label: 'Who rings them', value: 'Ant' },
          { kind: 'row', cells: ['Monday', '10am', 'to', '5pm'] },
          { kind: 'row', cells: ['Saturday', 'No calls'] },
          { kind: 'button', label: 'Save', target: true },
        ],
        result: 'It is **off** until you turn it on here.',
      },
      {
        title: 'A seller picks. You reply **YES**',
        surface: 'phone',
        path: 'Text message',
        action: 'type',
        screen: [
          {
            kind: 'text',
            text: 'Kept: New call. Jo in AB1 picked Tue 5 Jan, 2pm. Reply YES or NO.',
          },
          { kind: 'input', label: 'Reply', value: 'YES', target: true },
        ],
        result:
          'It goes in **your calendar** and Jo is told. Say **NO** and they are asked to pick again.',
      },
      {
        title: 'Your phone **buzzes** before the call',
        surface: 'phone',
        path: 'Lock screen',
        action: 'look',
        screen: [
          { kind: 'card', title: 'Call at 2pm', text: 'Jo, AB1', target: true },
        ],
        result:
          'Turn alerts on once for each phone, in **Settings**, **Kept on your phone**.',
      },
      {
        title: 'After the call, tap **Say how it went**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'How did it go with Jo?' },
          {
            kind: 'card',
            title: 'Say how it went',
            text: 'Talk, and Kept writes it up',
            target: true,
          },
          {
            kind: 'card',
            title: 'No answer',
            text: 'The next try books itself',
          },
          {
            kind: 'card',
            title: 'Spoke to them',
            text: 'Pick when you talk next',
          },
        ],
        result:
          'Tap **Say it**, talk, then tap **Stop**. You can type instead.',
      },
      {
        title: 'Look at it, then **save**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          {
            kind: 'input',
            label: 'The note',
            value: 'It was their mum’s home.',
          },
          { kind: 'checkbox', label: 'Bedrooms: 3', checked: true },
          {
            kind: 'checkbox',
            label: 'Why they are selling: Inherited home',
            checked: true,
          },
          { kind: 'text', text: 'Call, Thu 7 Jan, 2pm' },
          { kind: 'button', label: 'Save and book it', target: true },
        ],
        result:
          'Nothing is saved until you tap. It never changes what is **already there** unless you tick it.',
      },
    ],
  },
  '2026-12-27-low-balance-check': {
    area: 'Behind the scenes',
    who: 'Sam and Ant, only when something is low',
    value:
      'On 24 December the database ran out and **nobody was told**. Texts, AI and email could stop the same way. Now you hear **before a seller is missed**.',
    steps: [
      {
        title: 'You get an **email** that says what is low',
        surface: 'gmail',
        path: 'mail.google.com',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Texts (Twilio) is running low' },
          { kind: 'text', text: 'What we saw: Running low: 3.20 GBP.' },
          {
            kind: 'card',
            title: 'To fix it',
            text: 'Open Twilio, go to Billing, add money, and turn on auto recharge.',
            target: true,
          },
        ],
        result:
          'You get it **once**, and again only if it gets worse. The check runs each morning at **06:45**.',
      },
      {
        title: 'Fix it, and the card on **Home** closes itself',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'When you have time' },
          {
            kind: 'row',
            cells: ['Texts (Twilio) is running low'],
            target: true,
          },
        ],
        result:
          'The next morning’s check sees it is fixed and closes the card.',
      },
    ],
  },
  '2026-12-26-a-fresh-look': {
    area: 'Pipeline',
    who: 'Ant and Sam, every day',
    value:
      'A booked call used to sit under sixty other people, and an offer we promised could be forgotten. Now the app keeps **our promises on time**: a reply within 24 hours, and an offer within two working days of the viewing.',
    steps: [
      {
        title: 'Start with **Due now**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: '6 sellers need you' },
          { kind: 'heading', text: 'Due now' },
          { kind: 'row', cells: ['Jo Example', 'AB1'], badge: '10am' },
          { kind: 'button', label: 'Call', target: true },
          { kind: 'button', label: 'Message', variant: 'outline' },
          { kind: 'button', label: 'Done', variant: 'outline' },
          { kind: 'heading', text: 'They got in touch' },
          { kind: 'row', cells: ['Rosa Sample', 'CD2'], badge: '9:12am' },
        ],
        result:
          'A time you agreed comes first. After that it says **how late** it is.',
      },
      {
        title: 'After a viewing, say **how it went**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'How did the viewing go?' },
          {
            kind: 'card',
            title: 'We want to buy it',
            text: 'Send the offer by Thursday',
            target: true,
          },
          { kind: 'card', title: 'Talk to them again', text: 'Pick when' },
          {
            kind: 'card',
            title: 'It did not happen',
            text: 'Pick another day for it',
          },
          { kind: 'card', title: 'Not for us', text: 'Close this seller' },
        ],
        result:
          '**Send the offer** is now their next step, on the day the website promises it.',
      },
      {
        title: 'Lost somebody? Use **Find**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'type',
        screen: [
          {
            kind: 'input',
            label: 'Find',
            value: 'Jo Exampel',
            placeholder: 'Name, postcode or phone',
            target: true,
          },
          { kind: 'heading', text: 'Did you mean' },
          { kind: 'row', cells: ['Jo Example', 'AB1'], badge: 'Talking' },
        ],
        result:
          'It finds pages and settings too, by their **old names** as well. On a computer, press **Ctrl K**.',
      },
      {
        title: 'See the week in **Coming up**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/coming-up',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Coming up' },
          { kind: 'text', text: 'Tomorrow' },
          { kind: 'row', cells: ['10am', 'Jo Example', 'Call'] },
          {
            kind: 'row',
            cells: ['Any time', 'Rosa Sample', 'Did they reply?'],
          },
          { kind: 'text', text: 'Thursday' },
          { kind: 'row', cells: ['2pm', 'Sam Pretend', 'Viewing'] },
        ],
        result: 'Each of them joins your list on Home **on their day**.',
      },
      {
        title: 'No signal? **Carry on**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'badge', label: 'No internet. 1 result kept on this phone.' },
          { kind: 'heading', text: '5 sellers need you' },
          { kind: 'row', cells: ['Rosa Sample', 'CD2'], badge: '9:12am' },
        ],
        result:
          'It is saved **once**, by itself, when you are back online. Nothing to press.',
      },
      {
        title: 'The other pages are in the **menu**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'row', cells: ['Finding homes'] },
          { kind: 'row', cells: ['Money'] },
          { kind: 'row', cells: ['Marketing'] },
          { kind: 'row', cells: ['Paperwork'] },
          { kind: 'row', cells: ['Settings and help'] },
        ],
        result:
          'Nothing has gone. **Contacts** and emails to check are now in **Outreach**.',
      },
    ],
    prs: [242],
  },
  '2026-12-24-one-list-one-thread': {
    area: 'Pipeline',
    who: 'Ant, every day; Sam when Ant is out',
    value:
      'The list used to stay long however many calls you made, and a seller’s texts and emails were on different pages. Now each one is **one job**, and when the list is empty **you are done**. Nobody who wrote to us gets missed.',
    steps: [
      {
        title: 'Start at the top of **Home**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: '6 sellers need you' },
          {
            kind: 'input',
            label: 'Ask Kept',
            placeholder: 'Ask Kept anything…',
          },
          { kind: 'heading', text: 'They got in touch' },
          {
            kind: 'card',
            title: 'Jo Example, AB1',
            text: '“Can you ring me today?”',
          },
          { kind: 'button', label: 'Reply', target: true },
          { kind: 'button', label: 'Call', variant: 'outline' },
          { kind: 'button', label: 'Done', variant: 'outline' },
        ],
        result:
          'People who got in touch come first, then new ones, then today’s calls. The red badge is the same 6.',
      },
      {
        title: 'Tap **Call**, then say **how it went**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'How did it go with Jo?' },
          {
            kind: 'card',
            title: 'No answer',
            text: 'The next try books itself',
          },
          {
            kind: 'card',
            title: 'Spoke to them',
            text: 'Pick when you talk next',
            target: true,
          },
          { kind: 'card', title: 'Not now', text: 'We ask them again later' },
          { kind: 'card', title: 'Not for us', text: 'Close this seller' },
        ],
        result: 'The question waits for you while you are on the phone.',
      },
      {
        title: 'Pick **when you talk next**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'When do you talk next?' },
          { kind: 'text', text: 'Jo is off your list until then.' },
          { kind: 'button', label: 'Tomorrow', target: true },
          { kind: 'button', label: 'In a week', variant: 'outline' },
          { kind: 'button', label: 'Pick a day', variant: 'outline' },
        ],
        result:
          'The list goes down by one. Wrong tap? Press **Undo** at the bottom.',
      },
      {
        title: 'Answer in **one thread**',
        surface: 'dashboard',
        nav: 'Inbox',
        path: '/inbox/seller/example',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Jo Example' },
          { kind: 'text', text: 'Next: They are waiting for an answer' },
          {
            kind: 'card',
            title: 'Email · Ant · 4:02pm',
            text: 'Thanks Jo. Friday at 10 works for us.',
          },
          {
            kind: 'card',
            title: 'Text · Jo · 5:15pm',
            text: 'Can you ring me today?',
          },
          { kind: 'tabs', items: ['Text', 'Email', 'WhatsApp'], active: 0 },
          {
            kind: 'input',
            label: 'Write to Jo',
            value: 'Yes, Ant will ring you at 6.',
            target: true,
          },
        ],
        result:
          'Texts, emails and calls in the order they happened. Tap the name at the top to open the card.',
      },
      {
        title: 'Clear the **quiet ones**, one at a time',
        surface: 'dashboard',
        nav: 'Home',
        path: '/catch-up',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Catch up' },
          { kind: 'text', text: '1 of 19' },
          {
            kind: 'card',
            title: 'Rosa Sample, CD2',
            text: 'Rang twice, texted once. No reply.',
          },
          { kind: 'heading', text: 'What happens next?' },
          {
            kind: 'card',
            title: 'Book a date',
            text: 'Off your list until then',
          },
          {
            kind: 'card',
            title: 'Not now',
            text: 'We ask them again in a few months',
          },
          {
            kind: 'card',
            title: 'Close',
            text: 'Say why. Nothing is deleted',
            target: true,
          },
        ],
        result:
          'The next one slides in. Good to do **together on the first day back**.',
      },
      {
        title: 'A strange number? Say **whose it is**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/inbox/number/example',
        action: 'click',
        screen: [
          { kind: 'heading', text: '07700 900000' },
          {
            kind: 'card',
            title: 'Text · 9:12am',
            text: 'It’s Jo, this is my new phone',
          },
          { kind: 'heading', text: 'Whose number is this?' },
          { kind: 'button', label: 'A seller we know', target: true },
          { kind: 'button', label: 'A new seller', variant: 'outline' },
          {
            kind: 'button',
            label: 'Not a seller. Hide it',
            variant: 'outline',
          },
        ],
        result: 'The texts go on that seller’s card. Kept never guesses.',
      },
    ],
  },
  '2026-12-24-calmer-today': {
    area: 'Pipeline',
    who: 'Sam and Ant, every morning',
    value:
      'The red number used to count every open item, so it was **big and hard to trust**. Now it means one thing: **sellers waiting for you**. You see who to call first, without a long scroll.',
    steps: [
      {
        title: 'Read the **latest update** on each card',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: '6 sellers need you' },
          { kind: 'heading', text: 'They got in touch' },
          {
            kind: 'card',
            title: 'Jo Example',
            text: '“Can you call after 5?”',
          },
          { kind: 'button', label: 'Reply', target: true },
        ],
        result:
          'Each card says the last thing that happened. The red number is the same 6.',
      },
      {
        title: 'Open **one group** at a time',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'When you have time' },
          {
            kind: 'row',
            cells: ['Messages, calls and offers', '3'],
            badge: '1 urgent',
            tone: 'red',
            target: true,
          },
          { kind: 'row', cells: ['New leads to check', '4'] },
          { kind: 'row', cells: ['Marketing to approve', '5'] },
        ],
        result: 'The group opens underneath. The rest stay folded away.',
      },
    ],
  },
  '2026-12-22-inbox-chat': {
    area: 'Email & calendar',
    who: 'Sam and Ant, on the phone',
    value:
      'Two lines from a seller used to sit between long copies of our own email. Now you **read it in seconds**, so a seller waiting for an answer is **harder to miss**.',
    steps: [
      {
        title: 'Look under **Waiting for you**',
        surface: 'dashboard',
        nav: 'Inbox',
        path: '/inbox',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Inbox' },
          { kind: 'heading', text: 'Waiting for you' },
          {
            kind: 'row',
            cells: ['Jo Example', '“Any news please?”'],
            target: true,
          },
        ],
        result: 'Each row shows the name and the last thing said.',
      },
      {
        title: 'Read **just the new words**',
        surface: 'dashboard',
        nav: 'Inbox',
        path: '/inbox/jo@example.com',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Jo Example' },
          {
            kind: 'card',
            title: 'Email · Jo · 9:12am',
            text: 'Any news please?',
          },
          {
            kind: 'button',
            label: 'Show the whole email',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'The older email they replied to opens underneath. Our own set emails fold the same way.',
      },
      {
        title: 'Reply from the **bottom of the screen**',
        surface: 'dashboard',
        nav: 'Inbox',
        path: '/inbox/jo@example.com',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Jo Example' },
          {
            kind: 'input',
            label: 'Write to Jo',
            value: 'Hi Jo, thanks for your note.',
            target: true,
          },
          { kind: 'button', label: 'Send' },
        ],
        result: 'It goes exactly as you type it.',
      },
    ],
  },
  '2026-12-22-holiday-text': {
    area: 'Settings & access',
    who: 'Sam and Ant, before a break',
    value:
      'Sellers know **when they will hear from you**, so nobody waits for a call that is not coming. It **switches itself off**, so there is nothing to remember.',
    steps: [
      {
        title: 'Pick your **First day back**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/messages',
        action: 'type',
        screen: [
          { kind: 'heading', text: '🎄 Holiday text' },
          { kind: 'checkbox', label: 'We are away', checked: true },
          {
            kind: 'input',
            label: 'First day back',
            value: '04/01/2027',
            target: true,
          },
        ],
        result: 'The weekday is worked out for you: Monday 4 January.',
      },
      {
        title: 'Check the words, then **Save all**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/messages',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Second text while you are away' },
          {
            kind: 'text',
            text: 'Example: Thanks Jo, that’s all the information we need for now. We’re taking a short break over the holidays and will get back to you on Monday 4 January.',
          },
          { kind: 'button', label: 'Save all', target: true },
        ],
        result:
          'New texts use it now. It stops by itself on your first day back.',
      },
    ],
  },
  '2026-12-20-card-text-button': {
    area: 'Pipeline',
    who: 'Sam and Ant, on the phone',
    prs: [227],
    value:
      'Texting a seller took a long scroll past money panels. Now it is **one tap** from the top of the card, in a chat screen you already know, so **replies go out faster**.',
    steps: [
      {
        title: 'Tap **Messages** on the card',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/example',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Jo Example' },
          { kind: 'button', label: 'Call' },
          {
            kind: 'button',
            label: 'Messages',
            variant: 'outline',
            target: true,
          },
          { kind: 'button', label: 'WhatsApp', variant: 'outline' },
          { kind: 'button', label: 'Done', variant: 'outline' },
        ],
        result: 'The chat opens full screen, newest message at the bottom.',
      },
      {
        title: 'Write and **Send**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/inbox/seller/example',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Jo Example' },
          {
            kind: 'text',
            text: 'Kept is answering their texts by itself. It stops when you write.',
          },
          {
            kind: 'input',
            label: 'Write to Jo',
            value: 'Thanks Jo, Ant will call you at 4pm.',
            target: true,
          },
          { kind: 'button', label: 'Send' },
        ],
        result:
          'It sends from the Kept number. The assistant pauses while you talk. Tap the name to open the card.',
      },
      {
        title: 'Money parts **fold away** early on',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/example',
        action: 'look',
        screen: [
          {
            kind: 'card',
            title: '💷 Offer, money and investors',
            text: 'For later. Tap to open',
            target: true,
          },
        ],
        result: 'On New and Talking cards. From Viewing on, they show in full.',
      },
    ],
  },
  '2026-12-20-ask-kept-charts': {
    area: 'Pipeline',
    who: 'Sam and Ant, on your phones',
    value:
      'Numbers in **one question** instead of digging through pages: how many leads came in, **where we lose them**, and **who to ring next**. Every figure is counted by code, so you can trust it.',
    steps: [
      {
        title: 'Ask for **leads by week**',
        surface: 'dashboard',
        path: '/',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Good afternoon, Sam.' },
          {
            kind: 'input',
            label: 'Ask Kept anything…',
            value: 'Leads by week',
            target: true,
          },
          { kind: 'stat', label: 'New leads by week', value: '8 this week' },
        ],
        result:
          'A bar for each week, split by where the leads came from. The line above it says if we are up or down.',
      },
      {
        title: 'See **where leads drop out**',
        surface: 'dashboard',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Where do leads drop out?' },
          {
            kind: 'card',
            title: 'Where leads drop out · last 90 days',
            text: 'New 20 → Talking 12 → Viewing 6',
            target: true,
          },
          { kind: 'badge', label: 'The biggest drop', tone: 'red' },
        ],
        result:
          'The biggest drop is marked in red, with the top reasons we lost people underneath.',
      },
      {
        title: 'Ask **who should I call today?**',
        surface: 'dashboard',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: "Today's call list" },
          {
            kind: 'card',
            title: '1 · Sample Seller, AB1',
            text: 'Wrote to us 2 hours ago',
            target: true,
          },
          {
            kind: 'card',
            title: '2 · Test Person, CD2',
            text: 'New lead, came in 2 hours ago',
          },
        ],
        result:
          'The same sellers as your list on Home, in the same order. Tap a name to open the card and press Call.',
      },
    ],
  },
  '2026-12-20-text-number': {
    area: 'Settings & access',
    who: 'Ant takes the calls; Sam or Ant can change who',
    prs: [224],
    value:
      'A seller who rang the text number heard a **Twilio demo**. Now the call **reaches a person**, and if nobody answers they are asked to text, so **no caller is lost**.',
    steps: [
      {
        title: 'Check **it’s all working**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/text-number',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Is it all working?' },
          { kind: 'text', text: '✅ Twilio secret key (Auth Token)' },
          { kind: 'text', text: '❌ Seller calls come to the app' },
          { kind: 'button', label: 'Connect the number', target: true },
        ],
        result: 'One tap points the number’s texts and calls at the app.',
      },
      {
        title: 'Set **who takes calls**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/text-number',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Calls to this number' },
          { kind: 'input', label: 'Who takes calls', value: 'Ant' },
          {
            kind: 'input',
            label: 'Their mobile',
            value: '07700 900000',
            target: true,
          },
          { kind: 'button', label: 'Save' },
        ],
        result:
          'Calls ring that mobile, showing the seller’s number. The call is noted on the seller’s card.',
      },
      {
        title: 'Send a **test text**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/text-number',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Send a test text' },
          { kind: 'input', label: 'Your mobile', value: '07700 900000' },
          { kind: 'button', label: 'Send test', target: true },
        ],
        result: '✅ Sent. It should arrive in a few seconds.',
      },
    ],
  },
  '2026-12-20-seller-texts': {
    area: 'Pipeline',
    who: 'Sam and Ant; Sam sets up Twilio once',
    prs: [221],
    value:
      'Leads went cold because we answered hours later and had only an email. Now every seller with a mobile gets a **text in a minute**, the assistant gathers **address, reason, name and a call time**, and sends the booking link, so **more clicks become calls**.',
    steps: [
      {
        title: 'Check texts are **set up**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/messages',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Texts to sellers' },
          {
            kind: 'text',
            text: '✅ Set up. Texts go from the Kept number.',
            target: true,
          },
          {
            kind: 'checkbox',
            label: 'Send the first text by itself',
            checked: true,
          },
          {
            kind: 'checkbox',
            label: 'The assistant replies by itself',
            checked: true,
          },
        ],
        result:
          'Until the Twilio keys are added it says "Not set up yet" and nothing is sent. Steps are in docs/SMS.md.',
      },
      {
        title: '**A/B test** the first text',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/messages',
        action: 'click',
        screen: [
          {
            kind: 'checkbox',
            label: 'Run the A/B test',
            checked: true,
            target: true,
          },
          { kind: 'row', cells: ['A', 'Sent 34', 'Replied 41%'] },
          {
            kind: 'row',
            cells: ['B', 'Sent 31', 'Replied 58%'],
            badge: '🏆',
            tone: 'green',
          },
          { kind: 'button', label: 'Use B', variant: 'outline' },
        ],
        result:
          'Write a version B, tick the box, and half of new sellers get each. Once one clearly wins, tap Use. The assistant copies the winner’s tone.',
      },
      {
        title: 'Change the **first text** if you like',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/messages',
        action: 'type',
        screen: [
          {
            kind: 'input',
            label: 'First text',
            value: 'Hi {name}, it’s Kept. Thanks for your enquiry…',
            target: true,
          },
          { kind: 'button', label: 'Save', variant: 'primary' },
        ],
        result: '"Reply STOP to stop texts." is added if you leave it out.',
      },
      {
        title: 'Read the chat on the card under **Messages**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/sample',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Messages' },
          { kind: 'text', text: '🤖 The assistant is answering' },
          {
            kind: 'card',
            title: '📱 Text · Kept assistant',
            text: 'Thanks. Why are you thinking of selling?',
          },
          {
            kind: 'card',
            title: '📱 Text · Seller',
            text: 'It was my dad’s house.',
            target: true,
          },
        ],
        result:
          'Texts and emails in one chat. What they told us shows at the top: address, reason, name, call time.',
      },
      {
        title: 'Reply yourself with **Send text**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/sample',
        action: 'click',
        screen: [
          {
            kind: 'input',
            label: 'Text them',
            placeholder: 'Write a text…',
            value: 'Ant here, I’ll call you at 4.',
          },
          {
            kind: 'button',
            label: 'Send text',
            variant: 'primary',
            target: true,
          },
          {
            kind: 'button',
            label: '▶️ Let the assistant carry on',
            variant: 'outline',
          },
        ],
        result:
          'It sends from the Kept number. The assistant pauses for this seller until you let it carry on.',
      },
    ],
  },
  '2026-12-20-phone-app': {
    area: 'Pipeline',
    who: 'Sam and Ant, on your phones',
    value:
      'Leads go cold fast. The phone now **buzzes the moment one lands**, and **Ask Kept** gets you to the right seller in one question, without hunting through pages.',
    steps: [
      {
        title: 'Put Kept on your **home screen**',
        surface: 'phone',
        path: '/settings/phone',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Kept on your phone' },
          {
            kind: 'card',
            title: 'Put Kept on your home screen',
            text: 'In Safari, tap Share, then Add to Home Screen.',
            target: true,
          },
        ],
        result:
          'Kept gets its own icon and opens like an app. On iPhone this step is needed for alerts.',
      },
      {
        title: 'Tap **Turn on alerts on this phone**',
        surface: 'phone',
        path: '/settings/phone',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Turn on alerts' },
          {
            kind: 'button',
            label: 'Turn on alerts on this phone',
            target: true,
          },
        ],
        result: 'Say Allow. A test alert arrives in a few seconds.',
      },
      {
        title: 'Ask **Kept anything**',
        surface: 'phone',
        path: '/',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Good morning, Sam.' },
          {
            kind: 'input',
            label: 'Ask Kept anything…',
            value: 'Who do I need to call today?',
            target: true,
          },
          {
            kind: 'card',
            title: 'Sample Seller, AB1',
            text: 'New · Mon 10:00 · Second try',
          },
        ],
        result:
          'It answers in plain words and shows the cards. Tap a card to open it.',
      },
      {
        title: 'Tap **Do it** to make a change',
        surface: 'phone',
        path: '/',
        action: 'click',
        screen: [
          {
            kind: 'text',
            text: 'Sample Seller didn’t answer, try again tomorrow at 10',
          },
          {
            kind: 'card',
            title: 'Log a call with Sample Seller, AB1: no answer',
          },
          { kind: 'button', label: 'Do it', target: true },
        ],
        result:
          'Nothing changes until you tap. It never texts, emails or makes an offer: you do that from the card.',
      },
    ],
  },
  '2026-12-20-chase-steps': {
    area: 'Pipeline',
    who: 'Ant, every day; Sam to set the WhatsApp words',
    prs: [220],
    value:
      'Leads with no reply sat on the board for weeks. Now each gets **three tries**, the next try is booked for you, and then the card is **closed as No reply**, so the board shows only sellers worth time.',
    steps: [
      {
        title: 'See **Try 1 of 3** on a New card',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'New' },
          {
            kind: 'card',
            title: 'Sample Seller',
            text: 'AB1 2CD · From: Facebook form',
          },
          { kind: 'badge', label: 'Try 1 of 3', tone: 'grey', target: true },
          { kind: 'text', text: 'Next: Tue 22 Dec · 2nd try' },
        ],
        result:
          'A call with no answer, a WhatsApp or an email counts as a try, once a day. The next try is booked for you.',
      },
      {
        title: 'After 3 tries, tap **Close: no reply**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline',
        action: 'click',
        screen: [
          {
            kind: 'card',
            title: 'Sample Seller',
            text: 'AB1 2CD · From: Website',
          },
          { kind: 'badge', label: 'Try 3 of 3', tone: 'amber' },
          {
            kind: 'button',
            label: 'Close: no reply',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'The card moves to Closed as **No reply**. Open it and tap Bring back if they get in touch.',
      },
      {
        title: 'Write your own WhatsApp message',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/messages',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Messages' },
          {
            kind: 'input',
            label: 'Message',
            value: 'Hi {name}, it’s Ant at Kept. Thanks for your enquiry…',
            target: true,
          },
          { kind: 'button', label: 'Save', variant: 'primary' },
        ],
        result:
          '{name} and {postcode} fill in for each seller. The 💬 WhatsApp button uses it at once.',
      },
      {
        title: 'Check the **Numbers** tab',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline?tab=numbers',
        action: 'look',
        screen: [
          {
            kind: 'tabs',
            items: ['Pipeline', 'Not now', 'Closed', 'Numbers'],
            active: 3,
          },
          {
            kind: 'stat',
            label: 'Gave a phone number',
            value: '6 of 9',
            target: true,
          },
          { kind: 'stat', label: 'Moved to Talking', value: '4' },
          { kind: 'stat', label: 'Completed', value: '0' },
        ],
        result:
          'Each step from enquiry to sale, this week and the last four. Fix the step where most sellers drop out.',
      },
    ],
  },
  '2026-12-19-dont-count-me': {
    area: 'Marketing',
    who: 'Sam and Ant, once in each browser',
    value:
      'Our own visits and test enquiries were counted as if sellers made them. Switch it on and **PostHog leaves them out**, and test enquiries are **not reported to Google or Meta** as leads.',
    prs: [186],
    steps: [
      {
        title: 'Open **wearekept.co.uk/internal**',
        surface: 'website',
        path: 'wearekept.co.uk/internal',
        action: 'click',
        screen: [
          { kind: 'text', text: 'For the Kept team' },
          { kind: 'heading', text: 'Don’t count this browser' },
          { kind: 'text', text: 'This browser is counted like any visitor.' },
          {
            kind: 'button',
            label: 'Don’t count this browser',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'The page is linked from nowhere on the site. Type the address in. Press the button once.',
      },
      {
        title: 'Check it says **not counted**',
        surface: 'website',
        path: 'wearekept.co.uk/internal',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Don’t count this browser' },
          {
            kind: 'text',
            text: 'This browser is not counted.',
            target: true,
          },
          {
            kind: 'button',
            label: 'Count this browser again',
            variant: 'primary',
          },
        ],
        result:
          'Done for this browser. PostHog marks your visits as ours, and its standard filter leaves them out.',
      },
      {
        title: 'Do the same on your **phone**',
        surface: 'phone',
        path: 'wearekept.co.uk/internal',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Don’t count this browser' },
          {
            kind: 'button',
            label: 'Don’t count this browser',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'It is saved **per browser**. Clearing browsing data or a private window starts it fresh.',
      },
    ],
  },
  '2026-12-13-pipeline-six': {
    area: 'Pipeline',
    who: 'Sam and Ant, every day',
    value:
      'A seller who waits goes elsewhere. **Call or WhatsApp in one tap** from the board, and nobody who said "not now" is forgotten.',
    prs: [202],
    steps: [
      {
        title: 'Tap **💬 WhatsApp** on a card',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Pipeline' },
          {
            kind: 'card',
            title: 'Sample Seller · AB1 2CD',
            text: '✨ Inherited flat, wants a quick sale.',
          },
          { kind: 'button', label: '📞 Call', variant: 'outline' },
          {
            kind: 'button',
            label: '💬 WhatsApp',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'Your own WhatsApp opens with a draft. You press Send. Nothing goes by itself.',
      },
      {
        title: '**Find a seller** by postcode, name or phone',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline',
        action: 'type',
        screen: [
          {
            kind: 'input',
            label: 'Search',
            placeholder: 'Find a seller: postcode, name or phone',
            value: 'AB1 2CD',
            target: true,
          },
          {
            kind: 'row',
            cells: ['Sample Seller', 'AB1 2CD'],
            badge: 'Talking',
          },
        ],
        result: 'Every card that matches shows, whatever its stage.',
      },
      {
        title: 'Not ready? Tap **✕ Remove**, then pick a month',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'When do we ask again?' },
          { kind: 'button', label: 'In 1 month', variant: 'outline' },
          {
            kind: 'button',
            label: 'In 3 months',
            variant: 'outline',
            target: true,
          },
          { kind: 'button', label: 'In 6 months', variant: 'outline' },
        ],
        result:
          'The card moves to the **Not now** tab and comes back on **Home** on that date.',
      },
      {
        title: 'Open the **Numbers** tab',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline?tab=numbers',
        action: 'look',
        screen: [
          {
            kind: 'tabs',
            items: ['Pipeline', 'Not now', 'Closed', 'Numbers'],
            active: 3,
          },
          { kind: 'stat', label: 'New sellers', value: '6' },
          {
            kind: 'stat',
            label: 'Reached within 24 hours',
            value: '5 of 6',
            target: true,
          },
          { kind: 'stat', label: 'Offers sent', value: '1' },
        ],
        result:
          'This week next to the last four weeks. Made-up numbers here; yours are live.',
      },
    ],
  },
  '2026-12-13-changelog': {
    area: 'Settings & access',
    who: 'Sam and Ant',
    value:
      'Nothing we build is wasted because nobody knew it was there. Each change says **why it matters** and **shows how to use it**, and Ant can say what works.',
    steps: [
      {
        title: 'Open **Changelog** in the sidebar',
        surface: 'dashboard',
        nav: 'Changelog',
        path: '/changelog',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Changelog' },
          {
            kind: 'tabs',
            items: ['Everything', 'Pipeline', 'Scout', 'Auctions'],
          },
          {
            kind: 'card',
            title: 'Unsold auction lots, every morning',
            text: 'A free list of homes that failed at auction.',
            target: true,
          },
          {
            kind: 'card',
            title: 'A login for your ads person',
            text: 'Ben sees one page.',
          },
        ],
        result:
          'Every change since June, newest first. Pick an area to narrow it.',
      },
      {
        title: 'Read **Why it matters**, then press **Play**',
        surface: 'dashboard',
        nav: 'Changelog',
        path: '/changelog/2026-12-13-unsold-auction-lots',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Unsold auction lots, every morning' },
          {
            kind: 'card',
            title: 'Why it matters',
            text: 'Sellers in a hurry, with a firm to ring.',
          },
          { kind: 'button', label: 'Play', variant: 'primary', target: true },
        ],
        result:
          'A short walk-through plays: a pointer shows each click. Pause or step through it.',
      },
      {
        title: 'Leave a **comment**',
        surface: 'dashboard',
        nav: 'Changelog',
        path: '/changelog/2026-12-13-unsold-auction-lots',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Comments' },
          {
            kind: 'input',
            label: 'Add a comment',
            value: 'Useful. Can it show Savills too?',
            target: true,
          },
          { kind: 'button', label: 'Post comment', variant: 'primary' },
        ],
        result:
          'The comment shows under the change and in **Latest comments** at the top of the changelog.',
      },
    ],
  },
  '2026-12-13-avm-own-sale': {
    area: 'Valuation',
    who: 'Sam and Ant, on every lead before an offer',
    value:
      "Nearby sales cannot tell an estate flat from a private one. The home's own last sale can. On 208 past sales the typical miss fell from **13.8% to 9.7%**, so fewer offers start from a wrong figure.",
    prs: [209],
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
            cells: ['12 Sample Road', 'Flat', '£180,000'],
            target: true,
          },
          { kind: 'row', cells: ['8 Example Close', 'Semi', '£260,000'] },
        ],
        result:
          'The lead page opens. The valuation sits under **Market value (AVM)**.',
      },
      {
        title: 'Read the **honest range**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample',
        action: 'look',
        screen: [
          { kind: 'stat', label: 'Market value (AVM)', value: '£180,000' },
          {
            kind: 'text',
            text: '£140,000 – £220,000. 8 in 10 homes like this sell within ±22%',
            target: true,
          },
        ],
        result:
          'Real prices land this far from the figure. A flat with no earlier sale is ±49%: **view it before you trust the figure.** Just for you two, never a seller.',
      },
      {
        title: "Check **the home's own sale**",
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/sample',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: "Includes this home's own sale: £150,000 in 2019 (£175,000 at today's local prices), 60% of the figure. Nearby sales alone: £188,000.",
            target: true,
          },
        ],
        result:
          'Sold in the last 12 years: **60%** of the figure. Older: **30%**. Done up since? The figure may be low.',
      },
    ],
  },
  '2026-12-13-marketing-access': {
    area: 'Settings & access',
    who: 'Sam or Ant gives access; Ben (ads) uses the report',
    value:
      'Ben can judge **which advert brings real sellers** without asking us for numbers. He sees one page and nothing else, so **deals, offers and emails stay private**.',
    prs: [207],
    steps: [
      {
        title: 'Open **Settings → Marketing access**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Settings' },
          { kind: 'card', title: 'Booking', text: 'Your Calendly link' },
          {
            kind: 'card',
            title: 'Marketing access · Your ads person',
            text: 'Who can open the Marketing report',
            target: true,
          },
          { kind: 'card', title: 'Scouting', text: 'Run scout now' },
        ],
        result: 'The Marketing access page opens.',
      },
      {
        title: 'Type their email and press **Give access**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/marketing-access',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Marketing access' },
          {
            kind: 'input',
            label: 'Email',
            placeholder: 'ben@…',
            value: 'ben@agency.co.uk',
            target: true,
          },
          { kind: 'button', label: 'Give access', variant: 'primary' },
        ],
        result:
          'Their email joins the list. **Test with a spare email of your own first.**',
      },
      {
        title: 'Invite them in **Clerk**; they sign up from the email',
        surface: 'gmail',
        path: 'Inbox',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'You have been invited to Kept' },
          {
            kind: 'text',
            text: 'Sent from the Clerk dashboard: Users, Invitations, Invite. Sign-ups are invite-only, so the sign-up page alone will not let them in.',
          },
          {
            kind: 'button',
            label: 'Accept invitation',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'They set a password and land on the **Marketing report**. Every other page stays closed.',
      },
      {
        title: 'They pick a window and read **By source**',
        surface: 'dashboard',
        path: '/reports/marketing',
        action: 'click',
        screen: [
          {
            kind: 'tabs',
            items: ['7 days', '30 days', '90 days', '1 year'],
            active: 1,
          },
          {
            kind: 'row',
            cells: ['Google Ads', '14 enquiries'],
            badge: '3 viewing',
            tone: 'green',
            target: true,
          },
          {
            kind: 'row',
            cells: ['Meta Ads', '9 enquiries'],
            badge: '1 offer',
            tone: 'blue',
          },
          { kind: 'row', cells: ['Direct', '5 enquiries'] },
          { kind: 'button', label: 'Download spreadsheet', variant: 'outline' },
        ],
        result:
          'Clicking a source shows only its enquiries, each with its campaign and its **stage now**.',
      },
      {
        title: 'Remove them when the work ends',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/marketing-access',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Marketing access' },
          {
            kind: 'row',
            cells: ['ben@agency.co.uk', 'Signed up'],
            badge: 'Ready',
            tone: 'green',
          },
          { kind: 'button', label: 'Remove', variant: 'danger', target: true },
        ],
        result: 'Their next page load is refused. Nothing else changes.',
      },
    ],
  },
  '2026-12-13-avm-worst-misses': {
    area: 'Valuation',
    who: 'Sam and Ant, once a month after the accuracy check runs',
    value:
      'One headline number cannot tell you **where** the valuation goes wrong. This shows the worst misses and what they share, so the next fix is aimed, not guessed. **It never changes the valuation by itself.**',
    prs: [206],
    steps: [
      {
        title: 'Open **Valuation accuracy**',
        surface: 'dashboard',
        nav: 'Valuation accuracy',
        path: '/appraisals/backtest',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Valuation accuracy' },
          { kind: 'stat', label: 'Median error', value: '12%' },
          {
            kind: 'card',
            title: 'Worst misses',
            text: 'The 12 worst of 120 matched sales. Each missed by 25% or more.',
            target: true,
          },
        ],
        result:
          'Scroll to **Worst misses**. Under 30 matched sales it says how many there are so far, and nothing else.',
      },
      {
        title: 'Read **What they share**',
        surface: 'dashboard',
        nav: 'Valuation accuracy',
        path: '/appraisals/backtest',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'What they share' },
          { kind: 'text', text: 'Counted by code.' },
          {
            kind: 'row',
            cells: [
              'No verified size',
              '6 of the 12 worst · 20% of all matched sales',
            ],
            badge: '2.5 times as common',
            tone: 'amber',
            target: true,
          },
          {
            kind: 'row',
            cells: ['Flat', '5 of the 12 worst · 25% of all matched sales'],
            badge: '1.7 times as common',
            tone: 'grey',
          },
        ],
        result:
          'Each line compares the worst misses with **all** matched sales. Code does every count.',
      },
      {
        title: 'Read **The model’s read**',
        surface: 'dashboard',
        nav: 'Valuation accuracy',
        path: '/appraisals/backtest',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'The model’s read' },
          {
            kind: 'text',
            text: 'The model picks a combination and writes the words. Code does the counting. A guess to test, not a finding.',
          },
          {
            kind: 'card',
            title: 'Flats with no verified size',
            text: 'To test first: value these past sales again on the hold-out.',
            target: true,
          },
        ],
        result:
          'A note that does not hold up when counted is **dropped**. A note is a guess to try on past sales, never a reason to change the method.',
      },
      {
        title: 'Check the **worst misses table**',
        surface: 'dashboard',
        nav: 'Valuation accuracy',
        path: '/appraisals/backtest',
        action: 'look',
        screen: [
          {
            kind: 'row',
            cells: ['Miss', 'Property', 'Estimate', 'Sold for', 'Error'],
          },
          {
            kind: 'row',
            cells: ['1', '14 Sample Street', '£200,000', '£150,000', '+33%'],
            tone: 'red',
            target: true,
          },
          {
            kind: 'text',
            text: 'Nothing here changes the valuation. A change to the method is tried on the hold-out of past sales first.',
          },
        ],
        result:
          'Each row shows the estimate, the sale price and the gap. The model never sees the address or the price.',
      },
    ],
  },
  '2026-12-13-unsold-lots-worth-a-call': {
    area: 'Auctions',
    who: 'Sam or Ant, each morning, before ringing auctioneers',
    value:
      'You no longer read hundreds of rows to find a few good homes. The best rise to the top with the reason beside them. **Free:** no paid lookups and no AI calls.',
    prs: [205],
    steps: [
      {
        title: 'Open **Auctions**',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Unsold lots, still available' },
          {
            kind: 'checkbox',
            label: 'Worth a call (28)',
            checked: true,
            target: true,
          },
          { kind: 'checkbox', label: 'Only my areas' },
          { kind: 'checkbox', label: 'Show contacted and passed' },
        ],
        result:
          'The list opens on **Worth a call**: the short list, best first. Untick it to see every lot.',
      },
      {
        title: 'Read **why** a lot made the list',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'look',
        screen: [
          {
            kind: 'row',
            cells: [
              '14 Sample Street, Exampletown',
              'Terraced',
              'Guide was £90,000',
            ],
            target: true,
          },
          { kind: 'badge', label: 'Executor sale', tone: 'green' },
          { kind: 'badge', label: 'Failed at 2 sales', tone: 'green' },
          { kind: 'badge', label: 'Guide cut between sales', tone: 'green' },
          { kind: 'badge', label: '62 days unsold', tone: 'green' },
        ],
        result:
          'The green tags are the reasons, in plain words. A home listed at two sales is **one row**.',
      },
      {
        title: 'Look at **local sold prices**',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: 'Local terraced houses: middle sold price £160,000 (24 sales)',
            target: true,
          },
          {
            kind: 'badge',
            label: 'Guide is 56% of local sold prices',
            tone: 'green',
          },
        ],
        result:
          'Land Registry sales of the same kind of home in the postcode sector. It **orders the list**. It is **not a valuation**, and never goes to a seller or an offer.',
      },
      {
        title: 'Mind the amber **Check** tags',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'look',
        screen: [
          {
            kind: 'row',
            cells: ['Flat 2, 8 Example Road', 'Flat', 'Guide was £40,000'],
          },
          {
            kind: 'badge',
            label: 'Check: Short lease',
            tone: 'amber',
            target: true,
          },
          {
            kind: 'badge',
            label:
              'Guide is 20% of local sold prices: find out why before ringing',
            tone: 'amber',
          },
        ],
        result:
          'Short lease, structural repairs or knotweed keep a lot **off the short list**. A very low guide earns no points.',
      },
      {
        title: 'Ring the **branch** and tick it off',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'click',
        screen: [
          {
            kind: 'text',
            text: 'Who to ring: Auction House UK · Example branch',
          },
          { kind: 'text', text: '01632 960000' },
          {
            kind: 'button',
            label: 'Contacted',
            variant: 'outline',
            target: true,
          },
          { kind: 'button', label: 'Not for us', variant: 'outline' },
        ],
        result:
          'You ring the auctioneer, not the owner. **Nothing is sent for you.** The row leaves the list.',
      },
    ],
  },
  '2026-12-13-unsold-auction-lots': {
    area: 'Auctions',
    who: 'Sam or Ant, each morning',
    value:
      'A home that failed at auction has a full address, a seller in a hurry and a firm to ring. You get a fresh list of them every morning **at no cost**.',
    prs: [203],
    steps: [
      {
        title: 'Open **Auctions**',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'click',
        screen: [
          {
            kind: 'heading',
            text: 'Unsold lots, still available',
            target: true,
          },
          {
            kind: 'text',
            text: 'These went to auction and did not sell. The auction house is inviting offers. Ring the auctioneer, not the owner.',
          },
          { kind: 'heading', text: 'Coming up at auction' },
        ],
        result:
          'The unsold lots sit at the top, above the upcoming auctions. Read each morning from **Auction House UK** and **Clive Emson**.',
      },
      {
        title: 'Tick **Only my areas**',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'click',
        screen: [
          { kind: 'checkbox', label: 'Only my areas', target: true },
          {
            kind: 'input',
            label: 'Postcode',
            placeholder: 'Postcode (e.g. M40)',
          },
          {
            kind: 'row',
            cells: ['14 Sample Street, Exampletown', 'In your areas'],
            badge: 'New',
            tone: 'green',
          },
        ],
        result:
          'Only lots in your scan areas show. Set the areas in **Settings → Scouting**.',
      },
      {
        title: 'Open the lot, then ring the **auctioneer**',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'click',
        screen: [
          {
            kind: 'row',
            cells: ['14 Sample Street, Exampletown', 'Clive Emson'],
          },
          { kind: 'button', label: 'Lot 12', variant: 'outline', target: true },
        ],
        result:
          'The auction house’s own lot page opens. The firm is your contact. **Nothing is sent for you.**',
      },
      {
        title: 'Clear the row: **Contacted** or **Not for us**',
        surface: 'dashboard',
        nav: 'Auctions',
        path: '/auctions',
        action: 'click',
        screen: [
          { kind: 'row', cells: ['14 Sample Street, Exampletown', 'Terraced'] },
          { kind: 'button', label: 'Contacted', variant: 'outline' },
          {
            kind: 'button',
            label: 'Not for us',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'The row leaves the list. **Undo** brings it back. A lot that sells drops off by itself.',
      },
      {
        title: 'Watch for the card on **Home**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'When you have time' },
          {
            kind: 'card',
            title: '2 unsold auction lots in your areas',
            target: true,
          },
        ],
        result:
          'A new lot in one of your areas raises **one card a day**, so you do not have to check.',
      },
    ],
  },
  '2026-12-10-probate-notices': {
    area: 'Scout',
    who: 'Sam or Ant, after running the scout',
    value:
      'Inherited homes reach you **before they go on the market**, with the firm to write to. Each notice costs a few paid lookups, so it is **capped at 10 a run**.',
    prs: [203],
    steps: [
      {
        title: 'Press **Run scout now**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Your areas' },
          { kind: 'row', cells: ['Example district', 'Prime focus'] },
          {
            kind: 'button',
            label: 'Run scout now',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'The scout runs. Probate notices in your scan areas now get **up to 10 places** of their own.',
      },
      {
        title: 'Find the notice on **Scout**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          {
            kind: 'tabs',
            items: ['New', 'Shortlist', 'Needs triage', 'All'],
            active: 0,
          },
          {
            kind: 'row',
            cells: ['14 Sample Street, Exampletown', 'gazette'],
            target: true,
          },
          { kind: 'row', cells: ['8 Example Road', 'Reduced'] },
        ],
        result:
          'Notice leads carry the **gazette** tag. These homes are not listed for sale yet.',
      },
      {
        title: 'Read **who to write to**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/lead-123',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Probate notice · The Gazette' },
          {
            kind: 'card',
            title: 'Write to',
            text: 'Example & Co Solicitors',
            target: true,
          },
          { kind: 'stat', label: 'Estate of', value: 'Example Person' },
          { kind: 'stat', label: 'Claims close', value: '5 February 2027' },
          { kind: 'button', label: 'Read the notice', variant: 'outline' },
        ],
        result:
          'Write to the **firm**. The name on a notice is the person who **died**: it is never the contact.',
      },
      {
        title: 'Check a **care home** warning',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/lead-123',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: 'The last address on the notice is a care home. This is the address they lived at before. Check it has not already been sold.',
            target: true,
          },
        ],
        result:
          'Care homes and overseas addresses are dropped. The address comes from the notice’s own address field, not a guess.',
      },
    ],
  },
  '2026-12-05-one-pipeline': {
    area: 'Pipeline',
    who: 'Sam and Ant, every day',
    value:
      'One list of sellers, not two. Every enquiry is a card **the moment it arrives**, with a timer, so nobody waits for a call. Each seller has a next step, so **no one is forgotten**.',
    prs: [200, 201],
    steps: [
      {
        title: 'Open **Home** and start at the top',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: '2 sellers need you' },
          {
            kind: 'card',
            title: 'Call now · 12m waiting',
            text: 'Alex Example · New',
            target: true,
          },
          {
            kind: 'card',
            title: 'Next step overdue',
            text: 'Jo Sample · Talking',
          },
        ],
        result:
          'The sellers who need a person now, most urgent first. Everyone else is on **Pipeline**.',
      },
      {
        title: 'Read the card: **From** and the timer',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'New' },
          {
            kind: 'card',
            title: 'Alex Example',
            text: 'XX1 2YY · From: Website · Google Ads',
            target: true,
          },
          { kind: 'badge', label: 'Call now · 12m waiting', tone: 'green' },
          { kind: 'button', label: 'Talking →', variant: 'outline' },
        ],
        result:
          'Green in the first hour, amber up to 24 hours, **red after**. Every website, Facebook form and agent enquiry lands here at **New**.',
      },
      {
        title: 'Reach them with **Call**, **WhatsApp** or **Email**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/deal-123',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Alex Example' },
          { kind: 'button', label: '📞 Call', variant: 'primary' },
          {
            kind: 'button',
            label: '💬 WhatsApp',
            variant: 'outline',
            target: true,
          },
          { kind: 'button', label: '✉️ Email', variant: 'outline' },
          {
            kind: 'text',
            text: 'WhatsApp opens on your phone with a short draft. Change it if you like. Nothing sends until you press Send.',
          },
        ],
        result:
          'Your own WhatsApp opens with a draft. **Nothing is sent** until you press Send.',
      },
      {
        title: 'Give them a **Next step** and **Save**',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/deals/deal-123',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Next step' },
          { kind: 'button', label: 'Tomorrow 10am', variant: 'outline' },
          {
            kind: 'input',
            label: 'What',
            placeholder: 'What? e.g. Call back, book viewing',
            value: 'Call back',
            target: true,
          },
          { kind: 'button', label: 'Save', variant: 'primary' },
        ],
        result:
          'No next step, or an overdue one, turns the card **red** and puts it on **Home**.',
      },
      {
        title: '**Remove** spam, tests and duplicates',
        surface: 'dashboard',
        nav: 'Pipeline',
        path: '/pipeline',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Remove: why?' },
          {
            kind: 'button',
            label: 'Spam or test',
            variant: 'outline',
            target: true,
          },
          { kind: 'button', label: 'Duplicate', variant: 'outline' },
          {
            kind: 'text',
            text: 'It moves to Closed. Nothing is deleted.',
          },
        ],
        result:
          'The card moves to **Closed**. Move it back from the card to undo.',
      },
      {
        title: 'Chase a Scout lead: **Move to pipeline**',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Scout' },
          { kind: 'row', cells: ['14 Sample Street, Exampletown', 'Score 62'] },
          {
            kind: 'button',
            label: 'Move to pipeline →',
            variant: 'primary',
            target: true,
          },
        ],
        result:
          'The lead gets a card, **From: Scout**. Leads was renamed **Scout**, and Quotes is now the **Enquiry log**.',
      },
    ],
  },
  '2026-12-03-scout-tune-up': {
    area: 'Scout',
    who: 'Sam and Ant, when triaging Scout leads',
    value:
      'Scores you can trust a little more, and a scout that can be **measured**. Three quiet faults are fixed, and every first score is kept, so later you can check if the scout was right.',
    prs: [198],
    steps: [
      {
        title: 'Look for **Ripe for modernisation** on Scout',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Scout' },
          {
            kind: 'row',
            cells: [
              '14 Sample Street, Exampletown',
              'Needs full modernisation',
            ],
            target: true,
          },
          { kind: 'badge', label: '🔧 Ripe for modernisation', tone: 'green' },
        ],
        result:
          'The check now reads the **listing’s own description**. Before, it only saw the address.',
      },
      {
        title: 'Read the **Weekly review** on Home',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'When you have time' },
          {
            kind: 'card',
            title: 'Weekly review',
            text: 'Week of 7 Dec 2026 · new leads this week: the real count',
            target: true,
          },
        ],
        result:
          'It used to read **zero new leads** every week. It now counts the leads really stored.',
      },
      {
        title: 'Run the scout as usual',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/scouting',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Your areas' },
          {
            kind: 'button',
            label: 'Run scout now',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'Every lead’s **first score is frozen**. A repossession no longer earns points twice, so some leads score a little lower.',
      },
    ],
  },
  '2026-12-01-book-a-call': {
    area: 'Email & calendar',
    who: 'Ant takes the calls; Sam or Ant sets it up once',
    value:
      'No more emails back and forth to find a time. Sellers pick a slot in **Ant’s calendar**, and the booking is logged on its own.',
    prs: [187],
    steps: [
      {
        title: 'Open **Settings → Booking**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Settings' },
          { kind: 'card', title: 'Google · Gmail, Calendar, Drive' },
          {
            kind: 'card',
            title: 'Booking · Calls with sellers',
            text: 'Paste Ant’s Google Calendar booking link so sellers pick a time for a call themselves.',
            target: true,
          },
          { kind: 'card', title: 'Scouting · Target postcodes' },
        ],
        result: 'The Booking page opens.',
      },
      {
        title: 'Paste the **Booking link**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/booking',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Booking' },
          {
            kind: 'input',
            label: 'Booking link',
            placeholder: 'https://calendar.app.google/…',
            value: 'https://calendar.app.google/example',
            target: true,
          },
          { kind: 'input', label: 'Who takes the call', value: 'Ant' },
          {
            kind: 'input',
            label: 'Calendar the bookings land in',
            placeholder: 'ant@…',
          },
        ],
        result:
          'Make the link in Google Calendar: **Create → Appointment schedule**. Bookings land in whoever owns the link, so use **Ant’s**.',
      },
      {
        title: 'Tick **Show it to sellers** and **Save**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/booking',
        action: 'click',
        screen: [
          { kind: 'checkbox', label: 'Show it to sellers', checked: true },
          { kind: 'button', label: 'Save', variant: 'primary', target: true },
          { kind: 'heading', text: 'Automatic logging' },
        ],
        result:
          'Sellers see **Book a call** after they enquire, in the “We have your details” email and on their track page.',
      },
      {
        title: 'Send it yourself: **Copy booking link**',
        surface: 'dashboard',
        nav: 'Enquiry log',
        path: '/quotes/quote-123',
        action: 'click',
        screen: [
          { kind: 'text', text: 'Book a call' },
          {
            kind: 'text',
            text: 'Paste into your reply or a text.',
          },
          {
            kind: 'button',
            label: 'Copy booking link',
            variant: 'outline',
            target: true,
          },
        ],
        result:
          'Paste it into your own reply or text. Nothing is sent for you.',
      },
      {
        title: 'The seller books, and it is **logged**',
        surface: 'website',
        path: 'wearekept.co.uk/track/…',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Your call is booked', target: true },
          { kind: 'heading', text: 'Tue 15 Dec, 10:00' },
          { kind: 'text', text: 'UK time' },
        ],
        result:
          'The booking shows on the **seller’s track page**, on the **quote** and in **Actions**. It is checked every 30 minutes.',
      },
    ],
  },
};

/**
 * Changes from 2026-12 that never had a What's New popup: whole entries.
 * Newest first.
 */
export const EXTRA: ChangelogEntry[] = [
  {
    id: '2026-12-27-sellers-website-rebuilt',
    date: '2026-12-27',
    emoji: '🏡',
    title: 'The sellers’ website, rebuilt',
    intro:
      'One form, one look and plainer words on every page a seller can open.',
    bullets: [
      {
        emoji: '✍️',
        text: '**The form keeps its place.** A refresh, Back or a lost signal loses nothing.',
      },
      {
        emoji: '1️⃣',
        text: '**One seller, one card.** Pressing Send twice never makes two.',
      },
      {
        emoji: '⏳',
        text: '**Honest about time.** No page promises a completion date we do not control. After they enquire, the offer follows “quickly”, not in a set number of days.',
      },
    ],
    area: 'Website',
    prs: [245],
    who: 'Sellers. There is nothing for you to do.',
    value:
      'Fewer people give up part way, and nobody is told something we **cannot promise**.',
    steps: [
      {
        title: 'A seller fills in the form',
        surface: 'website',
        path: '/sell',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Where can we reach you?' },
          {
            kind: 'card',
            title: 'Step 1 of 5',
            text: 'Your name, phone number and email. Saved as soon as they press Continue.',
            target: true,
          },
        ],
        result: 'You get their number, even if they stop there.',
      },
      {
        title: 'They get their own page',
        surface: 'website',
        path: '/track',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Still to come' },
          {
            kind: 'card',
            title: 'We come and see the property',
            text: 'Every step ahead of them, with no made-up dates.',
            target: true,
          },
        ],
        result: 'They can see what happens next without asking.',
      },
    ],
  },
  {
    id: '2026-12-25-no-reminder-on-christmas-day',
    date: '2026-12-25',
    emoji: '🎁',
    title: 'No reminder texts on Christmas Day',
    intro:
      'A seller who does not reply gets one reminder the next day. It now skips the big days, and says when you are back.',
    bullets: [
      {
        emoji: '🎄',
        text: '**No reminder** goes on Christmas Day, Boxing Day or New Year’s Day.',
      },
      {
        emoji: '📅',
        text: '**While you are away**, it ends with the day you are back.',
      },
    ],
    area: 'Pipeline',
    prs: [241],
    who: 'Sam and Ant. There is nothing to do.',
    value:
      'One reminder went out at 8am on Christmas Day. It also said we would call, when we are **away until 4 January**.',
    steps: [
      {
        title: 'Find **Reminder, the next day**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/messages',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Other texts we send' },
          {
            kind: 'card',
            title: 'Reminder, the next day',
            text: 'Example: Hi Jo, it’s Kept again. No rush at all. If you’d still like to talk about selling, just reply here and Ant will call you. We’re back on Monday 4 January. Reply STOP to stop texts.',
            target: true,
          },
        ],
        result:
          'You can still change the words. The app adds the last two lines.',
      },
      {
        title: 'The day comes from **First day back**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/messages',
        action: 'look',
        screen: [
          { kind: 'heading', text: '🎄 Holiday text' },
          { kind: 'checkbox', label: 'We are away', checked: true },
          {
            kind: 'input',
            label: 'First day back',
            value: '04/01/2027',
            target: true,
          },
        ],
        result: 'From that day the reminder goes back to normal by itself.',
      },
    ],
  },
  {
    id: '2026-12-25-mobile-without-the-first-0',
    date: '2026-12-25',
    emoji: '📱',
    title: 'A mobile typed without its first 0 now works',
    intro:
      'About 1 seller in 20 leaves the first 0 off their mobile. One of them got no text from us. We now put the 0 back.',
    bullets: [
      {
        emoji: '💬',
        text: '**They get their first text**, like everyone else.',
      },
      {
        emoji: '📞',
        text: '**Call** and **WhatsApp** on their card work.',
      },
    ],
    area: 'Pipeline',
    prs: [241],
    who: 'Ant. There is nothing to do.',
    value: 'No seller is **missed** because of one missing number.',
    steps: [
      {
        title: 'A seller types their mobile without the first 0',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'type',
        screen: [
          { kind: 'input', label: 'Your name', value: 'Jane Example' },
          {
            kind: 'input',
            label: 'Phone',
            value: '7700 900123',
            target: true,
          },
          { kind: 'button', label: 'Continue', variant: 'primary' },
        ],
        result: 'Their card is saved with **07700 900123**.',
      },
      {
        title: 'Tap **Call** on their card',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Jane Example' },
          { kind: 'button', label: 'Call', variant: 'primary', target: true },
          { kind: 'button', label: 'WhatsApp', variant: 'outline' },
        ],
        result: 'It rings the right number.',
      },
    ],
  },
  {
    id: '2026-12-24-leads-when-the-app-is-down',
    date: '2026-12-24',
    emoji: '🛟',
    title: 'If the app goes down, sellers still reach you',
    intro:
      'On 24 December the database ran out and the website form stopped working. If that happens again, the enquiry is emailed to you both.',
    bullets: [
      {
        emoji: '📝',
        text: '**Website forms**: if the app cannot save one, you both get an email with everything they typed. They see the normal thank-you.',
      },
      {
        emoji: '💬',
        text: '**Texts**: the same, word for word. If they said STOP, no reminder goes to them.',
      },
      {
        emoji: '🚨',
        text: '**An email when the app is down**, with the steps to fix it. The check runs every hour.',
      },
    ],
    area: 'Behind the scenes',
    prs: [239],
    who: 'Sam and Ant. You only see it when something breaks.',
    value:
      'A form that fails is a **lost lead**. One person pressed send four times that evening, and we kept nothing.',
    steps: [
      {
        title: 'Look for **Website enquiry, not saved** in your email',
        surface: 'gmail',
        path: 'Inbox',
        action: 'look',
        screen: [
          {
            kind: 'heading',
            text: 'Website enquiry, not saved: Jane in AB12',
            target: true,
          },
          { kind: 'text', text: 'Name: Jane Example' },
          { kind: 'text', text: 'Phone: 07700 900123' },
          { kind: 'text', text: 'Address: 12 Example Road, AB12 3CD' },
        ],
        result: 'Call them yourself. They expect to hear from you.',
      },
      {
        title: 'Once the app is back, fill in the **website form** for them',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'type',
        screen: [
          {
            kind: 'input',
            label: 'Your name',
            value: 'Jane Example',
            target: true,
          },
          { kind: 'input', label: 'Phone', placeholder: 'Phone' },
          { kind: 'button', label: 'Continue', variant: 'primary' },
        ],
        result:
          'They land in the **Pipeline**, and get the usual email and text.',
      },
      {
        title: 'Look for **The Kept app is down**',
        surface: 'gmail',
        path: 'Inbox',
        action: 'look',
        screen: [
          {
            kind: 'heading',
            text: 'The Kept app is down: it cannot reach its database',
            target: true,
          },
          { kind: 'text', text: 'To fix it:' },
          { kind: 'text', text: 'Until it is fixed:' },
        ],
        result:
          'It says what to press. It comes again every six hours until the app is back.',
      },
    ],
  },
  {
    id: '2026-12-20-text-consent-company',
    date: '2026-12-20',
    emoji: '📜',
    title: 'Small print: we text you, and the company is We Are Kept Ltd',
    intro:
      'Sellers are told, before they send, that we will call and text them. The site now names the new company.',
    bullets: [
      {
        emoji: '💬',
        text: '**One line under every seller form**: we call, text or email about this enquiry only, and STOP stops it.',
      },
      {
        emoji: '🔒',
        text: '**The privacy notice has a Calls, texts and emails part**, and names Twilio.',
      },
      {
        emoji: '🏢',
        text: '**We Are Kept Ltd, company 17577543**, on the legal pages and new offer letters. Where we mention the Property Redress Scheme or HMRC, the old company stays until those move.',
      },
    ],
    area: 'Website',
    prs: [232],
    who: 'Every seller who fills in a form. Sam and Ant, for the legal pages.',
    value:
      'Texts now send by themselves, so **sellers must be told first**. It keeps us on the right side of the UK rules.',
    steps: [
      {
        title: 'Look under the **Continue** button',
        surface: 'website',
        path: 'wearekept.co.uk/inherited',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Where can we reach you?' },
          {
            kind: 'input',
            label: 'Phone',
            placeholder: 'Phone, so we can call you',
          },
          { kind: 'button', label: 'Continue', variant: 'primary' },
          {
            kind: 'text',
            text: 'We’ll call, text or email you about this enquiry only. Reply STOP to any text and we stop.',
            target: true,
          },
        ],
        result: 'The seller sees it before their details are sent.',
      },
      {
        title: 'Read **Calls, texts and emails** in the privacy notice',
        surface: 'website',
        path: 'wearekept.co.uk/legal/privacy#texts',
        action: 'look',
        screen: [
          { kind: 'text', text: 'Calls, texts and emails' },
          {
            kind: 'heading',
            text: 'We call, text and email you about your enquiry, and nothing else.',
            target: true,
          },
        ],
        result: 'The footer and legal pages now say We Are Kept Ltd.',
      },
    ],
  },
  {
    id: '2026-12-20-text-flow-five',
    date: '2026-12-20',
    emoji: '💬',
    title: 'Seller texts: ask for the address, then one call-time question',
    intro:
      'The text assistant now asks for the address only, then hands over to Ant with one simple question.',
    bullets: [
      {
        emoji: '🏠',
        text: '**Only asks what is missing.** If the form gave the address, the first text skips it.',
      },
      {
        emoji: '📞',
        text: '**Ends with one call-time choice**, like "later today or tomorrow morning?". Then it stops.',
      },
      {
        emoji: '🕊️',
        text: '**Gentler for inherited homes**: "We\'re sorry for your loss, and there\'s no rush."',
      },
      {
        emoji: '🔔',
        text: '**One reminder the next day** if they never replied. Then no more.',
      },
      {
        emoji: '🙋',
        text: '**Honest if asked**: "is this a real person?" gets "I\'m Kept\'s text assistant, not a person."',
      },
    ],
    area: 'Pipeline',
    who: 'Every seller who gets a text. Sam and Ant see the chat on the card.',
    value:
      'Fewer questions means more answers. **A simple choice of call time** gets a reply far more often than a link, so Ant calls sooner.',
    prs: [229],
    steps: [
      {
        title: 'The seller gives the **address**',
        surface: 'phone',
        path: 'Messages',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: 'Kept: What is the full address of the home, with postcode?',
          },
          { kind: 'text', text: 'Jo: 12 Example Road, AB1 2CD', target: true },
        ],
        result:
          'Code checks the postcode is real. The assistant asks nothing more.',
      },
      {
        title: 'One **call-time** question, then it stops',
        surface: 'phone',
        path: 'Messages',
        action: 'look',
        screen: [
          {
            kind: 'text',
            text: 'Kept: Thanks Jo, that is all we need for now. Ant will call you. Is later today or tomorrow morning better?',
            target: true,
          },
          { kind: 'text', text: 'Jo: Tomorrow morning' },
        ],
        result: 'Their answer goes on the card. Ant takes it from there.',
      },
      {
        title: 'Change any of these words in **Settings → Messages**',
        surface: 'dashboard',
        nav: 'Settings',
        path: '/settings/messages',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Reminder, the next day', target: true },
          { kind: 'heading', text: 'Answer to "is this a real person?"' },
        ],
        result: 'Each message is checked against the rules before it saves.',
      },
    ],
  },
  {
    id: '2026-12-15-phone-first-forms',
    date: '2026-12-15',
    emoji: '☎️',
    title: 'Every seller form asks for a phone number first',
    intro:
      'The homepage form, /sell and every situation page now start with name, phone and email, like the ad page.',
    bullets: [
      {
        emoji: '💾',
        text: '**Saved straight away.** Stop part-way and we still have a number to ring, on a pipeline card.',
      },
      {
        emoji: '✅',
        text: '**Every question is required.** The optional asking price and notes boxes are gone.',
      },
      {
        emoji: '📅',
        text: 'The last screen leads with **your Google Calendar booking page**, when one is set in Settings → Booking.',
      },
    ],
    area: 'Website',
    who: 'Every seller who fills in a form. Sam and Ant see the result in the pipeline.',
    value:
      'An email-only enquiry is a dead lead. **A phone number on every enquiry**, even one that stops part-way, means you can call.',
    prs: [],
    steps: [
      {
        title: 'Contact details **first**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'One of five · where can we reach you?' },
          { kind: 'input', label: 'Your name', value: 'Jo Example' },
          {
            kind: 'input',
            label: 'Phone',
            value: '07700 900000',
            target: true,
          },
          { kind: 'button', label: 'Continue' },
        ],
        result: 'Saved now, with its pipeline card.',
      },
      {
        title: 'They **book a call**',
        surface: 'website',
        path: 'wearekept.co.uk/sell',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Thank you. Now pick a time to talk.' },
          { kind: 'button', label: 'Book a call with Ant', target: true },
        ],
        result: 'The same card fills in with the address and answers.',
      },
    ],
  },
  {
    id: '2026-12-13-inherited-ad-page',
    date: '2026-12-13',
    emoji: '📞',
    title: 'A page for the Meta ads that gets a phone number',
    intro:
      'Meta forms gave us an email and nothing else. The new **/inherited** page asks for a phone number first, then the rest.',
    bullets: [
      {
        emoji: '☎️',
        text: '**Name, phone and email come first**, and are saved straight away. Stop part-way and we still have a number to ring.',
      },
      {
        emoji: '✅',
        text: '**Every question is required:** the home, its condition, the timeline, how they are connected to it, probate stage, and if it is on the market.',
      },
      {
        emoji: '📅',
        text: 'The last screen leads with **your Google Calendar booking page** (Settings → Booking).',
      },
      {
        emoji: '🗂️',
        text: 'It is **one pipeline card**, made at the phone number and filled in when they finish.',
      },
    ],
    area: 'Website',
    who: 'Sam, when setting up the Meta ads. Point the inherited-homes ad at /inherited.',
    value:
      'An email-only lead is a dead lead. **A phone number and six answers** mean you can qualify and call the same day.',
    prs: [],
    steps: [
      {
        title: 'Contact details **first**',
        surface: 'website',
        path: 'wearekept.co.uk/inherited',
        action: 'type',
        screen: [
          { kind: 'heading', text: 'Where can we reach you?' },
          { kind: 'input', label: 'Your name', value: 'Jo Example' },
          {
            kind: 'input',
            label: 'Phone, so we can call you',
            value: '07700 900000',
            target: true,
          },
          { kind: 'button', label: 'Continue' },
        ],
        result:
          'Saved now, with its pipeline card, before any property question.',
      },
      {
        title: 'Then the **qualifying questions**',
        surface: 'website',
        path: 'wearekept.co.uk/inherited',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Last few questions' },
          { kind: 'text', text: 'Where are you with probate?' },
          {
            kind: 'badge',
            label: 'Grant received',
            tone: 'green',
            target: true,
          },
          { kind: 'button', label: 'Send' },
        ],
        result: 'The answers go in the card’s notes.',
      },
      {
        title: 'They **book a call**',
        surface: 'website',
        path: 'wearekept.co.uk/inherited',
        action: 'click',
        screen: [
          { kind: 'heading', text: 'Thank you. Now pick a time to talk.' },
          { kind: 'button', label: 'Book a call with Ant', target: true },
        ],
        result:
          'It opens your Google Calendar booking page. The booking is logged on their timeline.',
      },
    ],
  },
  {
    id: '2026-12-13-under-the-hood',
    date: '2026-12-13',
    emoji: '🔧',
    title: 'Under the hood: December fixes',
    intro:
      'Small faults found in a sweep of the app, now fixed. Most you will never see. A few you will.',
    bullets: [
      {
        emoji: '🚪',
        text: '**The sign-in page looks like Kept now.** Same email, same password. To change either one, or to sign out, open **Settings, Your account**.',
      },
      {
        emoji: '🌙',
        text: '**Light or dark** can be picked in **Settings** too. And if you like your text large, words no longer break in the middle.',
      },
      {
        emoji: '🧭',
        text: 'The **Guide** page opens again. It crashed every time.',
      },
      {
        emoji: '🏷️',
        text: '**No more “We offered” before an offer.** The figure the valuation makes now reads “Internal estimate (not sent)” until the card reaches Offer sent. “Mark accepted” on a quote no longer emails that estimate to the seller.',
      },
      {
        emoji: '📨',
        text: '**Agents no longer get an automatic figure.** The agent referral form now sends a plain thank-you with no price. The only email with a figure is the signed offer a person approves.',
      },
      {
        emoji: '🙈',
        text: '**The agent form shows no figure either.** After sending a referral, an agent sees a thank-you and a link for the seller to follow each step. The share message has no price in it.',
      },
      {
        emoji: '🔒',
        text: '**The agent portal and the offer certificate wait for a real offer.** Both show a figure only once a person has approved and sent the signed offer. Before that the portal shows a dash and the certificate says “No offer yet”.',
      },
      {
        emoji: '⏱️',
        text: '**Fewer “no valuation” results.** The sold-prices lookup now gets 30 seconds, not 10. It ran out of time on 10 of 10 scout leads in one week.',
      },
      {
        emoji: '📈',
        text: 'The **Market signals** box on a lead can show again. PropertyData refused the old search radius, so it was always empty.',
      },
      {
        emoji: '🎯',
        text: 'The monthly **Valuation accuracy** check no longer counts a Land Registry outage as “no sales”. Those homes are checked again next month.',
      },
      {
        emoji: '🐕',
        text: 'The **watchdog** now watches the Meta leads safety net, the pipeline safety net and the unsold-lot check. If one stops, you get a card.',
      },
      {
        emoji: '🔐',
        text: 'The **sign-in page** says Kept, not the template’s name. Sign-up says to use the email you were invited with.',
      },
      {
        emoji: '🧩',
        text: 'The **ChatGPT and Claude plugin** builds again without a database. Only a **founder** can clear the Scout inbox.',
      },
      {
        emoji: '📚',
        text: 'A **research report** on how to improve Kept’s product and business is in the repo, under `reports/`.',
      },
      {
        emoji: '🚪',
        text: '**Founder pages are checked on every visit**, not only when you first open the dashboard. Signed out, or signed in as someone else, and you are sent away before anything loads.',
      },
      {
        emoji: '🤖',
        text: 'The **AI library** is three versions newer. Every AI feature sends OpenRouter the same request as before, and a new test checks that on every change.',
      },
      {
        emoji: '✍️',
        text: 'AI marketing drafts now promise a **reply within 24 hours**, like the website. They still said “same-day response”.',
      },
    ],
    area: 'Behind the scenes',
    who: 'Nobody needs to do anything. Sam and Ant will notice a few pages behave better.',
    value:
      'Fewer silent failures. A valuation that timed out, a check that read nothing and showed green, a page that crashed: each is the kind of fault that **costs a lead or misleads you** without anyone seeing it.',
    prs: [199, 203, 204, 207, 210, 211],
    steps: [
      {
        title: 'Open the **Guide** page',
        surface: 'dashboard',
        nav: 'Guide',
        path: '/guide',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Guide' },
          {
            kind: 'text',
            text: 'Pick a tour to see what a section is for.',
          },
          { kind: 'card', title: 'Tours', target: true },
        ],
        result: 'It loads and shows the tours. Before, it failed to open.',
      },
      {
        title: 'Look for **Market signals** on a lead',
        surface: 'dashboard',
        nav: 'Scout',
        path: '/leads/lead-123',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Market signals' },
          {
            kind: 'badge',
            label: 'On a distress list',
            tone: 'amber',
            target: true,
          },
          { kind: 'text', text: '84 days on market · 2 price cuts' },
        ],
        result:
          'It shows on leads valued from now on. Display only: it never feeds a figure.',
      },
      {
        title: 'A stopped job raises a **card**',
        surface: 'dashboard',
        nav: 'Home',
        path: '/',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'When you have time' },
          {
            kind: 'card',
            title: 'Cron "auction-unsold" has gone silent',
            target: true,
          },
        ],
        result:
          'You only see this if a job stops. A new job gets one full window before it counts as late.',
      },
      {
        title: 'Sign in on a **Kept** page',
        surface: 'dashboard',
        path: '/sign-in',
        action: 'look',
        screen: [
          { kind: 'heading', text: 'Kept', target: true },
          { kind: 'input', label: 'Email', placeholder: 'you@example.com' },
          { kind: 'button', label: 'Continue', variant: 'primary' },
        ],
        result:
          'No “Acme Inc”, no made-up testimonial. It is the first page an invited ads person sees.',
      },
    ],
  },
];
