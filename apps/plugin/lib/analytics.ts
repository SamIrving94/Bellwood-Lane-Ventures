/**
 * PostHog MCP Analytics for the public server: one `$mcp_tool_call` event
 * per tool call (https://posthog.com/docs/mcp-analytics/installation).
 *
 * Same promise as lib/usage.ts and the privacy page: which tool ran, which
 * assistant called, the outcome and the time, never what the user typed.
 * So the SDK's capture-everything defaults are turned off:
 * - no injected `context`, `llm_model` or `conversation_id` arguments
 *   (directory reviewers flag them, and `context` is free text), so tool
 *   schemas and results stay exactly as registered;
 * - no tool arguments, results or error text, which can hold an address, a
 *   date of death or a price (stripped in beforeSend);
 * - no `$exception` events, whose message can quote an input.
 *
 * Off unless POSTHOG_PROJECT_TOKEN is set (the project token, phc_...), so
 * tests and local dev send nothing. POSTHOG_HOST defaults to EU ingestion.
 */

import type { McpServer } from '@modelcontextprotocol/server';
import { PostHog, instrument } from '@posthog/mcp';
import { after } from 'next/server';

const EU_HOST = 'https://eu.i.posthog.com';
const NEVER_SENT = [
  '$mcp_parameters',
  '$mcp_response',
  '$mcp_error_message',
] as const;

let client: PostHog | null | undefined;

function posthog(): PostHog | null {
  if (client === undefined) {
    const token = process.env.POSTHOG_PROJECT_TOKEN;
    client = token
      ? new PostHog(token, {
          host: process.env.POSTHOG_HOST || EU_HOST,
          // Serverless: send each event as soon as it is captured.
          flushAt: 1,
          flushInterval: 0,
        })
      : null;
  }
  return client;
}

/** Instrument one per-request server. Call before its tools are registered. */
export function withAnalytics(server: McpServer): void {
  const ph = posthog();
  if (!ph) {
    return;
  }
  const analytics = instrument(server, ph, {
    context: false,
    captureModel: false,
    enableConversationId: false,
    enableExceptionAutocapture: false,
    serverBuild: process.env.VERCEL_GIT_COMMIT_SHA || undefined,
    beforeSend: (event) => {
      for (const key of NEVER_SENT) {
        delete event.properties[key];
      }
      return event;
    },
  });
  // mcp-handler streams its response, so the tool-call event exists only
  // once the stream ends. after() runs then, and keeps the Vercel function
  // alive until the event is sent. Outside a request (tests) it throws.
  try {
    after(() => analytics.flush());
  } catch {
    analytics.flush();
  }
}
