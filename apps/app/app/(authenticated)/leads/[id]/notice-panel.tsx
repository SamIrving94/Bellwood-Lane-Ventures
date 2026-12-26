/**
 * What a Gazette probate notice says, on the lead page.
 *
 * A notice lead has no listing and no agent. The route to the estate is the
 * firm the notice says to send claims to, so that firm is shown first. The
 * name here is the person who DIED: it is context for a letter, never a
 * contact. Everything shown is read from the notice (see
 * `@repo/scouting` gazette-notice.ts); a field the notice did not state is
 * left out, not filled in.
 */

type NoticeFields = {
  noticeUrl?: unknown;
  deceasedName?: unknown;
  dateOfDeath?: unknown;
  claimDeadline?: unknown;
  addressSource?: unknown;
};

const text = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v.trim() : null;

/** "2026-10-05" → "5 October 2026". Null for anything that is not a date. */
function longDate(iso: string | null): string | null {
  if (!(iso && /^\d{4}-\d{2}-\d{2}$/.test(iso))) {
    return null;
  }
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function NoticePanel({
  notice,
  solicitorFirm,
  noticeDate,
}: {
  notice: NoticeFields;
  solicitorFirm: unknown;
  noticeDate: unknown;
}) {
  const firm = text(solicitorFirm);
  const name = text(notice.deceasedName);
  const died = longDate(text(notice.dateOfDeath));
  const deadline = longDate(text(notice.claimDeadline));
  const published = longDate(text(noticeDate));
  const url = text(notice.noticeUrl);
  const formerAddress = notice.addressSource === 'former_address';

  return (
    <div className="mt-4 rounded-xl border border-border bg-muted/40 p-4">
      <p className="font-medium text-muted-foreground text-sm">
        Probate notice · The Gazette
      </p>

      <div className="mt-2">
        <p className="text-muted-foreground text-xs">Write to</p>
        {firm ? (
          <p className="font-medium">{firm}</p>
        ) : (
          <p className="text-muted-foreground text-sm">
            The notice page did not load, so the firm is not on file. Open the
            notice to read it.
          </p>
        )}
      </div>

      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {name && (
          <div>
            <dt className="text-muted-foreground text-xs">Estate of</dt>
            <dd>{name}</dd>
          </div>
        )}
        {died && (
          <div>
            <dt className="text-muted-foreground text-xs">Died</dt>
            <dd>{died}</dd>
          </div>
        )}
        {published && (
          <div>
            <dt className="text-muted-foreground text-xs">Notice published</dt>
            <dd>{published}</dd>
          </div>
        )}
        {deadline && (
          <div>
            <dt className="text-muted-foreground text-xs">Claims close</dt>
            <dd>{deadline}</dd>
          </div>
        )}
      </dl>

      {formerAddress && (
        <p className="mt-3 text-sm text-warn-ink">
          The last address on the notice is a care home. This is the address
          they lived at before. Check it has not already been sold.
        </p>
      )}

      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block font-medium text-foreground text-sm underline"
        >
          Read the notice
        </a>
      )}
    </div>
  );
}
