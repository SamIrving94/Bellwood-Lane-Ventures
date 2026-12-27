import { whoIs } from '@/lib/who';
import { currentUser } from '@repo/auth/server';
import { UserRoundXIcon } from 'lucide-react';
import { MessagePage } from './message-page';
import { UseAnother } from './use-another';

/**
 * Signed in, but not somebody we let in. Nearly always the wrong one of their
 * own accounts, so it says which one this is and offers the other. Why a
 * founder would land here is in docs/MARKETING-ACCESS.md, and in the logs.
 */
export async function NotOnTheList() {
  const { email } = whoIs(await currentUser());
  return (
    <main className="flex min-h-svh flex-col">
      <MessagePage
        icon={UserRoundXIcon}
        title="You are not on the list"
        actions={<UseAnother />}
      >
        <p className="[overflow-wrap:anywhere]">
          You are signed in as{' '}
          <strong className="font-semibold text-foreground">{email}</strong>,
          and that account cannot open Kept.
        </p>
        <p className="mt-3">
          If we invited you, sign in with the email address we sent the
          invitation to.
        </p>
      </MessagePage>
    </main>
  );
}
