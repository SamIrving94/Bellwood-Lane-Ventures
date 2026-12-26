import {
  BotIcon,
  CalendarClockIcon,
  GaugeIcon,
  type LucideIcon,
  MailIcon,
  MapPinIcon,
  MessageSquareTextIcon,
  PhoneCallIcon,
  PoundSterlingIcon,
  SlidersHorizontalIcon,
  SmartphoneIcon,
  UserPlusIcon,
} from 'lucide-react';
import type { StandingKey } from './standing';

/**
 * Every settings page, once. The list on Settings and the Find box both read
 * this, so typing "alerts" or "booking" goes straight there.
 */

export type SettingsPage = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** What it is for, in plain words. Shown and searched in the Find box. */
  hint: string;
  /** The list says how this one stands instead. */
  standing?: StandingKey;
};

export type SettingsGroup = { title: string; pages: SettingsPage[] };

export const SETTINGS: SettingsGroup[] = [
  {
    title: 'You',
    pages: [
      {
        title: 'Phone app and alerts',
        url: '/settings/phone',
        icon: SmartphoneIcon,
        hint: 'Put Kept on your phone, and choose what buzzes',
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
        standing: 'messages',
      },
      {
        title: 'Text number',
        url: '/settings/text-number',
        icon: PhoneCallIcon,
        hint: 'Who takes the calls, and is it working',
        standing: 'number',
      },
      {
        title: 'Booking a call',
        url: '/settings/booking',
        icon: CalendarClockIcon,
        hint: 'The link where sellers pick a time',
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
        standing: 'areas',
      },
      {
        title: 'How a home is scored',
        url: '/leads/scorer-config',
        icon: GaugeIcon,
        hint: 'What makes a home Strong, Viable or Thin',
      },
      {
        title: 'How a home is valued',
        url: '/settings/valuation',
        icon: SlidersHorizontalIcon,
        hint: 'What work costs, and the profit we want',
      },
      {
        title: 'How an offer is worked out',
        url: '/deals/offer-config',
        icon: PoundSterlingIcon,
        hint: 'How far under its value we buy',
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
      },
    ],
  },
];
