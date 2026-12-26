import { env } from '@/env';
import { loadMarketingViewers } from '@/lib/dashboard-role';
import type { MarketingViewer } from '@/lib/marketing-access';
import { clerkClient, isFounder } from '@repo/auth/server';
import { CheckIcon, XIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CopyButton } from '../../components/copy-button';
import { FoldRow } from '../../components/fold-row';
import { Page, Panel, Section } from '../../components/page-frame';
import { EDGE_BUTTON } from '../../components/seller/button-style';
import { Steps } from '../../components/steps';
import { AccessForm, type SignUpState } from './access-form';

export const metadata: Metadata = {
  title: 'Marketing access — Kept',
  description: 'Who can open the Marketing report',
};

export const dynamic = 'force-dynamic';

const CAN_SEE = [
  'Every enquiry: name, phone, email and address',
  'Which advert, campaign and search word it came from',
  'How far it has got, from new to agreed or lost',
  'The same list as a spreadsheet',
];

const CANNOT_SEE = [
  'Offers, valuations and asking prices',
  'Notes, messages and emails with sellers',
  'Scout, auctions, investors and the book',
  'Settings, or any button that changes or sends anything',
];

/**
 * Has each person made their Clerk account, with that email confirmed?
 * Display only, and best-effort: null when Clerk cannot be asked. Access
 * itself is decided on every page load in lib/dashboard-role.ts.
 */
const loadSignUps = async (
  viewers: MarketingViewer[]
): Promise<Record<string, SignUpState> | null> => {
  if (viewers.length === 0) {
    return {};
  }
  try {
    const client = await clerkClient();
    const { data: users } = await client.users.getUserList({
      emailAddress: viewers.map((v) => v.email),
      limit: 100,
    });
    const states: Record<string, SignUpState> = {};
    for (const v of viewers) {
      states[v.email] = 'none';
    }
    for (const user of users) {
      for (const address of user.emailAddresses) {
        const email = address.emailAddress.toLowerCase();
        if (!(email in states) || states[email] === 'ready') {
          continue;
        }
        states[email] =
          address.verification?.status === 'verified' ? 'ready' : 'unverified';
      }
    }
    return states;
  } catch (err) {
    console.warn(
      '[marketing-access] could not ask Clerk who has signed up',
      err
    );
    return null;
  }
};

const MarketingAccessPage = async () => {
  // Founders only, checked here as well as in the layout: this page decides
  // who else gets in.
  if (!(await isFounder())) {
    notFound();
  }

  const viewers = await loadMarketingViewers();
  const signUps = await loadSignUps(viewers);
  const signInUrl = new URL('/sign-in', env.NEXT_PUBLIC_APP_URL).toString();

  // Sign-ups are invite-only in Clerk (13 Dec 2026: the freelancer was sent
  // the sign-up link and got "Sign ups are currently disabled"). So the
  // account is made from a Clerk invitation, never from our sign-up page.
  const steps = [
    {
      title: 'Add their email above',
      text: 'Use the same address you will invite. It must match exactly.',
    },
    {
      title: 'Invite them in Clerk',
      text: 'Clerk is what we sign in with. Open its dashboard, then Users, Invitations, Invite. They make their account from that email. Without it they cannot sign up.',
    },
    {
      title: 'After that, they sign in here',
      text: (
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="break-all text-foreground">{signInUrl}</span>
          <CopyButton text={signInUrl} className={EDGE_BUTTON} />
        </span>
      ),
    },
    {
      title: 'When the work ends, tap Remove',
      text: 'It works straight away. Their account still exists, but opens nothing.',
    },
  ];

  return (
    <Page
      title="Marketing access"
      intro="For the person running your adverts. They get one page, the marketing report, and they cannot change anything."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-8"
    >
      <Section
        title="Who has access"
        side={
          <Link href="/reports/marketing" className={EDGE_BUTTON}>
            See what they see
          </Link>
        }
      >
        <AccessForm initial={viewers} signUps={signUps} />
      </Section>
      <Panel className="border-warn-line bg-warn-soft text-warn-ink">
        <h2 className="font-semibold text-base">Before you add anyone</h2>
        <p className="mt-1">
          This shows sellers’ contact details to someone outside Kept. Have a
          signed agreement with them first, about keeping it private and how
          they use it. Remove them the day the work ends.
        </p>
      </Panel>
      <div className="grid gap-4 sm:grid-cols-2">
        <Lines title="They can see" lines={CAN_SEE} good />
        <Lines title="They cannot see" lines={CANNOT_SEE} />
      </div>
      <Panel flush>
        <FoldRow
          title="How they get in"
          status="Four steps"
          open={viewers.length === 0}
        >
          <Steps steps={steps} />
        </FoldRow>
      </Panel>
    </Page>
  );
};

function Lines({
  title,
  lines,
  good = false,
}: { title: string; lines: string[]; good?: boolean }) {
  const Icon = good ? CheckIcon : XIcon;
  return (
    <Panel>
      <h2 className="mb-3 font-semibold text-base">{title}</h2>
      <ul className="flex flex-col gap-2.5">
        {lines.map((line) => (
          <li key={line} className="flex gap-3">
            <Icon
              aria-hidden
              className={`mt-0.5 size-5 shrink-0 ${good ? 'text-good-ink' : 'text-muted-foreground'}`}
            />
            {line}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export default MarketingAccessPage;
