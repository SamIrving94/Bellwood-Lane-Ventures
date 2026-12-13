import { env } from '@/env';
import { loadMarketingViewers } from '@/lib/dashboard-role';
import type { MarketingViewer } from '@/lib/marketing-access';
import { clerkClient, isFounder } from '@repo/auth/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '../../components/header';
import { AccessForm, type SignUpState } from './access-form';

export const metadata: Metadata = {
  title: 'Marketing access — Kept',
  description: 'Who can open the Marketing report',
};

export const dynamic = 'force-dynamic';

const CAN_SEE = [
  'Every enquiry: name, phone, email, address',
  'Which advert, campaign and keyword it came from',
  'Its stage now: new, talking, viewing, offer, agreed, lost',
  'A spreadsheet download of the same list',
];

const CANNOT_SEE = [
  'Offers, valuations and asking prices',
  'Sellers’ notes, chats and the deal email log',
  'Scout leads, auctions, investors and the Book',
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
  const steps: { title: string; text: string; copy?: string }[] = [
    {
      title: 'Add their email above',
      text: 'Use the address you will invite. Access starts on their next page load.',
    },
    {
      title: 'Invite them in Clerk',
      text: 'In the Clerk dashboard: Users, then Invitations, then Invite, with the same email. They make their account from the invitation email. Our sign-up page will not let them in without it.',
    },
    {
      title: 'After that, they sign in here',
      copy: signInUrl,
      text: 'If they forget the password, "Forgot password?" on that page emails them a code.',
    },
    {
      title: 'They land on the Marketing report',
      text: 'It is the only page they can open. Any other address in the dashboard sends them back to it.',
    },
    {
      title: 'When the work ends, press Remove',
      text: 'It works straight away. Their account still exists but opens nothing.',
    },
  ];

  return (
    <>
      <Header
        pages={[{ title: 'Settings', url: '/settings' }]}
        page="Marketing access"
      />
      <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
        <div>
          <h1 className="font-semibold text-2xl tracking-tight">
            Marketing access
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground text-sm">
            For the person running your ads. They get <strong>one page</strong>:
            the Marketing report. They cannot change anything.
          </p>
          <p className="mt-2 text-sm">
            <Link
              href="/reports/marketing"
              className="font-medium underline underline-offset-2"
            >
              See exactly what they see →
            </Link>
          </p>
        </div>

        <section className="rounded-xl border p-5">
          <AccessForm initial={viewers} signUps={signUps} />
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border p-5">
            <h2 className="font-medium">They can see</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {CAN_SEE.map((line) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden className="text-emerald-600">
                    ✓
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border p-5">
            <h2 className="font-medium">They cannot see</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {CANNOT_SEE.map((line) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden className="text-rose-600">
                    ✕
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900 text-sm dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <h2 className="font-medium">Before you add anyone</h2>
          <p className="mt-2">
            This page shows sellers’ contact details to someone outside Kept.
            Have a signed agreement with them first (an NDA and data processing
            terms), and remove them the day the work ends.
          </p>
        </section>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">How they get in</h2>
          <ol className="mt-3 space-y-3">
            {steps.map((step, i) => (
              <li key={step.title} className="flex gap-3 text-sm">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-xs">
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{step.title}</span>
                  {step.copy && (
                    <code className="my-1 block select-all break-all rounded-md bg-muted px-2 py-1 text-xs">
                      {step.copy}
                    </code>
                  )}
                  <span className="block text-muted-foreground">
                    {step.text}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
};

export default MarketingAccessPage;
