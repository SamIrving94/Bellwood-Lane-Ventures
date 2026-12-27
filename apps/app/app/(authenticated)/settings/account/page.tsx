import { YourAccount } from '@repo/auth/components/your-account';
import { requireFounder } from '@repo/auth/server';
import type { Metadata } from 'next';
import { Page } from '../../components/page-frame';
import { SignOutButton } from '../../components/shell/account-menu';
import { RowBones, TabBones } from '../../components/shell/bones';

export const metadata: Metadata = { title: 'Your account — Kept' };

/** Clerk draws what is under the heading (packages/auth/look.ts). */
const AccountPage = async () => {
  await requireFounder();
  return (
    <Page
      title="Your account"
      intro="What you sign in to Kept with. Only you can see this page."
      back={{ title: 'Settings', url: '/settings' }}
      actions={<SignOutButton />}
      width="text"
    >
      <YourAccount
        fallback={
          <div className="flex flex-col gap-6">
            <TabBones />
            <RowBones rows={3} />
          </div>
        }
      />
    </Page>
  );
};

export default AccountPage;
