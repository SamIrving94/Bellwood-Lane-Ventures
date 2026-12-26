/**
 * Prompt shaping for the shared LLM client.
 *
 * Pure: no SDK instances, no env, no 'server-only', so the shape can be
 * unit-tested against the AI SDK's own prompt validator
 * (__tests__/prompt-shape.test.ts). claude.ts imports it; nothing else should.
 *
 * Why this file exists. From 12 Sep to 3 Oct 2026 every marketer call with
 * a long system prompt failed before it reached a provider:
 *
 *   Invalid prompt: messages must be an array of CoreMessage or UIMessage
 *
 * The cached-system shape put a text-part ARRAY in the system message so
 * the Anthropic provider would emit a `cache_control` block. AI SDK 4.1's
 * CoreSystemMessage schema allows only a string there, and because the
 * error is raised by the SDK, not a provider, the fallback chain could not
 * rescue it: every attempt failed identically and the log said
 * `all_providers_failed`. Zero LinkedIn baskets, paid-ad sets, outreach or
 * blog drafts were produced in that window.
 *
 * The same schema does allow message-level `providerOptions`, and both the
 * Anthropic and OpenRouter providers read the cache breakpoint from there
 * (`message.providerMetadata.anthropic.cacheControl`). So the system
 * message stays a string and the breakpoint rides alongside it.
 */
import type { ModelMessage, SystemModelMessage } from 'ai';

export type PromptImage = { data: string; mediaType: string };

/** A document to read, such as a PDF. Base64 data. */
export type PromptFile = { data: string; mediaType: string; filename: string };

export type PromptInput = {
  system: string;
  user: string;
  images?: PromptImage[];
  files?: PromptFile[];
};

export type PromptShape =
  | { mode: 'simple'; system: string; prompt: string }
  | {
      mode: 'messages';
      /** The system prompt; a message object when it carries the cache mark. */
      instructions: string | SystemModelMessage;
      messages: ModelMessage[];
    };

/**
 * Ephemeral prompt-cache breakpoint. The OpenRouter provider also reads the
 * `anthropic` key, so one object serves both routes.
 */
export const CACHE_CONTROL_PROVIDER_OPTIONS = {
  anthropic: { cacheControl: { type: 'ephemeral' as const } },
};

/**
 * Build what generateText / generateObject receive.
 *
 *   - No cache, nothing to look at → the simple `system` + `prompt` form.
 *   - Cache on → `instructions` is a system message object (content a
 *     plain string) carrying `providerOptions` for the cache breakpoint.
 *   - Images or files → the user turn becomes those parts, then the text.
 */
export function buildPromptShape(
  input: PromptInput,
  enableCache: boolean
): PromptShape {
  const shown = [
    ...(input.images ?? []).map((img) => ({
      type: 'image' as const,
      image: img.data,
      mediaType: img.mediaType,
    })),
    ...(input.files ?? []).map((file) => ({ type: 'file' as const, ...file })),
  ];
  if (!enableCache && shown.length === 0) {
    return { mode: 'simple', system: input.system, prompt: input.user };
  }

  // AI SDK 7 refuses a system message inside `messages` (unless told to
  // allow it), so the system prompt goes in `instructions`. As a message
  // object it still carries the cache breakpoint, and the OpenRouter
  // provider still turns that into `cache_control` on the system turn.
  const instructions: string | SystemModelMessage = enableCache
    ? {
        role: 'system',
        content: input.system,
        providerOptions: CACHE_CONTROL_PROVIDER_OPTIONS,
      }
    : input.system;

  const userMsg: ModelMessage =
    shown.length > 0
      ? {
          role: 'user',
          content: [...shown, { type: 'text' as const, text: input.user }],
        }
      : { role: 'user', content: input.user };

  return { mode: 'messages', instructions, messages: [userMsg] };
}
