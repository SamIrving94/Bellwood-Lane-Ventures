import { env } from '@/env';
import { hasLlmProvider } from '@repo/ai/claude';
import { database } from '@repo/database';
import { runEvalSet } from '@repo/sms/evals';
import { NextResponse } from 'next/server';

/**
 * /cron/sms-assistant-eval — Mondays 07:10.
 *
 * Founder ask (20 Dec 2026): "clear evals based on the rules we have set,
 * so nothing ever drifts". The rules themselves are checked by code on
 * every build (packages/sms/__tests__/rules-contract.test.ts). This checks
 * the MODEL: it runs the text assistant on the made-up test set
 * (packages/sms/evals) and, if any answer breaks a rule or misreads the
 * situation, puts one card on the founders' desk. Sends no text. Pennies.
 */

export const maxDuration = 120;

async function handle(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasLlmProvider()) {
    return NextResponse.json({ skipped: true, reason: 'no model provider' });
  }
  const results = await runEvalSet();
  const failed = results.filter((r) => !r.ok);
  if (failed.length > 0) {
    const day = new Date().toISOString().slice(0, 10);
    await database.founderAction
      .create({
        data: {
          type: 'general',
          priority: 'high',
          agent: 'system',
          title: `Text assistant failed ${failed.length} of ${results.length} checks`,
          description: [
            'The weekly check of the text assistant found answers that break our rules or misread the seller. Every reply is still checked before it is sent, so a bad one is held, not sent. Consider switching the assistant off in Settings → Messages until it is fixed.',
            '',
            ...failed.map((f) => `- ${f.name}: ${f.problems.join('; ')}`),
          ].join('\n'),
          dedupKey: `sms-assistant-eval:${day}`,
        },
      })
      .catch((err) => console.warn('[sms-assistant-eval] card not saved', err));
  }
  return NextResponse.json({
    passed: results.length - failed.length,
    total: results.length,
  });
}

export const GET = handle;
export const POST = handle;
