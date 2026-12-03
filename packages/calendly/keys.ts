import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

export const keys = () =>
  createEnv({
    server: {
      CALENDLY_API_TOKEN: z.string().min(1).optional(),
      // No default on purpose. It used to default to one founder's personal
      // Calendly, so every booking landed in that calendar whoever the call
      // was for. The booking page now lives in Settings → Booking; this env
      // var is only a fallback when it is set explicitly.
      CALENDLY_EVENT_URL: z.string().url().optional(),
      CALENDLY_WEBHOOK_SIGNING_KEY: z.string().min(1).optional(),
    },
    runtimeEnv: {
      CALENDLY_API_TOKEN: process.env.CALENDLY_API_TOKEN,
      CALENDLY_EVENT_URL: process.env.CALENDLY_EVENT_URL,
      CALENDLY_WEBHOOK_SIGNING_KEY: process.env.CALENDLY_WEBHOOK_SIGNING_KEY,
    },
  });
