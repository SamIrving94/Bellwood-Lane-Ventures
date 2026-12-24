import { describe, expect, it } from 'vitest';
import { NO_ANSWER_MESSAGE, callTwiml, parseCallSettings } from '../calls';
import {
  findTwilioNumber,
  numbersThatTextedUs,
  pointTwilioNumber,
} from '../twilio';

const ant = parseCallSettings({
  forwardTo: '07700 900123',
  forwardName: 'Ant',
});

describe('parseCallSettings', () => {
  it('keeps only a UK mobile, in +447 form', () => {
    expect(ant.forwardTo).toBe('+447700900123');
    expect(ant.forwardName).toBe('Ant');
    expect(parseCallSettings({ forwardTo: '020 7946 0000' }).forwardTo).toBe(
      null
    );
  });
  it('defaults to nobody taking calls', () => {
    expect(parseCallSettings(null)).toEqual({
      forwardTo: null,
      forwardName: null,
      onlyInHours: false,
    });
  });
});

describe('callTwiml', () => {
  it('puts the call through, showing the seller’s number', () => {
    const x = callTwiml(ant, { from: '+447700900999', inHours: true });
    expect(x).toContain('<Number>+447700900123</Number>');
    expect(x).toContain('callerId="+447700900999"');
    // After no answer: the please-text message, not a voicemail greeting.
    expect(x.indexOf('</Dial>')).toBeLessThan(x.indexOf('<Say'));
  });
  it('says "please text" when nobody is set', () => {
    const x = callTwiml(parseCallSettings({}), { from: null, inHours: true });
    expect(x).not.toContain('<Dial');
    expect(x).toContain('Please send a text');
  });
  it('keeps out of hours when asked', () => {
    const night = { ...ant, onlyInHours: true };
    expect(callTwiml(night, { from: null, inHours: false })).not.toContain(
      '<Dial'
    );
    expect(callTwiml(night, { from: null, inHours: true })).toContain('<Dial');
  });
  it('escapes anything odd in the caller id', () => {
    const x = callTwiml(ant, { from: '+44"><Hangup/>', inHours: true });
    expect(x).not.toContain('<Hangup/>');
  });
  it('never promises faster than the site (24 hours)', () => {
    expect(NO_ANSWER_MESSAGE).toContain('24 hours');
  });
});

const config = { accountSid: 'AC1', authToken: 't', from: '+447862130547' };

describe('Twilio number helpers', () => {
  it('finds the number and reads its links', async () => {
    const fake = (async (url: string) => {
      expect(url).toContain('PhoneNumber=%2B447862130547');
      return new Response(
        JSON.stringify({
          incoming_phone_numbers: [
            {
              sid: 'PN1',
              phone_number: '+447862130547',
              sms_url: 'https://x/webhooks/sms/inbound',
              voice_url: 'https://demo.twilio.com/welcome/voice/',
            },
          ],
        })
      );
    }) as unknown as typeof fetch;
    const r = await findTwilioNumber(config, fake);
    expect(r).toEqual({
      ok: true,
      number: {
        sid: 'PN1',
        phoneNumber: '+447862130547',
        smsUrl: 'https://x/webhooks/sms/inbound',
        voiceUrl: 'https://demo.twilio.com/welcome/voice/',
      },
    });
  });
  it('points texts and calls at our webhooks', async () => {
    let sent = '';
    const fake = (async (_url: string, init: RequestInit) => {
      sent = String(init.body);
      return new Response(
        JSON.stringify({
          sid: 'PN1',
          phone_number: '+447862130547',
          sms_url: 'https://a/webhooks/sms/inbound',
          voice_url: 'https://a/webhooks/sms/voice',
        })
      );
    }) as unknown as typeof fetch;
    const r = await pointTwilioNumber(
      config,
      'PN1',
      {
        smsUrl: 'https://a/webhooks/sms/inbound',
        voiceUrl: 'https://a/webhooks/sms/voice',
      },
      fake
    );
    expect(r.ok).toBe(true);
    expect(sent).toContain('VoiceUrl=https%3A%2F%2Fa%2Fwebhooks%2Fsms%2Fvoice');
    expect(sent).toContain('SmsMethod=POST');
  });
  it('lists who has texted us, and says so when it cannot', async () => {
    const config = { accountSid: 'AC1', authToken: 't', from: '+447700900000' };
    let asked = '';
    const who = await numbersThatTextedUs(
      config,
      new Date('2026-12-24T18:44:00Z'),
      (async (url: string) => {
        asked = decodeURIComponent(url);
        return Response.json({ messages: [{ from: '+447700900123' }] });
      }) as typeof fetch
    );
    expect(who).toEqual(new Set(['+447700900123']));
    expect(asked).toContain('To=+447700900000&DateSent>=2026-12-24');

    const refused = (async () =>
      Response.json({ message: 'no' }, { status: 500 })) as typeof fetch;
    expect(await numbersThatTextedUs(config, new Date(), refused)).toBeNull();
  });

  it('reports a Twilio refusal plainly', async () => {
    const fake = (async () =>
      new Response(JSON.stringify({ message: 'Authenticate' }), {
        status: 401,
      })) as unknown as typeof fetch;
    expect(await findTwilioNumber(config, fake)).toEqual({
      ok: false,
      error: 'Twilio 401: Authenticate',
    });
  });
});
