/**
 * The tours on the Guide page. Data only: components/tour draws them over the
 * real page.
 *
 * `at` is a `data-tour` name: the first one in sight, so every row of a list
 * can carry it. When there is none that step is left out, because the list is
 * empty. A phone and a computer can draw one thing two ways. Give each its
 * step with the same title, and the first in sight is the one that shows.
 *
 * Say what a thing is FOR and what happens next, in two short sentences.
 * __tests__/tours.test.ts fails when a name here is no longer on any page.
 */

import { sellerAt } from '@/lib/seller-people';

export type TourStep = { at: string; title: string; words: string };

export type TourId =
  | 'menu'
  | 'home'
  | 'seller'
  | 'pipeline'
  | 'scout'
  | 'appraisals'
  | 'marketing';

export type Tour = {
  title: string;
  /** What you will know at the end. */
  line: string;
  /** The page it is about. Null when it is the same on every page. */
  url: string | null;
  steps: TourStep[];
};

export const TOURS: Record<TourId, Tour> = {
  menu: {
    title: 'Find your way about',
    line: 'Where everything is. Start here if you are new.',
    url: null,
    steps: [
      {
        at: 'menu-home',
        title: 'Home',
        words:
          'Start here every day. It is the list of sellers who need you, and the number says how many.',
      },
      {
        at: 'menu-pipeline',
        title: 'Pipeline',
        words: 'Every seller, in six steps, from new enquiry to exchange.',
      },
      {
        at: 'menu-inbox',
        title: 'Inbox',
        words: 'Every text and email, one conversation for each person.',
      },
      {
        at: 'menu-scout',
        title: 'Scout',
        words:
          'Homes the app has found that may need a fast sale. You say which are worth a look.',
      },
      {
        at: 'menu-more',
        title: 'Everything else',
        words:
          'The pages you need now and then. Pick a heading and it opens underneath.',
      },
      {
        at: 'find',
        title: 'Find anything',
        words:
          'A seller, a page or a setting, by name. Ctrl and K on the keyboard opens it too.',
      },
      {
        at: 'show-round',
        title: 'Lost on a page?',
        words: 'This explains whichever page you are on.',
      },
      {
        at: 'find-icon',
        title: 'Find anything',
        words: 'A seller, a page or a setting, by name.',
      },
      {
        at: 'menu',
        title: 'Menu',
        words:
          'Everything else is in here. Show me round is at the bottom: it explains whichever page you are on.',
      },
    ],
  },
  home: {
    title: 'Home',
    line: 'Your list of sellers, and how each one comes off it.',
    url: '/',
    steps: [
      {
        at: 'home-count',
        title: 'One number',
        words:
          'How many sellers need you now. The number in the menu is always the same one.',
      },
      {
        at: 'home-ask',
        title: 'Ask Kept',
        words:
          'Ask in your own words, like “Who should I call today?”. It can open a page, or get a change ready for you to tap.',
      },
      {
        at: 'home-first',
        title: 'The first seller is open',
        words: 'You can read the last thing they said. The rest wait below.',
      },
      {
        at: 'home-do',
        title: 'Deal with them here',
        words:
          'Call or write to them, then say how it went. That books what is next, and they leave your list.',
      },
      {
        at: 'home-later',
        title: 'When you have time',
        words:
          'Jobs where no seller is waiting. They are never in the number at the top.',
      },
    ],
  },
  seller: {
    title: 'One seller',
    line: 'What was said, what we know, and what happens next.',
    // The Guide picks one of them.
    url: '/inbox/seller',
    steps: [
      {
        at: 'tabs',
        title: 'Two halves',
        words:
          'Messages is everything that was said. Details is what we know: the home, the offer, the legal steps and the money.',
      },
      {
        at: 'call',
        title: 'Call',
        words:
          'This rings them from your phone. When you come back, it asks how it went.',
      },
      {
        at: 'next',
        title: 'What happens next',
        words:
          'When it is dealt with, tap Done and say how it went. The next step books itself.',
      },
      {
        at: 'write',
        title: 'Write to them',
        words:
          'Pick Text, Email or WhatsApp. A Note is just for us, and they never see it.',
      },
    ],
  },
  pipeline: {
    title: 'Pipeline',
    line: 'Every seller, by how far along they are.',
    url: '/pipeline',
    steps: [
      {
        at: 'pipeline-tiles',
        title: 'Six steps',
        words:
          'The number is how many sellers are at that step. Tap one to see who they are.',
      },
      {
        at: 'pipeline-column',
        title: 'Six steps',
        words:
          'Each column is one step. When something changes, drag the seller across.',
      },
      {
        at: 'pipeline-card',
        title: 'One seller',
        words:
          'Tap to open them. The three dots move them on, put them off, or close them.',
      },
      {
        at: 'add-seller',
        title: 'Add a seller',
        words: 'For somebody who rang, or who was passed on to you.',
      },
      {
        at: 'tabs',
        title: 'Not now, and Closed',
        words:
          'Not now is for people who are not ready. They come back to your list on the day you pick.',
      },
    ],
  },
  scout: {
    title: 'Scout',
    line: 'Homes the app found, and what to do with each one.',
    url: '/leads',
    steps: [
      {
        at: 'tabs',
        title: 'New comes first',
        words:
          'Nobody has looked at these yet. The other tabs hold the ones you have decided on.',
      },
      {
        at: 'scout-card',
        title: 'Why it is here',
        words:
          'The number is how strong it looks. The words say why, and what to check.',
      },
      {
        at: 'scout-answers',
        title: 'Three answers',
        words:
          'Shortlist if we want it. Watch if not yet. Pass if it is not for us. You can undo any of them.',
      },
      {
        at: 'sort',
        title: 'Sort and filter',
        words: 'Best first, only the strong ones, or only one place we look.',
      },
    ],
  },
  appraisals: {
    title: 'Appraisals',
    line: 'A long look at one home, and the most to pay for it.',
    url: '/appraisals',
    steps: [
      {
        at: 'tabs',
        title: 'To read',
        words:
          'New ones land here in the morning. When you say you have read one, it moves to Read.',
      },
      {
        at: 'row',
        title: 'The answer comes first',
        words:
          'Go for it, worth it with care, or leave it. Then what the home is worth. Open it for the reasons.',
      },
    ],
  },
  marketing: {
    title: 'Marketing',
    line: 'Words the app writes for you, ready to post.',
    url: '/marketing',
    steps: [
      {
        at: 'tabs',
        title: 'Posts and guides',
        words:
          'To post is for social media and adverts. Guides are for our website.',
      },
      {
        at: 'row',
        title: 'Nothing posts itself',
        words:
          'Open one, copy the words, and post it yourself. Then tick it off.',
      },
    ],
  },
};

/** The tour for the page somebody is on. The menu's, when it has none. */
export function tourFor(path: string): TourId {
  if (sellerAt(path)) {
    return 'seller';
  }
  const ids = Object.keys(TOURS) as TourId[];
  return ids.find((id) => TOURS[id].url === path) ?? 'menu';
}
