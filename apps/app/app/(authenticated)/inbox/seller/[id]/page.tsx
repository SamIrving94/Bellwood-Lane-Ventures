import { auth } from '@repo/auth/server';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SellerConversation } from '../../../components/thread/seller-conversation';

export const metadata: Metadata = {
  title: 'Messages — Kept',
};

export const dynamic = 'force-dynamic';

/** What was said with one seller. The other half is /deals/[id]. */
const SellerThreadPage = async ({
  params,
}: { params: Promise<{ id: string }> }) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  return <SellerConversation id={(await params).id} />;
};

export default SellerThreadPage;
