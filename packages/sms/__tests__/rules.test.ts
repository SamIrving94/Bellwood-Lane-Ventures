import { describe, expect, it } from 'vitest';
import { phoneKey, ukMobileE164 } from '../phone';
import {
  DEFAULT_SMS_SETTINGS,
  callChoice,
  checkAssistantReply,
  closingText,
  findPostcode,
  firstTextFor,
  inSendingHours,
  isAskingIfBot,
  isComplete,
  isStopRequest,
  mergeFacts,
  missingFacts,
  parseSmsSettings,
} from '../rules';
import { twilioSignature, verifyTwilioSignature } from '../twilio';

describe('UK mobiles', () => {
  it('turns every common way of typing one into +447...', () => {
    expect(ukMobileE164('07700 900123')).toBe('+447700900123');
    expect(ukMobileE164('+44 (0)7700 900123')).toBe('+447700900123');
    expect(ukMobileE164('0044 7700 900123')).toBe('+447700900123');
    // Typed without the first 0, as about 1 seller in 20 does.
    expect(ukMobileE164('7700 900123')).toBe('+447700900123');
  });
  it('refuses landlines and junk, never guesses', () => {
    expect(ukMobileE164('01622 123456')).toBeNull();
    expect(ukMobileE164('1622 123456')).toBeNull();
    expect(ukMobileE164('+7 700 900 1234')).toBeNull();
    expect(ukMobileE164('12345')).toBeNull();
    expect(ukMobileE164(null)).toBeNull();
  });
  it('matches a number however it was typed', () => {
    expect(phoneKey('07700 900123')).toBe(phoneKey('+447700900123'));
  });
});

describe('first text', () => {
  it('uses the first name and always says how to stop', () => {
    const t = firstTextFor("Hi {name}, it's Kept.", 'Jo Example');
    expect(t).toBe("Hi Jo, it's Kept. Reply STOP to stop texts.");
    expect(firstTextFor("Hi {name}, it's Kept.", null)).toMatch(
      /^Hi, it's Kept/
    );
  });
  it('does not add a second stop line', () => {
    expect(firstTextFor('Hi. Text STOP to opt out.', null)).toBe(
      'Hi. Text STOP to opt out.'
    );
  });
  it('defaults both switches on (founders, 20 Dec 2026)', () => {
    const s = parseSmsSettings(null);
    expect(s.autoFirstText).toBe(true);
    expect(s.assistantOn).toBe(true);
    expect(parseSmsSettings({ assistantOn: false }).assistantOn).toBe(false);
  });
});

describe('STOP', () => {
  it.each([
    'STOP',
    'stop',
    ' Unsubscribe',
    'please stop texting me',
    "don't text me",
  ])('hears %s', (body) => expect(isStopRequest(body)).toBe(true));
  it.each([
    'Yes, 10 Stopford Road',
    'Can you call after 5?',
    'not stopping now',
  ])('does not hear %s', (body) => expect(isStopRequest(body)).toBe(false));
});

describe('the rule check on every assistant text', () => {
  it('lets a plain question through', () => {
    expect(
      checkAssistantReply('Thanks Jo. And why are you thinking of selling?').ok
    ).toBe(true);
  });
  it.each([
    ['We could pay around £220,000.', 'mentions a figure'],
    ['Homes like yours go for 250k.', 'mentions a figure'],
    ['We can make you an offer this week.', 'talks about value or an offer'],
    ['What is it worth to you?', 'talks about value or an offer'],
    ['We reply within 24 hours, guaranteed.', 'makes a promise about timing'],
    ['Book here: https://example.com', 'contains a link'],
    ['You may owe inheritance tax.', 'strays into tax or legal advice'],
  ])('holds back "%s"', (text, reason) => {
    const r = checkAssistantReply(text);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe(reason);
    }
  });
  it('holds back a long text', () => {
    expect(checkAssistantReply('a'.repeat(400)).ok).toBe(false);
  });
});

describe('facts', () => {
  it('fills gaps only, and drops a postcode or email that is not real', () => {
    const held = { reason: 'Probate' };
    const f = mergeFacts(held, {
      address: '12 Example Road, Maidstone me14 1aa',
      postcode: 'not sure',
      reason: 'Something else',
      fullName: 'Jo Example',
      email: 'not-an-email',
      callTime: null,
    });
    expect(f.reason).toBe('Probate');
    expect(f.postcode).toBe('ME14 1AA');
    expect(f.email).toBeNull();
    expect(f.fullName).toBe('Jo Example');
  });
  it('needs all four: address with postcode, reason, full name, call time', () => {
    const f = {
      address: '12 Example Road',
      postcode: 'ME14 1AA',
      reason: 'Probate',
      fullName: 'Jo',
      callTime: 'Tuesday morning',
    };
    expect(missingFacts(f)).toEqual(['their full name']);
    expect(isComplete({ ...f, fullName: 'Jo Example' })).toBe(true);
  });
  it('reads postcodes as people type them', () => {
    expect(findPostcode('sw16 2ab')).toBe('SW16 2AB');
    expect(findPostcode('no postcode here')).toBeNull();
  });
});

