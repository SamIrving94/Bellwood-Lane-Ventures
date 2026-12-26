import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { getGoogleStatus } from '@repo/google';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Header } from '../../components/header';
import { HoldCard } from './components/hold-card';

export const metadata: Metadata = {
  title: 'Review Vendor Emails — Kept',
  description: 'Approve or edit vendor communications before sending',
};

const HoldsPage = async () => {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const [heldEmails, recentlySent, google] = await Promise.all([
    database.outreachHold.findMany({
      where: { status: 'held' },
      orderBy: { createdAt: 'desc' },
    }),
    database.outreachHold.findMany({
      where: { status: { in: ['sent', 'approved', 'rejected', 'drafted'] } },
      orderBy: { reviewedAt: 'desc' },
      take: 10,
    }),
    getGoogleStatus(),
  ]);

  return (
    <>
      <Header
        pages={[{ title: 'Outreach', url: '/outreach' }]}
        page="Vendor Email Review"
      />
      <div className="flex flex-1 flex-col gap-6 p-6">
        <div>
          <h1 className="font-bold text-xl">Vendor Email Review</h1>
          <p className="text-muted-foreground text-sm">
            These emails are to individual vendors — they require your personal
            touch before sending.
          </p>
        </div>

        {/* Pending holds */}
        {heldEmails.length === 0 ? (
          <div className="rounded-lg border bg-card p-8 text-center">
            <p className="text-muted-foreground">
              No vendor emails awaiting review. The outreach pipeline will queue
              them here when ready.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <h2 className="font-medium text-muted-foreground text-sm">
              Awaiting Review ({heldEmails.length})
            </h2>
            {heldEmails.map((hold) => (
              <HoldCard
                key={hold.id}
                hold={hold}
                gmailConnected={google.connected}
              />
            ))}
          </div>
        )}

        {/* Recently processed */}
        {recentlySent.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-medium text-muted-foreground text-sm">
              Recently Processed
            </h2>
            {recentlySent.map((hold) => (
              <div
                key={hold.id}
                className="flex items-center justify-between rounded-lg border bg-card p-3 opacity-60"
              >
                <div>
                  <p className="font-medium text-sm">
                    {hold.recipientName ?? 'Unknown'}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {hold.renderedSubject}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 font-medium text-xs ${
                    hold.status === 'sent'
                      ? 'bg-good-tint text-good-ink'
                      : hold.status === 'rejected'
                        ? 'bg-bad-tint text-bad-ink'
                        : 'bg-info-tint text-info-ink'
                  }`}
                >
                  {hold.status === 'drafted' ? 'in Gmail drafts' : hold.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default HoldsPage;
