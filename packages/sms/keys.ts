import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

/**
 * Twilio, for seller texts (docs/SMS.md). All optional: with none set,
 * nothing is sent and every feature says "not set up yet".
 */
export const keys = () =>
  createEnv({
    server: {
      TWILIO_ACCOUNT_SID: z.string().min(1).optional(),
      TWILIO_AUTH_TOKEN: z.string().min(1).optional(),
      /** The Kept UK mobile number, +447..., that sellers text back. */
      TWILIO_FROM_NUMBER: z.string().min(1).optional(),
      /** Public base of bellwood-api, when request URLs differ (proxies). */
      SMS_PUBLIC_BASE_URL: z.string().url().optional(),
    },
    runtimeEnv: {
      TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
      TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
      TWILIO_FROM_NUMBER: process.env.TWILIO_FROM_NUMBER,
      SMS_PUBLIC_BASE_URL: process.env.SMS_PUBLIC_BASE_URL,
    },
  });
