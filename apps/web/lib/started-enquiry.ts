import 'server-only';

import { database } from '@repo/database';
import { ADDRESS_NOT_GIVEN } from '@repo/database/pipeline';
import { withinTime } from '@repo/database/within-time';

/**
 * One seller, one enquiry, however often the browser sends it.
 *
 * The form makes the enquiry's id itself, before it sends anything
 * (lib/form-draft.ts), and every send carries it. So a refresh, a reply that
 * never arrived, a second try or a corrected phone number all land on the
 * same row. When the server made the id, each of those left a second enquiry,
 * a second card and a second alert (found in review, 27 Dec 2026).
 *
 * The id is a random UUID that only that seller's own browser has, so
 * knowing it is what shows the row is theirs.
 */

/** How long a contact-details-only enquiry waits to be finished. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** The save itself is still to come, so do not spend its time here. */
const LOOKUP_LIMIT_MS = 3000;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** An id the form may choose for a new row. Anything else is ours to make. */
export const isFormId = (id: string | undefined): id is string =>
  id !== undefined && UUID_RE.test(id);

export type EarlierEnquiry = {
  id: string;
  /** Still name, phone and email only. */
  unfinished: boolean;
  address: string;
  contactEmail: string;
  contactPhone: string | null;
};

/**
 * The row this id already has, or null. Never throws. An id we made can be
 * guessed at, so that one also needs the same email address.
 */
export async function earlierEnquiry(
  id: string | undefined,
  email: string
): Promise<EarlierEnquiry | null> {
  if (!id) {
    return null;
  }
  try {
    const row = await withinTime(
      database.quoteRequest.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          address: true,
          contactEmail: true,
          contactPhone: true,
          createdAt: true,
        },
      }),
      LOOKUP_LIMIT_MS
    );
    if (
      !row ||
      Date.now() - row.createdAt.getTime() > MAX_AGE_MS ||
      !(isFormId(id) || sameEmail(row.contactEmail, email))
    ) {
      return null;
    }
    return {
      id: row.id,
      unfinished: row.status === 'draft' && row.address === ADDRESS_NOT_GIVEN,
      address: row.address,
      contactEmail: row.contactEmail,
      contactPhone: row.contactPhone,
    };
  } catch {
    return null;
  }
}

export const sameEmail = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** Two sends of the same new enquiry at the same moment. */
export const idTaken = (err: unknown) =>
  (err as { code?: string } | null)?.code === 'P2002';
