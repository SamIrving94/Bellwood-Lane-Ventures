import { gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type Json, rpc } from './mcp-client';

/**
 * MCP Analytics (lib/analytics.ts) with a PostHog token set: each tool call
 * reaches PostHog as $mcp_tool_call, and nothing the user typed goes with
 * it. The network is stubbed: every PostHog batch is decoded and kept here.
 */

type Handler = (req: Request) => Promise<Response>;

const PRIVATE_KEYS = [
  '$mcp_parameters',
  '$mcp_response',
  '$mcp_error_message',
  '$mcp_intent',
  '$mcp_llm_model',
  '$mcp_conversation_id',
];

const events: Json[] = [];
let POST: Handler;

async function decode(body: unknown): Promise<Json> {
  if (typeof body === 'string') {
    return JSON.parse(body);
  }
  const bytes =
    body instanceof Blob
      ? new Uint8Array(await body.arrayBuffer())
      : new Uint8Array(body as ArrayBuffer);
  const gzipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
  return JSON.parse(
    gzipped
      ? gunzipSync(bytes).toString('utf8')
      : new TextDecoder().decode(bytes)
  );
}

beforeAll(async () => {
  vi.stubEnv('POSTHOG_PROJECT_TOKEN', 'phc_test_token');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL, init?: RequestInit) => {
      if (!String(url).startsWith('https://eu.i.posthog.com/')) {
        throw new Error(`unexpected fetch: ${url}`);
      }
      const payload = await decode(init?.body);
      events.push(...(payload.batch ?? []));
      // The capture endpoint's own success shape (posthog-node 6).
      return new Response('{"results":{}}', { status: 200 });
    })
  );
  ({ POST } = await import('@/app/mcp/route'));
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const toolCalls = () => events.filter((e) => e.event === '$mcp_tool_call');

describe('MCP Analytics', () => {
  it('sends each tool call to PostHog EU, named for the kept server', async () => {
    const { body } = await rpc(POST, 'tools/call', {
      name: 'get_enquiry_link',
      arguments: { situation: 'probate' },
    });
    expect(body.result.isError).toBeFalsy();
    await vi.waitFor(() => expect(toolCalls()).toHaveLength(1));
    const props = toolCalls()[0].properties;
    expect(props.$mcp_tool_name).toBe('get_enquiry_link');
    expect(props.$mcp_server_name).toBe('kept');
    expect(props.$mcp_is_error).toBe(false);
  });

  it('never sends what the user typed, the result, or error text', async () => {
    await rpc(POST, 'tools/call', {
      name: 'get_enquiry_link',
      arguments: { situation: 'not-a-situation' },
    });
    await vi.waitFor(() => expect(toolCalls()).toHaveLength(2));
    expect(toolCalls()[1].properties.$mcp_is_error).toBe(true);
    for (const event of events) {
      for (const key of PRIVATE_KEYS) {
        expect(event.properties).not.toHaveProperty(key);
      }
    }
    expect(events.some((e) => e.event === '$exception')).toBe(false);
  });

  it('leaves every tool schema as registered (no injected arguments)', async () => {
    const { body } = await rpc(POST, 'tools/list');
    for (const tool of body.result.tools) {
      const names = Object.keys(tool.inputSchema?.properties ?? {});
      expect(names).not.toContain('context');
      expect(names).not.toContain('llm_model');
      expect(names).not.toContain('conversation_id');
    }
  });
});
