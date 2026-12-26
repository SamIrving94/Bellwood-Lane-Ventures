import 'server-only';

import {
  CLAUDE_SONNET,
  callClaudeForJson,
  hasLlmProvider,
} from '@repo/ai/claude';

import {
  type Citation,
  type CitedExecutor,
  type CitedPropertyAddress,
  type CitedValue,
  type GrantType,
  type ProbateExtract,
  emptyProbateExtract,
} from './types';

/**
 * What to read. Either:
 *   - `pdfBytes`, from an upload or an email, or
 *   - a `pdfUrl`, which we fetch from the few places allowed below.
 */
export type ProbatePdfInput =
  | { pdfUrl: string; pdfBytes?: never }
  | { pdfBytes: ArrayBuffer | Uint8Array; pdfUrl?: never };

export interface ExtractOptions {
  /** Lets a caller give up on fetching a `pdfUrl`. */
  signal?: AbortSignal;
}

/**
 * Reads a grant of probate: who died, who can sell, the home, the solicitor.
 * The PDF goes to a Claude model through OpenRouter, like every other AI job
 * (Dec 2026; it used to call Anthropic directly, and had read nothing since
 * that account was closed).
 *
 * Every value must come with the words it was read from, and one that does
 * not is dropped. The quote is the model's own, so the page says to check it.
 *
 * Never throws. On any failure it returns an `emptyProbateExtract` with
 * `errorReason` set and `confidence` 0, which means "read it yourself".
 */
export async function extractProbateFromPdf(
  input: ProbatePdfInput,
  opts: ExtractOptions = {}
): Promise<ProbateExtract> {
  if (!hasLlmProvider()) {
    return emptyProbateExtract('no_api_key');
  }

  let pdf: Uint8Array;
  try {
    pdf = await resolvePdf(input, opts.signal);
  } catch (err) {
    return emptyProbateExtract(
      `pdf_fetch_failed:${(err as Error)?.message ?? String(err)}`.slice(0, 200)
    );
  }

  const answer = await callClaudeForJson({
    system: SYSTEM_PROMPT,
    user: 'Extract the probate-grant fields from this PDF. Return only the JSON object described in the system prompt.',
    // Its own name can hold the name of the person who died.
    files: [
      {
        data: Buffer.from(pdf).toString('base64'),
        mediaType: 'application/pdf',
        filename: 'grant.pdf',
      },
    ],
    model: CLAUDE_SONNET,
    maxTokens: 4096,
    temperature: 0,
    feature: 'probate_pdf_extract',
  });
  return answer ? coerceExtract(answer) : emptyProbateExtract('no_answer');
}

// ---------------------------------------------------------------------------
// PDF resolution
// ---------------------------------------------------------------------------

/** 25MB. Probate documents are a few hundred KB; this is a generous ceiling. */
const MAX_PDF_BYTES = 25 * 1024 * 1024;

/**
 * Reject URLs that should never be fetched server-side.
 *
 * `pdfUrl` arrives in an API payload, so without this the endpoint is an SSRF
 * primitive: an authenticated caller could point it at cloud metadata or an
 * internal address and read the outcome through the returned error. Blocking
 * literal private addresses does not stop a hostile DNS name resolving to one
 * — the redirect ban and the host allowlist below carry that weight.
 */
