import { VALUATION_CONFIG_KEY } from '@/app/actions/valuation-config/constants';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import {
  DEFAULT_VALUATION_CONFIG,
  mergeValuationConfig,
} from '@repo/valuation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Page, Panel, Section } from '../../components/page-frame';
import { Steps } from '../../components/steps';
import { ValueNumbers } from './value-numbers';

export const metadata: Metadata = {
  title: 'How a home is valued — Kept',
  description: 'How we get to a figure, and the numbers behind it',
};

export const dynamic = 'force-dynamic';

export default async function ValuationMethodPage() {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const row = await database.setting.findUnique({
    where: { key: VALUATION_CONFIG_KEY },
  });
  const now = mergeValuationConfig(row?.value ?? null);
  const profit = `${Math.round(now.targetCashRoi * 100)}%`;

  return (
    <Page
      title="How a home is valued"
      intro="How we get to a figure, and the numbers you can change. A change counts from the next valuation."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-8"
    >
      <Section title="Numbers you can change">
        <ValueNumbers now={now} first={DEFAULT_VALUATION_CONFIG} />
      </Section>

      <Section
        title="How we get there"
        intro="We find out what it would sell for once it is done up. Then we take off every cost, and see what is left."
      >
        <Panel>
          <Steps
            steps={[
              {
                title: 'What homes like it sold for',
                text: 'We look at sold homes nearby. Closer and newer sales count for more. When we know its size, the price for each square foot leads. With no sold homes to go on, we give no figure at all.',
              },
              {
                title: 'What shape it is in',
                text: 'An AI looks at the photos in the advert. It says how the home looks, and lists problems like damp or a missing kitchen. You can change what it says.',
              },
              {
                title: 'What it is worth today',
                text: 'The sold homes were mostly in normal condition. So we take something off for the condition of this one.',
              },
              {
                title: 'What it could sell for, done up',
                text: 'Doing it up brings it level with the homes nearby. It only goes above them when you add something, like a bedroom.',
              },
              {
                title: 'What the work costs',
                text: 'A price for each square metre, times its size, and then something for each problem in the photos.',
              },
              {
                title: 'What we could make',
                text: 'What it could sell for, less what we pay and every cost: stamp duty, legal fees, the work, and selling it again.',
              },
              {
                title: 'The most we can pay',
                text: `The highest price that still makes us ${profit} on the cash we put in.`,
              },
            ]}
          />
        </Panel>
      </Section>

      <p className="text-muted-foreground">
        What we take off for an offer to a seller is set in{' '}
        <Link
          href="/deals/offer-config"
          className="font-semibold text-link underline underline-offset-4"
        >
          How an offer is worked out
        </Link>
        .
      </p>
    </Page>
  );
}
