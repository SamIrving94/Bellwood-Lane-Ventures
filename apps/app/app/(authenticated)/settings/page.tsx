import { currentUser } from '@repo/auth/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '../components/header';

export const metadata: Metadata = {
  title: 'Settings — Kept',
};

const SettingsPage = async () => {
  const user = await currentUser();

  if (!user) {
    redirect('/sign-in');
  }

  return (
    <>
      <Header pages={[]} page="Settings" />
      <div className="flex flex-1 flex-col gap-8 p-6">
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-semibold">Account</h2>
            <p className="text-sm text-muted-foreground">
              Your account details from Clerk.
            </p>
          </div>
          <div className="rounded-xl border p-5">
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Email</dt>
                <dd>{user.emailAddresses.at(0)?.emailAddress ?? '—'}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Name</dt>
                <dd>
                  {[user.firstName, user.lastName].filter(Boolean).join(' ') ||
                    '—'}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-semibold">API Keys</h2>
            <p className="text-sm text-muted-foreground">
              Configure external service API keys for property data, valuations,
              and email.
            </p>
          </div>
          <div className="rounded-xl border p-5">
            <p className="text-sm text-muted-foreground">
              API key management coming soon. Currently configured via
              environment variables.
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-semibold">Notifications</h2>
            <p className="text-sm text-muted-foreground">
              Configure SLA breach alerts and deal update notifications.
            </p>
          </div>
          <div className="rounded-xl border p-5">
            <p className="text-sm text-muted-foreground">
              Notification preferences coming soon.
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-semibold">Operations</h2>
            <p className="text-sm text-muted-foreground">
              Settings that change how the platform sources and processes leads.
            </p>
          </div>
          <ul className="divide-y rounded-xl border">
            <li>
              <Link
                href="/settings/google"
                className="flex items-center justify-between p-5 transition hover:bg-accent"
              >
                <div>
                  <p className="font-medium">Google · Gmail, Calendar, Drive</p>
                  <p className="text-sm text-muted-foreground">
                    Connect the Kept Google account. Emails go to your Gmail
                    drafts, viewings go in your calendar, each deal gets a Drive
                    folder.
                  </p>
                </div>
                <span aria-hidden className="text-muted-foreground">
                  →
                </span>
              </Link>
            </li>
            <li>
              <Link
                href="/settings/phone"
                className="flex items-center justify-between p-5 transition hover:bg-accent"
              >
                <div>
                  <p className="font-medium">Phone app · Alerts</p>
                  <p className="text-sm text-muted-foreground">
                    Put Kept on your phone’s home screen and get an alert for
                    every new lead, seller email or text, and booked call.
                  </p>
                </div>
                <span aria-hidden className="text-muted-foreground">
                  →
                </span>
              </Link>
            </li>
            <li>
              <Link
                href="/settings/booking"
                className="flex items-center justify-between p-5 transition hover:bg-accent"
              >
                <div>
                  <p className="font-medium">Booking · Calls with sellers</p>
                  <p className="text-sm text-muted-foreground">
                    Paste Ant’s Google Calendar booking link so sellers pick a
                    time for a call themselves.
                  </p>
                </div>
                <span aria-hidden className="text-muted-foreground">
                  →
                </span>
              </Link>
            </li>
            <li>
              <Link
                href="/settings/text-number"
                className="flex items-center justify-between p-5 transition hover:bg-accent"
              >
                <div>
                  <p className="font-medium">
                    Text number · Who takes seller calls
                  </p>
                  <p className="text-sm text-muted-foreground">
                    The Kept number: is it working, who calls go to, a test
                    text.
                  </p>
                </div>
                <span aria-hidden className="text-muted-foreground">
                  →
                </span>
              </Link>
            </li>
            <li>
              <Link
                href="/settings/messages"
                className="flex items-center justify-between p-5 transition hover:bg-accent"
              >
                <div>
                  <p className="font-medium">
                    Messages · What sellers hear first
                  </p>
                  <p className="text-sm text-muted-foreground">
                    The WhatsApp button’s message on every pipeline card. Change
                    the words any time.
                  </p>
                </div>
                <span aria-hidden className="text-muted-foreground">
                  →
                </span>
              </Link>
            </li>
            <li>
              <Link
                href="/settings/marketing-access"
                className="flex items-center justify-between p-5 transition hover:bg-accent"
              >
                <div>
                  <p className="font-medium">
                    Marketing access · Your ads person
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Let the person running your Google and Meta ads open one
                    page: every enquiry and the advert it came from. Nothing
                    else.
                  </p>
                </div>
                <span aria-hidden className="text-muted-foreground">
                  →
                </span>
              </Link>
            </li>
            <li>
              <Link
                href="/settings/scouting"
                className="flex items-center justify-between p-5 transition hover:bg-accent"
              >
                <div>
                  <p className="font-medium">Scouting · Target postcodes</p>
                  <p className="text-sm text-muted-foreground">
                    The postcodes the scout pulls distressed listings from when
                    you press Run scout now. Add or remove without a code
                    deploy.
                  </p>
                </div>
                <span aria-hidden className="text-muted-foreground">
                  →
                </span>
              </Link>
            </li>
            <li>
              <Link
                href="/settings/evals"
                className="flex items-center justify-between p-5 transition hover:bg-accent"
              >
                <div>
                  <p className="font-medium">Eval models</p>
                  <p className="text-sm text-muted-foreground">
                    Scoring weights for lead-scoring, deal-quality, AVM
                    confidence and outreach quality.
                  </p>
                </div>
                <span aria-hidden className="text-muted-foreground">
                  →
                </span>
              </Link>
            </li>
            <li>
              <Link
                href="/settings/ai"
                className="flex items-center justify-between p-5 transition hover:bg-accent"
              >
                <div>
                  <p className="font-medium">
                    AI models · Routing &amp; shadow evals
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Pick which model (Claude, Kimi, Gemini…) runs each AI
                    feature, and A/B challengers silently. No deploy needed.
                  </p>
                </div>
                <span aria-hidden className="text-muted-foreground">
                  →
                </span>
              </Link>
            </li>
          </ul>
        </section>
      </div>
    </>
  );
};

export default SettingsPage;