export function assertFetchableUrl(raw: string): void {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('pdfUrl is not a valid URL');
  }

  if (url.protocol !== 'https:') {
    throw new Error('pdfUrl must be https');
  }

  const host = url.hostname.toLowerCase();

  // Cloud metadata endpoints and loopback/link-local literals.
  const BLOCKED_HOSTS = new Set([
    'localhost',
    'metadata.google.internal',
    '169.254.169.254',
    '[::1]',
    '::1',
  ]);
  if (BLOCKED_HOSTS.has(host)) {
    throw new Error(`pdfUrl host is not permitted: ${host}`);
  }

  // RFC1918, loopback, link-local and CGNAT written as literals.
  const PRIVATE_IPV4 =
    /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;
  if (PRIVATE_IPV4.test(host)) {
    throw new Error(`pdfUrl host is not permitted: ${host}`);
  }
  if (host.startsWith('[fd') || host.startsWith('[fe80')) {
    throw new Error(`pdfUrl host is not permitted: ${host}`);
  }

  // Probate PDFs come from government publication sources. Keep this narrow;
  // widening it should be a deliberate decision. PROBATE_PDF_ALLOWED_HOSTS
  // (comma-separated suffixes) extends it without a code change.
  const extra = (process.env.PROBATE_PDF_ALLOWED_HOSTS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const allowedSuffixes = ['.gov.uk', '.thegazette.co.uk', ...extra];

  const allowed = allowedSuffixes.some((suffix) => {
    const bare = suffix.startsWith('.') ? suffix.slice(1) : suffix;
    return (
      host === bare ||
      host.endsWith(suffix.startsWith('.') ? suffix : `.${suffix}`)
    );
  });
  if (!allowed) {
    throw new Error(
      `pdfUrl host is not on the allowlist: ${host}. Pass pdfBytes instead, or add the host to PROBATE_PDF_ALLOWED_HOSTS.`
    );
  }
}

async function resolvePdf(
  input: ProbatePdfInput,
  signal?: AbortSignal
): Promise<Uint8Array> {
  if (input.pdfBytes) {
    return new Uint8Array(input.pdfBytes);
  }
  assertFetchableUrl(input.pdfUrl);
  const res = await fetch(input.pdfUrl, { signal, redirect: 'error' });
  if (!res.ok) {
    throw new Error(`fetch ${input.pdfUrl} -> ${res.status}`);
  }

  const tooBig = (bytes: number) => {
    if (bytes > MAX_PDF_BYTES) {
      throw new Error(`pdf too large: ${bytes} bytes exceeds ${MAX_PDF_BYTES}`);
    }
  };
  tooBig(Number(res.headers.get('content-length') ?? '0'));
  const bytes = new Uint8Array(await res.arrayBuffer());
  // Again after the download: that header can be missing, or a lie.
  tooBig(bytes.byteLength);
  return bytes;
}

// ---------------------------------------------------------------------------
// What the model is asked for
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are a careful UK probate-grant document analyst. The user will give you a Grant of Probate (or Letters of Administration) PDF and you must extract structured fields.

Rules:
- Return ONLY a single JSON object, no prose, no markdown fences.
- For every field you populate, say where it came from: an "excerpt" of up to 200 characters copied exactly as printed, and the 0-based "pageIndex" of the page it is on. A field you cannot quote for is null.
- Money values are in PENCE (multiply pounds by 100, drop decimals on rounding).
- Dates are ISO YYYY-MM-DD.
- If a field is not present in the document, set it to null (or [] for arrays). Do NOT guess.
- grantType must be one of "probate" | "letters_of_administration" | "unknown".
- confidence is a float 0-1 reflecting how confident you are in the overall extract.

