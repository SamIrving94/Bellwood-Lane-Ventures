/**
 * WHAT @repo/ai/claude PUTS ON THE WIRE TO OPENROUTER
 * ----------------------------------------------------
 * Every model call in Kept goes through callClaude / callClaudeForObject to
 * OpenRouter. A library upgrade can change the request without a type error
 * (Sep 2026: one shape change broke every long marketer call for three
 * weeks). These tests run the real functions against a fake `fetch` and
 * check the parts of the request that matter:
 *   - max_tokens and temperature as asked;
 *   - the provider block (host pin, zero retention, no training) intact;
 *   - the prompt-cache mark on the system prompt when caching is on;
 *   - images as data URLs; the web plugin when asked;
 *   - structured output as ONE forced "json" tool, as under AI SDK 4.
 * Captured before and after the AI SDK 4 → 7 upgrade (13 Dec 2026): the
 * only difference was the system prompt written as a text part.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('server-only', () => ({}));

type Captured = { url: string; body: Record<string, unknown> };
const captured: Captured[] = [];
const metrics: unknown[] = [];

// A structured-output call asks for a forced "json" tool; answer it the
// way a real host does, with the object as the tool call's arguments.
const chatCompletion = (content: string, asTool: string | null) => ({
  id: 'gen-1',
  object: 'chat.completion',
  created: 1_700_000_000,
  model: 'test-model',
  provider: 'TestHost',
  choices: [
    {
      index: 0,
      message: asTool
        ? {
            role: 'assistant',
            content: null,
            tool_calls: [
              {
                id: 'call_1',
                type: 'function',
                function: { name: asTool, arguments: content },
              },
            ],
          }
        : { role: 'assistant', content },
      finish_reason: asTool ? 'tool_calls' : 'stop',
    },
  ],
  usage: { prompt_tokens: 120, completion_tokens: 30, total_tokens: 150 },
});

let nextContent = 'hello';

beforeAll(() => {
  process.env.OPENROUTER_API_KEY = 'or-test-key';
  // biome-ignore lint/performance/noDelete: test isolation
  delete process.env.ANTHROPIC_API_KEY;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      captured.push({ url: String(url), body });
      const tools = body.tools as { function: { name: string } }[] | undefined;
      const asTool = tools?.[0]?.function.name ?? null;
      return new Response(JSON.stringify(chatCompletion(nextContent, asTool)), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    })
  );
});

type Message = { role: string; content: unknown };
const systemText = (body: Record<string, unknown>) => {
  const [system] = body.messages as Message[];
  expect(system.role).toBe('system');
  const parts = system.content as { type: string; text: string }[];
  return parts[0];
};

const LONG_SYSTEM = 'You write guides for Kept. '.repeat(60);
const PREFS = { only: ['z-ai'], data_collection: 'deny', zdr: true };

describe('what @repo/ai/claude puts on the wire to OpenRouter', () => {
  it('records each call shape', async () => {
    const ai = await import('../claude');
    ai.setLlmLogger((m) => {
      metrics.push(m);
    });

    nextContent = 'plain answer';
    const plain = await ai.callClaude({
      system: 'short system',
      user: 'hello there',
      model: 'z-ai/glm-5.2',
      maxTokens: 500,
      temperature: 0.2,
      feature: 'wire_plain',
      bypassRouting: true,
      providerPrefs: PREFS,
    });
    expect(plain).toBe('plain answer');

    nextContent = 'cached answer';
    const cached = await ai.callClaude({
      system: LONG_SYSTEM,
      user: 'what condition?',
      images: [{ data: 'AAAA', mediaType: 'image/jpeg' }],
      model: 'claude-sonnet-4-5',
      maxTokens: 900,
      cacheSystemPrompt: true,
      feature: 'wire_cached_images',
      bypassRouting: true,
    });
    expect(cached).toBe('cached answer');

    nextContent = 'searched answer';
    const searched = await ai.callClaude({
      system: 'short system',
      user: 'find it',
      model: 'z-ai/glm-5.2',
      feature: 'wire_web',
      bypassRouting: true,
      webSearch: { maxResults: 3 },
    });
    expect(searched).toBe('searched answer');

    nextContent = JSON.stringify({ label: 'probate', score: 7 });
    const obj = await ai.callClaudeForObject({
      system: 'classify',
      user: 'a notice',
      schema: z.object({ label: z.string(), score: z.number() }),
      model: 'z-ai/glm-5.2',
      maxTokens: 300,
      feature: 'wire_object',
      bypassRouting: true,
      providerPrefs: PREFS,
    });
    expect(obj).toEqual({ label: 'probate', score: 7 });

    nextContent = JSON.stringify({ deceasedName: null });
    const read = await ai.callClaudeForJson({
      system: 'read it',
      user: 'what does it say?',
      files: [
        { data: 'JVBE', mediaType: 'application/pdf', filename: 'grant.pdf' },
      ],
      model: 'claude-sonnet-4-5',
      feature: 'wire_pdf',
      bypassRouting: true,
    });
    expect(read).toEqual({ deceasedName: null });

    expect(captured).toHaveLength(5);
    for (const call of captured) {
      expect(call.url).toBe('https://openrouter.ai/api/v1/chat/completions');
    }
    const [p, c, w, o, f] = captured.map((call) => call.body);

    // Plain call: settings and the provider block pass through untouched.
    expect(p.model).toBe('z-ai/glm-5.2');
    expect(p.max_tokens).toBe(500);
    expect(p.temperature).toBe(0.2);
    expect(p.provider).toEqual(PREFS);
    expect(systemText(p).text).toBe('short system');
    expect(p.tools).toBeUndefined();

    // Cached call: the Claude id is mapped and the cache mark is on.
    expect(c.model).toBe('anthropic/claude-sonnet-4.5');
    expect(c.max_tokens).toBe(900);
    expect(systemText(c)).toMatchObject({
      text: LONG_SYSTEM,
      cache_control: { type: 'ephemeral' },
    });
    const user = (c.messages as Message[])[1].content as {
      type: string;
      image_url?: { url: string };
    }[];
    expect(user[0]).toEqual({
      type: 'image_url',
      image_url: { url: 'data:image/jpeg;base64,AAAA' },
    });

    // Web search: OpenRouter's web plugin.
    expect(w.plugins).toEqual([{ id: 'web', max_results: 3 }]);

    // Structured output: one forced "json" tool carrying the schema.
    expect(o.tool_choice).toEqual({
      type: 'function',
      function: { name: 'json' },
    });
    const tools = o.tools as {
      function: { name: string; parameters: Record<string, unknown> };
    }[];
    expect(tools).toHaveLength(1);
    expect(tools[0].function.name).toBe('json');
    expect(tools[0].function.parameters).toMatchObject({
      type: 'object',
      required: ['label', 'score'],
    });
    expect(o.response_format).toBeUndefined();
    expect(o.provider).toEqual(PREFS);

    // A PDF goes as a file, the way OpenRouter reads them.
    expect((f.messages as Message[])[1].content).toEqual([
      {
        type: 'file',
        file: {
          filename: 'grant.pdf',
          file_data: 'data:application/pdf;base64,JVBE',
        },
      },
      { type: 'text', text: 'what does it say?' },
    ]);

    // Token counts reach the call log.
    expect(metrics).toHaveLength(5);
    for (const m of metrics) {
      expect(m).toMatchObject({
        inputTokens: 120,
        outputTokens: 30,
        success: true,
      });
    }
  });

  it('a model that misses the schema hands over to the next one', async () => {
    const ai = await import('../claude');
    captured.length = 0;
    nextContent = JSON.stringify({ label: 5 });
    const obj = await ai.callClaudeForObject({
      system: 'classify',
      user: 'a notice',
      schema: z.object({ label: z.string(), score: z.number() }),
      model: 'z-ai/glm-5.2',
      feature: 'wire_object_miss',
      bypassRouting: true,
    });
    expect(obj).toBeNull();
    // The primary and at least one fallback were tried.
    expect(captured.length).toBeGreaterThan(1);
    expect(new Set(captured.map((call) => call.body.model)).size).toBe(
      captured.length
    );
  });
});
