import { isHolidayNoticeOn, replyPromise, usualPromise } from '@/lib/holiday';

/**
 * How soon we answer, inside a page's own words. Pages are built once and
 * served for days, so over a break both versions are in the page and the
 * holiday notice's own switch (components/holiday-banner.tsx), which reads
 * the visitor's clock, shows the true one. The notice said we were away while
 * the page under it still promised 24 hours (27 Dec 2026).
 */
export function ReplyTime() {
  if (!isHolidayNoticeOn()) {
    return usualPromise;
  }
  return (
    <>
      <span className="kept-holiday">{replyPromise()}</span>
      <span className="kept-usual">{usualPromise}</span>
    </>
  );
}

/** Words from a content file, with `{reply}` where the reply time goes. */
export function Say({ children }: { children: string }) {
  const [before, after] = children.split('{reply}');
  return after === undefined ? (
    before
  ) : (
    <>
      {before}
      <ReplyTime />
      {after}
    </>
  );
}
