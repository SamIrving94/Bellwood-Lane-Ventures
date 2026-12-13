import { getDashboardRole } from '@/lib/dashboard-role';
import {
  filterByChannel,
  parseReportChannel,
  parseReportWindow,
  toCsv,
} from '@/lib/marketing-report';
import { loadReport } from '@/lib/marketing-report-queries';
import { auth } from '@repo/auth/server';
import { NextResponse } from 'next/server';

/**
 * The Marketing report as a spreadsheet: the same rows as the page, for the
 * same people (a founder or a marketer; lib/dashboard-role.ts).
 *
 * GET /reports/marketing/export?days=30&channel=google_ads
 *
 * Each download is logged with who took it and how many rows. It is a file
 * of sellers' contact details leaving the dashboard, so there should be a
 * trace of it in the deployment logs.
 */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const role = await getDashboardRole();
  if (!role) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const days = parseReportWindow(url.searchParams.get('days'));
  const channel = parseReportChannel(url.searchParams.get('channel'));

  const { rows } = await loadReport(days);
  const shown = filterByChannel(rows, channel);

  const { userId } = await auth();
  console.info(
    `[marketing-report] export by ${userId} (${role}): ${shown.length} rows, ${days} days${channel ? `, ${channel}` : ''}`
  );

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(toCsv(shown), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="kept-enquiries-${days}d-${stamp}.csv"`,
      // Contact details: never held by a shared cache or the browser's.
      'Cache-Control': 'private, no-store',
    },
  });
}