Schema (TypeScript):
{
  "deceasedName":         { "value": string, "citation": { "pageIndex": number, "excerpt": string } } | null,
  "dateOfDeath":          { "value": string, "citation": { "pageIndex": number, "excerpt": string } } | null,
  "dateOfGrant":          { "value": string, "citation": { "pageIndex": number, "excerpt": string } } | null,
  "grantType":            "probate" | "letters_of_administration" | "unknown",
  "executors":            Array<{ "name": string, "address"?: string, "citation": { "pageIndex": number, "excerpt": string } }>,
  "solicitorFirm":        { "value": string, "citation": { "pageIndex": number, "excerpt": string } } | null,
  "totalEstateGrossPence":{ "value": number, "citation": { "pageIndex": number, "excerpt": string } } | null,
  "totalEstateNetPence":  { "value": number, "citation": { "pageIndex": number, "excerpt": string } } | null,
  "propertyAddresses":    Array<{ "address": string, "postcode"?: string, "citation": { "pageIndex": number, "excerpt": string } }>,
  "ihtPaidIndicator":     { "value": boolean, "citation": { "pageIndex": number, "excerpt": string } } | null,
  "confidence":           number
}`;

// ---------------------------------------------------------------------------
// Reading the answer
// ---------------------------------------------------------------------------

function coerceExtract(raw: Record<string, unknown>): ProbateExtract {
  const out = emptyProbateExtract();

  out.deceasedName = coerceCitedString(raw.deceasedName);
  out.dateOfDeath = coerceCitedString(raw.dateOfDeath);
  out.dateOfGrant = coerceCitedString(raw.dateOfGrant);
  out.grantType = coerceGrantType(raw.grantType);
  out.executors = coerceExecutors(raw.executors);
  out.solicitorFirm = coerceCitedString(raw.solicitorFirm);
  out.totalEstateGrossPence = coerceCitedNumber(raw.totalEstateGrossPence);
  out.totalEstateNetPence = coerceCitedNumber(raw.totalEstateNetPence);
  out.propertyAddresses = coercePropertyAddresses(raw.propertyAddresses);
  out.ihtPaidIndicator = coerceCitedBool(raw.ihtPaidIndicator);

  const conf =
    typeof raw.confidence === 'number'
      ? Math.max(0, Math.min(1, raw.confidence))
      : 0;
  out.confidence = conf;

  return out;
}

function coerceCitation(raw: unknown): Citation | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const pageIndex =
    typeof r.pageIndex === 'number'
      ? Math.max(0, Math.floor(r.pageIndex))
      : typeof r.page_index === 'number'
        ? Math.max(0, Math.floor(r.page_index as number))
        : 0;
  const excerpt =
    typeof r.excerpt === 'string'
      ? r.excerpt.slice(0, 200)
      : typeof r.text === 'string'
        ? (r.text as string).slice(0, 200)
        : '';
  if (!excerpt) return null;
  return { pageIndex, excerpt };
}

function coerceCitedString(raw: unknown): CitedValue<string> | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const value = typeof r.value === 'string' ? r.value.trim() : '';
  if (!value) return null;
  const citation = coerceCitation(r.citation);
  if (!citation) return null;
  return { value, citation };
}

function coerceCitedNumber(raw: unknown): CitedValue<number> | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const value =
    typeof r.value === 'number' && Number.isFinite(r.value)
      ? Math.round(r.value)
      : null;
  if (value === null) return null;
  const citation = coerceCitation(r.citation);
  if (!citation) return null;
  return { value, citation };
}

function coerceCitedBool(raw: unknown): CitedValue<boolean> | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.value !== 'boolean') return null;
  const citation = coerceCitation(r.citation);
  if (!citation) return null;
  return { value: r.value, citation };
}

function coerceGrantType(raw: unknown): GrantType {
  if (raw === 'probate' || raw === 'letters_of_administration') return raw;
  return 'unknown';
}

function coerceExecutors(raw: unknown): CitedExecutor[] {
  if (!Array.isArray(raw)) return [];
  const out: CitedExecutor[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const name = typeof e.name === 'string' ? e.name.trim() : '';
    if (!name) continue;
    const citation = coerceCitation(e.citation);
    if (!citation) continue;
    out.push({
      name,
      ...(typeof e.address === 'string' && e.address.trim()
        ? { address: e.address.trim() }
        : {}),
      citation,
    });
  }
  return out;
}

function coercePropertyAddresses(raw: unknown): CitedPropertyAddress[] {
  if (!Array.isArray(raw)) return [];
  const out: CitedPropertyAddress[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const address = typeof e.address === 'string' ? e.address.trim() : '';
    if (!address) continue;
    const citation = coerceCitation(e.citation);
    if (!citation) continue;
    out.push({
      address,
      ...(typeof e.postcode === 'string' && e.postcode.trim()
        ? { postcode: e.postcode.trim().toUpperCase() }
        : {}),
      citation,
    });
  }
  return out;
}
