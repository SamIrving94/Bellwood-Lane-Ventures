import { loadMarketingViewers } from '@/lib/dashboard-role';
import { getBookingHours } from '@repo/calendly/calls';
import { getBookingSettings } from '@repo/calendly/settings';
import { database } from '@repo/database';
import { getGoogleStatus } from '@repo/google';
import { listDevices } from '@repo/push';
import { scanDistrictsFromAreas } from '@repo/scouting/src/track';
import {
  CALL_SETTINGS_KEY,
  getSmsSettings,
  parseCallSettings,
  smsConfigured,
} from '@repo/sms';
import { dayLabel, isHolidayOn } from '@repo/sms/rules';

/**
 * How each setting stands, in a few words, for the list on Settings. Nobody
 * should have to open a page to find out that it is fine.
 */

export type Standing = {
  words: string;
  /** Something in there needs a person. */
  look?: boolean;
};

const settingValue = async (key: string) =>
  (await database.setting.findUnique({ where: { key } }))?.value;

const count = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

export const STANDINGS = {
  phone: async (userId): Promise<Standing> => {
    const devices = await listDevices(userId);
    return devices?.length
      ? { words: `Alerts are on for ${count(devices.length, 'device')}` }
      : { words: 'Alerts are off. Turn them on', look: true };
  },
  booking: async () => {
    const hours = await getBookingHours(database);
    if (hours.on) {
      return { words: `Sellers can pick a time with ${hours.hostName}` };
    }
    const booking = await getBookingSettings();
    if (!booking) {
      return { words: 'Off. Sellers cannot pick a time' };
    }
    return {
      words: booking.showToSellers
        ? 'Sellers can book a call themselves'
        : 'Only you can see the link',
    };
  },
  number: async () => {
    if (!smsConfigured()) {
      return { words: 'Not set up yet', look: true };
    }
    const calls = parseCallSettings(await settingValue(CALL_SETTINGS_KEY));
    return calls.forwardTo
      ? { words: `Calls go to ${calls.forwardName ?? calls.forwardTo}` }
      : { words: 'Nobody takes the calls yet', look: true };
  },
  messages: async () => {
    const sms = await getSmsSettings(database);
    if (isHolidayOn(sms)) {
      return {
        words: `The holiday text is on until ${dayLabel(sms.holidayBackOn)}`,
      };
    }
    return {
      words: sms.autoFirstText
        ? 'A new seller gets our first text by itself'
        : 'Nothing goes to a seller by itself',
    };
  },
  google: async () => {
    const google = await getGoogleStatus();
    if (google.connected) {
      return { words: `Connected as ${google.email}` };
    }
    return google.broken
      ? { words: 'It has stopped working. Connect it again', look: true }
      : { words: 'Not connected yet', look: true };
  },
  marketing: async () => {
    const people = await loadMarketingViewers();
    return {
      words: people.length
        ? `${count(people.length, 'person', 'people')} can open the marketing report`
        : 'Nobody outside Kept has access',
    };
  },
  areas: async () => {
    const areas = scanDistrictsFromAreas(await settingValue('scouting.areas'));
    return areas.size
      ? { words: `Looking in ${count(areas.size, 'area')}` }
      : { words: 'No areas yet. Add where you buy', look: true };
  },
} satisfies Record<string, (userId: string) => Promise<Standing>>;

export type StandingKey = keyof typeof STANDINGS;
