import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

/** One made-up answer, and what was asked to get it. */
let answer: unknown;
const asked: Record<string, unknown>[] = [];

beforeAll(() => {
  process.env.OPENROUTER_API_KEY = 'or-test-key';
  // biome-ignore lint/performance/noDelete: test isolation
  delete process.env.ANTHROPIC_API_KEY;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      asked.push(JSON.parse(String(init?.body)));
      return new Response(
        JSON.stringify({
          id: 'gen-1',
          object: 'chat.completion',
          created: 0,
          model: 'x',
          choices: [
            {
              index: 0,
              message: { role: 'assistant', content: JSON.stringify(answer) },
              finish_reason: 'stop',
            },
          ],
          usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    })
  );
});

afterEach(() => {
  asked.length = 0;
});

const quote = (excerpt: string) => ({ pageIndex: 0, excerpt });

describe('reading a grant of probate', () => {
  it('keeps what was quoted, and drops what was not', async () => {
    const { extractProbateFromPdf } = await import('../probate-extract');
    answer = {
      deceasedName: {
        value: 'Margaret Example',
        citation: quote('MARGARET EXAMPLE of 1 Made Up Road'),
      },
      dateOfGrant: { value: '2026-10-02', citation: quote('') },
      grantType: 'probate',
      executors: [
        { name: 'Peter Example', citation: quote('PETER EXAMPLE') },
        { name: 'Nobody Quoted' },
      ],
      propertyAddresses: [],
      confidence: 0.9,
    };
    const read = await extractProbateFromPdf({ pdfBytes: new Uint8Array(4) });
    expect(read.deceasedName?.value).toBe('Margaret Example');
    expect(read.dateOfGrant).toBeNull();
    expect(read.executors.map((e) => e.name)).toEqual(['Peter Example']);
    expect(read.errorReason).toBeUndefined();
    // The file's own name can hold the name of the person who died.
    expect(JSON.stringify(asked[0])).toContain('"filename":"grant.pdf"');
  });
});
