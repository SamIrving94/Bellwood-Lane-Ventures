import {
  ArchiveIcon,
  CalendarDaysIcon,
  ChartNoAxesColumnIcon,
  ClockIcon,
  GaugeIcon,
  ListTodoIcon,
  MoonIcon,
  UsersIcon,
} from 'lucide-react';
import { SETTINGS } from '../../settings/pages';
import { MAIN_NAV, NAV_GROUPS, type NavItem } from '../shell/nav';

/** Pages, and halves of pages, that are opened from another one. */
const OFF_THE_MENU: NavItem[] = [
  {
    title: 'To do',
    url: '/actions',
    icon: ListTodoIcon,
    hint: 'What the app has put aside for you',
    was: 'Action Centre',
    also: 'todo actions jobs',
  },
  {
    title: 'Coming up',
    url: '/coming-up',
    icon: CalendarDaysIcon,
    hint: 'Every call and visit in the diary',
    also: 'calendar bookings viewings',
  },
  {
    title: 'Catch up',
    url: '/catch-up',
    icon: MoonIcon,
    hint: 'The quiet sellers, one at a time',
  },
  {
    title: 'Not now',
    url: '/pipeline?tab=notnow',
    icon: ClockIcon,
    hint: 'Sellers we ask again later',
    also: 'nurture parked',
  },
  {
    title: 'Closed',
    url: '/pipeline?tab=archive',
    icon: ArchiveIcon,
    hint: 'Sellers who said no, and sales that are done',
    was: 'Lost & done',
    also: 'archive completed',
  },
  {
    title: 'Numbers',
    url: '/pipeline?tab=numbers',
    icon: ChartNoAxesColumnIcon,
    hint: 'How fast we answer, and where sellers come from',
    also: 'stats',
  },
  {
    title: 'People',
    url: '/outreach?tab=people',
    icon: UsersIcon,
    hint: 'The agents and solicitors we write to',
    was: 'Contacts',
  },
  {
    title: 'How good are the scores?',
    url: '/leads/calibration',
    icon: GaugeIcon,
    hint: 'What you said about each home, and what to change',
    was: 'Calibration',
    also: 'scorer',
  },
];

const PAGES: NavItem[] = [
  ...MAIN_NAV,
  ...NAV_GROUPS.flatMap((g) => g.items),
  ...SETTINGS.flatMap((g) => g.pages),
  ...OFF_THE_MENU,
];

/** The way people type: "to-do", "whats new", "lost and done". */
const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/&/g, 'and')
    .replace(/-/g, ' ')
    .trim();

/**
 * The pages for what was typed, the best first. Every word has to start a
 * word in the page's name, its old name, what it is for, or what else people
 * call it. Somebody who typed an old name is told so, under the new one.
 */
export function matchPages(typed: string): NavItem[] {
  const q = plain(typed);
  if (!q) {
    return [];
  }
  const words = q.split(/\s+/);
  const has = (text = '') =>
    words.every((word) => ` ${plain(text)}`.includes(` ${word}`));
  const place = ({ title, was }: NavItem) => {
    if (plain(title) === q || plain(was ?? '') === q) {
      return 0;
    }
    if (has(title)) {
      return 1;
    }
    return has(was) ? 2 : 3;
  };
  return PAGES.filter((p) =>
    has([p.title, p.was, p.hint, p.also].filter(Boolean).join(' '))
  )
    .sort((a, b) => place(a) - place(b))
    .map((p) =>
      has(p.was) && !has(p.title)
        ? { ...p, hint: `It was called “${p.was}”.` }
        : p
    );
}
