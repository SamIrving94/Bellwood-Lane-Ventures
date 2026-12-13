import { generateText } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import { buildPromptShape } from '../prompt-shape';

// Longer than the 1024-char caching threshold in claude.ts.
const LONG_SYSTEM = 'You write guides for Kept. '.repeat(60);

/** A model that answers "ok". It records what the SDK handed it. */
const mockModel = () =>
  new MockLanguageModelV4({
    doGenerate: {
      content: [{ type: 'text', text: 'ok' }],
      finishReason: { unified: 'stop', raw: 'stop' },
      usage: {
        inputTokens: {
          total: 1,
          noCache: 1,
          cacheRead: undefined,
          cacheWrite: undefined,
        },
        outputTokens: { total: 1, text: 1, reasoning: undefined },
      },
      warnings: [],
    },
  });

describe('buildPromptShape', () => {
  it('uses the simple system + prompt form when nothing needs messages', () => {
    const shape = buildPromptShape({ system: 'short', user: 'hi' }, false);
    expect(shape).toEqual({ mode: 'simple', system: 'short', prompt: 'hi' });
  });

  it('cached shape passes the AI SDK validator and carries the breakpoint', async () => {
    const shape = buildPromptShape({ system: LONG_SYSTEM, user: 'hi' }, true);
    expect(shape.mode).toBe('messages');
    if (shape.mode !== 'messages') return;

    const model = mockModel();
    // generateText validates the prompt before the model is called. This
    // is where a wrong shape threw in production (Sep 2026).
    const result = await generateText({
      model,
      instructions: shape.instructions,
      messages: shape.messages,
    });
    expect(result.text).toBe('ok');

    const sent = model.doGenerateCalls[0].prompt;
    expect(sent[0].role).toBe('system');
    if (sent[0].role !== 'system') return;
    expect(sent[0].content).toBe(LONG_SYSTEM);
    expect(sent[0].providerOptions).toEqual({
      anthropic: { cacheControl: { type: 'ephemeral' } },
    });
    expect(sent[1].role).toBe('user');
  });

  it('a system message inside `messages` is refused, so it goes in instructions', async () => {
    // SDK 7 rejects a system turn in `messages` unless told to allow it.
    // The Sep 2026 incident was a malformed system message that the
    // validator rejected; keep the system prompt out of `messages`.
    const bad = [
      { role: 'system', content: LONG_SYSTEM },
      { role: 'user', content: 'hi' },
    ];
    await expect(
      generateText({ model: mockModel(), messages: bad as never })
    ).rejects.toThrow();
  });

  it('images become parts of the user turn, system stays a string', async () => {
    const shape = buildPromptShape(
      {
        system: 'short',
        user: 'what condition?',
        images: [{ data: 'AAAA', mediaType: 'image/jpeg' }],
      },
      false
    );
    expect(shape.mode).toBe('messages');
    if (shape.mode !== 'messages') return;
    expect(shape.instructions).toBe('short');
    const [user] = shape.messages;
    expect(user.role).toBe('user');
    expect(Array.isArray(user.content)).toBe(true);
    const result = await generateText({
      model: mockModel(),
      instructions: shape.instructions,
      messages: shape.messages,
    });
    expect(result.text).toBe('ok');
  });
});
