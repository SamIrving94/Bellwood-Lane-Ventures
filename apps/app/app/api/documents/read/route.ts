import { getFounderSession } from '@repo/auth/server';
import { database } from '@repo/database';
import { extractProbateFromPdf } from '@repo/document-pipeline';
import { NextResponse } from 'next/server';

/**
 * Reads a grant of probate and keeps what it says, never the PDF itself. It
 * takes about twenty seconds, so it is a route and not a server action, which
 * would hold up every other tap until it was done.
 */

export const maxDuration = 120;

/** Vercel turns away anything over 4.5 MB before it gets here. */
const MOST_BYTES = 4 * 1024 * 1024;
/** Every PDF starts with this, whatever the file is called. */
const PDF_MARK = '%PDF';

const say = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const who = await getFounderSession();
  if (!who) {
    return say('Your sign-in has run out. Sign in again.', 401);
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return say('Choose a PDF first.', 400);
  }
  if (file.size > MOST_BYTES) {
    return say('That file is too big. The most is 4 MB.', 413);
  }
  const pdf = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(pdf.slice(0, PDF_MARK.length)) !== PDF_MARK) {
    return say('That is not a PDF. Choose a different file.', 415);
  }

  const read = await extractProbateFromPdf({ pdfBytes: pdf });
  if (read.errorReason) {
    // The file is still in the form, so they can press the button again.
    console.error(`[documents/read] not read: ${read.errorReason}`);
    return read.errorReason === 'no_api_key'
      ? say('Reading PDFs is not switched on.', 503)
      : say('It could not be read just now. Try again in a minute.', 502);
  }
  const deceasedName = read.deceasedName?.value ?? null;
  const primaryAddress = read.propertyAddresses[0]?.address ?? null;
  if (!deceasedName && !primaryAddress && read.executors.length === 0) {
    return say(
      'That does not look like a grant of probate, so there was nothing to read.',
      422
    );
  }

  try {
    const { id } = await database.documentExtract.create({
      data: {
        filename: file.name,
        docType: 'probate',
        dealId: String(form?.get('dealId') ?? '').trim() || null,
        uploadedBy: who.userId,
        confidence: read.confidence,
        deceasedName,
        primaryAddress,
        // Through JSON, because the typed shape has no index signature.
        extractJson: JSON.parse(JSON.stringify(read)),
      },
      select: { id: true },
    });
    return NextResponse.json({ id });
  } catch (err) {
    console.error('[documents/read] read, but not saved', err);
    return say('It was read, but it could not be saved. Try again.', 500);
  }
}