describe('sending hours (first text only)', () => {
  it('sends from 8am to 9pm UK time', () => {
    expect(inSendingHours(new Date('2026-12-21T07:59:00Z'))).toBe(false);
    expect(inSendingHours(new Date('2026-12-21T08:00:00Z'))).toBe(true);
    expect(inSendingHours(new Date('2026-12-21T20:59:00Z'))).toBe(true);
    expect(inSendingHours(new Date('2026-12-21T21:00:00Z'))).toBe(false);
    // British Summer Time: 07:30 UTC is 08:30 in London.
    expect(inSendingHours(new Date('2026-07-01T07:30:00Z'))).toBe(true);
  });
});

describe('closing text', () => {
  const noon = new Date('2026-12-21T12:00:00Z');
  it('asks one call-time choice, with the booking link when there is one', () => {
    expect(
      closingText({
        firstName: 'Jo',
        bookingUrl: 'https://cal.example/x',
        hostName: 'Ant',
        callTime: null,
        now: noon,
      })
    ).toBe(
      "Thanks Jo, that's all we need for now. Ant will call you. Is later today or tomorrow morning better? Or pick a time here: https://cal.example/x"
    );
  });
  it('says someone from Kept when nobody is set to take calls', () => {
    expect(
      closingText({
        firstName: null,
        bookingUrl: null,
        hostName: null,
        callTime: 'Tue 10am',
        now: noon,
      })
    ).toBe(
      "Thanks, that's all we need for now. Someone from Kept will call you. Is later today or tomorrow morning better?"
    );
  });
  it('never offers a time that has passed', () => {
    expect(callChoice(new Date('2026-12-21T09:00:00Z'))).toBe(
      'this afternoon or this evening'
    );
    expect(callChoice(new Date('2026-12-21T18:30:00Z'))).toBe(
      'tomorrow morning or tomorrow afternoon'
    );
  });
});

describe('gentle line and honest answer', () => {
  it('puts the gentle line after the greeting', () => {
    expect(
      firstTextFor(DEFAULT_SMS_SETTINGS.firstText, 'Jo Example', {
        gentle: DEFAULT_SMS_SETTINGS.inheritedLine,
      })
    ).toMatch(
      /^Hi Jo, it's Kept\. We're sorry for your loss, and there's no rush\. Thanks for your enquiry/
    );
  });
  it('spots "is this a real person?"', () => {
    for (const t of [
      'Is this a real person?',
      'am I talking to a bot',
      'Are you a human?',
      'is this automated',
      'Are you AI?',
    ]) {
      expect(isAskingIfBot(t), t).toBe(true);
    }
    for (const t of ['12 Mill Lane, ME14 1AA', 'Yes please', 'my mum passed']) {
      expect(isAskingIfBot(t), t).toBe(false);
    }
  });
});

describe('Twilio signature', () => {
  const params = { From: '+447700900123', Body: 'Hello', MessageSid: 'SM1' };
  const url = 'https://api.example.com/webhooks/sms/inbound';
  it('accepts its own signature and refuses a changed one', () => {
    const sig = twilioSignature('secret', url, params);
    expect(verifyTwilioSignature('secret', url, params, sig)).toBe(true);
    expect(
      verifyTwilioSignature('secret', url, { ...params, Body: 'Hi' }, sig)
    ).toBe(false);
    expect(verifyTwilioSignature('other', url, params, sig)).toBe(false);
    expect(verifyTwilioSignature('secret', url, params, null)).toBe(false);
  });
  it('matches the worked example Twilio has long published', () => {
    // Twilio's security guide example (token 12345): URL, then each field
    // name and value, sorted by name, HMAC-SHA1, base64.
    const sig = twilioSignature(
      '12345',
      'https://mycompany.com/myapp.php?foo=1&bar=2',
      {
        CallSid: 'CA1234567890ABCDE',
        Caller: '+12349013030',
        Digits: '1234',
        From: '+12349013030',
        To: '+18005551212',
      }
    );
    expect(sig).toBe('0/KCTR6DLpKmkAf8muzZqo1nDgQ=');
  });
});
