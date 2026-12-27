import { type Builder, builderSum } from '@/lib/builders';
import { signedInOnly } from '@/lib/signed-in';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { Nothing } from '../components/nothing';
import { Page } from '../components/page-frame';
import { AddBuilder } from './builder-form';
import { Builders } from './builders';

export const metadata: Metadata = {
  title: 'Builders — Kept',
};

export const dynamic = 'force-dynamic';

/**
 * Builders and retired contractors who view homes for us and take on the
 * work. A viewing or a job is given to one from the seller's Details page.
 */
export default async function BuildersPage() {
  await signedInOnly();
  const partners = await database.fieldPartner.findMany({
    orderBy: [
      { active: 'desc' },
      { viewingsCompleted: 'desc' },
      { name: 'asc' },
    ],
    include: { _count: { select: { workOrders: true } } },
    take: 200,
  });
  const builders: Builder[] = partners.map((p) => ({
    id: p.id,
    name: p.name,
    email: p.email,
    phone: p.phone ?? '',
    background: p.background ?? '',
    areas: p.postcodeAreas.join(', '),
    notes: p.notes ?? '',
    working: p.active,
    viewings: p.viewingsCompleted,
    jobs: p._count.workOrders,
  }));

  return (
    <Page
      title="Builders"
      intro={[
        'People who view homes for us, and do the work on ours.',
        builderSum(builders),
      ]
        .filter(Boolean)
        .join(' ')}
      actions={<AddBuilder />}
    >
      {builders.length === 0 ? (
        <Nothing
          title="No builders yet."
          hint="Add one you trust. When you book a viewing you can pick them, and they fill in a short form on their phone while they look round. They need no account."
        />
      ) : (
        <Builders builders={builders} />
      )}
    </Page>
  );
}
