import {
  BotIcon,
  CalendarClockIcon,
  GaugeIcon,
  MailIcon,
  MapPinIcon,
  MessageSquareTextIcon,
  PhoneCallIcon,
  PoundSterlingIcon,
  SlidersHorizontalIcon,
  SmartphoneIcon,
  UserPlusIcon,
  UserRoundIcon,
} from 'lucide-react';
import type { NavItem } from '../components/shell/nav';
import type { StandingKey } from './standing';

/**
 * Every settings page, once. The list on Settings and the Find box both read
 * this, so typing "alerts" or "booking" goes straight there.
 */

export type SettingsPage = NavItem & {
  /** The list says how this one stands instead. */
  standing?: StandingKey;
};

export type SettingsGroup = {
  title: string;
  pages: SettingsPage[];
  /** Ends in light or dark, which is picked on the list itself. */
  look?: true;
};

export const SETTINGS: SettingsGroup[] = [
  {
    title: 'You',
    look: true,
    pages: [
      {
        title: 'Your account',
        url: '/settings/account',
        icon: UserRoundIcon,
        hint: 'Your name, email address and password',
        also: 'my sign in out log profile security',
      },
      {
        title: 'Phone app and alerts',
        url: '/settings/phone',
        icon: SmartphoneIcon,
        hint: 'Put Kept on your phone, and choose what buzzes',
        also: 'notifications push install',
        standing: 'phone',
      },
    ],
  },
  {
    title: 'Talking to sellers',
    pages: [
      {
        title: 'Messages',
        url: '/settings/messages',
        icon: MessageSquareTextIcon,
        hint: 'The words of every text, WhatsApp and holiday message',
        also: 'templates wording away',
        standing: 'messages',
      },
      {
        title: 'Text number',
        url: '/settings/text-number',
        icon: PhoneCallIcon,
        hint: 'Who takes the calls, and is it working',
        also: 'twilio sms',
        standing: 'number',
      },
      {
        title: 'Booking a call',
        url: '/settings/booking',
        icon: CalendarClockIcon,
        hint: 'The hours sellers can pick from',
        also: 'calendly hours diary',
        standing: 'booking',
      },
    ],
  },
  {
    title: 'Accounts',
    pages: [
      {
        title: 'Google',
        url: '/settings/google',
        icon: MailIcon,
        hint: 'Gmail, calendar, Drive and the email log',
        standing: 'google',
      },
      {
        title: 'Marketing access',
        url: '/settings/marketing-access',
        icon: UserPlusIcon,
        hint: 'Who outside Kept can open the marketing report',
        also: 'freelancer',
        standing: 'marketing',
      },
    ],
  },
  {
    title: 'Homes and offers',
    pages: [
      {
        title: 'Where the scout looks',
        url: '/settings/scouting',
        icon: MapPinIcon,
        hint: 'Your areas, and Run scout now',
        was: 'Scouting',
        also: 'districts postcodes',
        standing: 'areas',
      },
      {
        title: 'How a home is scored',
        url: '/leads/scorer-config',
        icon: GaugeIcon,
        hint: 'What makes a home Strong, Viable or Thin',
        was: 'Tune the lead scorer',
        also: 'scorer weights',
      },
      {
        title: 'How a home is valued',
        url: '/settings/valuation',
        icon: SlidersHorizontalIcon,
        hint: 'What work costs, and the profit we want',
        was: 'Valuation method',
        also: 'avm',
      },
      {
        title: 'How an offer is worked out',
        url: '/deals/offer-config',
        icon: PoundSterlingIcon,
        hint: 'How far under its value we buy',
        was: 'Tune offer policy',
        also: 'rules margin',
      },
    ],
  },
  {
    title: 'Behind the scenes',
    pages: [
      {
        title: 'AI',
        url: '/settings/ai',
        icon: BotIcon,
        hint: 'Which AI model does which job, and what it costs',
        was: 'AI models',
        also: 'llm usage openrouter',
      },
    ],
  },
];
