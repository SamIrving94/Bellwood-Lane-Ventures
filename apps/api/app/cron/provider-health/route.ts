import { env } from '@/env';
import { NextResponse } from 'next/server';
import { recordCronHeartbeat } from '../_lib/heartbeat';
import { runProviderHealth } from '../_lib/provider-health';

// Daily check (06:45, before the morning appraisal crons) that every outside
// service still works: EPC and PropertyData keys, and the credit or allowance
// at OpenRouter, Twilio and Resend. Trouble raises one deduplicated founder
// card; for the last three it is emailed too. Why it exists and the rules
// live in ../_lib/provider-health.ts.
export const maxDuration = 120;

export const POST = async (request: Request) => {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { checks, raised } = await runProviderHealth();
  const failing = checks.filter((c) => c.status !== 'ok');

  await recordCronHeartbeat('provider-health', {
    note:
      failing.length === 0
        ? 'all ok'
        : `failing or low: ${failing.map((c) => c.provider).join(', ')}`,
  });

  return NextResponse.json({ success: true, checks, raised });
};

// Vercel cron sends GET by default.
export const GET = POST;
