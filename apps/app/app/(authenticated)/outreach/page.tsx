import type { Contact } from '@/lib/contacts';
import { notContacted } from '@/lib/contacts';
import { SEND_TYPES } from '@/lib/todo-links';
import { ukOn, ukPast } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { getGoogleStatus } from '@repo/google';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { DRAFT_FIELDS, toDraftItems } from '../components/draft-items';
import { DraftRows } from '../components/draft-row';
import { FoldRow } from '../components/fold-row';
import { Nothing } from '../components/nothing';
import { OpenLinkedRow } from '../components/open-linked-row';
import { Page, Panel, Section } from '../components/page-frame';
import { Tabs } from '../components/tabs';
import { AddContact } from './components/contact-form';
import { type HeldEmail, HeldEmails } from './components/held-emails';
import { People } from './components/people';

export const metadata: Metadata = {
  title: 'Outreach — Kept',
  description: 'Emails to send, and the people we work with.',
};

export const dynamic = 'force-dynamic';

const TABS = ['send', 'sent', 'people', 'campaigns'] as const;
type Tab = (typeof TABS)[number];

const OPEN = { in: ['pending', 'in_progress'] as const };
/** Agents and solicitors. A check on a held email shares their type. */
const DRAFTS = {
  type: { in: SEND_TYPES },
  NOT: { agent: 'liaison' as const },
};
const HELD = { in: ['held', 'approved'] };
const LIMIT = 100;

const none = () => 0;

const OutreachPage = async ({
  searchParams,
}: { searchParams: Promise<{ tab?: string }> }) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const asked = (await searchParams).tab;
  const tab: Tab = TABS.find((t) => t === asked) ?? 'send';

  const [drafts, held, people, campaigns] = await Promise.all([
    database.founderAction
      .count({ where: { ...DRAFTS, status: { in: [...OPEN.in] } } })
      .catch(none),
    database.outreachHold.count({ where: { status: HELD } }).catch(none),
    database.contact.count().catch(none),
    database.outreachCampaign.count().catch(none),
  ]);

  return (
    <Page
      title="Outreach"
      width="text"
      intro="Emails the app has written to estate agents, solicitors and sellers. You send every one yourself."
      actions={tab === 'people' && <AddContact />}
    >
      <Tabs
        label="Outreach"
        now={tab}
        tabs={[
          {
            key: 'send',
            title: 'To send',
            href: '/outreach',
            count: drafts + held,
          },
          { key: 'sent', title: 'Sent', href: '/outreach?tab=sent' },
          {
            key: 'people',
            title: 'People',
            href: '/outreach?tab=people',
            count: people,
          },
          // Made by an old part of the app, so most of the time there are none.
          ...(campaigns > 0
            ? [
                {
                  key: 'campaigns',
                  title: 'Campaigns',
                  href: '/outreach?tab=campaigns',
                },
              ]
            : []),
        ]}
        className="-mt-2 border-b md:gap-6"
      />
      {tab === 'send' && <ToSend />}
      {tab === 'sent' && <Sent />}
      {tab === 'people' && <Everybody />}
      {tab === 'campaigns' && <Campaigns />}
    </Page>
  );
};

/** What the app thinks of a held email, by the email it is about. */
async function advice(): Promise<Map<string, string>> {
  const checks = await database.founderAction
    .findMany({
      where: {
        type: 'approve_outreach_draft',
        agent: 'liaison',
        status: { in: [...OPEN.in] },
      },
      select: { metadata: true },
    })
    .catch(() => []);
  const found = new Map<string, string>();
  for (const { metadata } of checks) {
    const m = metadata as {
      outreachHoldId?: unknown;
      triage?: { summary?: unknown };
    } | null;
    if (
      typeof m?.outreachHoldId === 'string' &&
      typeof m.triage?.summary === 'string'
    ) {
      found.set(m.outreachHoldId, m.triage.summary);
    }
  }
  return found;
}

async function ToSend() {
  const now = new Date();
  const [holds, notes, rows, google] = await Promise.all([
    database.outreachHold.findMany({
      where: { status: HELD },
      orderBy: { createdAt: 'desc' },
      take: LIMIT,
    }),
    advice(),
    database.founderAction.findMany({
      where: { ...DRAFTS, status: { in: [...OPEN.in] } },
      orderBy: { createdAt: 'desc' },
      take: LIMIT,
      select: DRAFT_FIELDS,
    }),
    getGoogleStatus().catch(() => ({ connected: false })),
  ]);
  const items = toDraftItems(rows, now);
  const agents = items.filter(
    (_, i) => rows[i]?.type === 'approve_outreach_draft'
  );
  const solicitors = items.filter((item) => !agents.includes(item));
  const emails: HeldEmail[] = holds.map((h) => ({
    id: h.id,
    status: 'held',
    name: h.recipientName ?? h.recipientEmail ?? 'A seller',
    to: h.recipientEmail,
    subject: h.renderedSubject,
    words: h.editedBody ?? h.renderedBody,
    when: ukPast(h.createdAt, now),
    note: notes.get(h.id) ?? null,
  }));

  if (emails.length + items.length === 0) {
    return (
      <Nothing
        title="Nothing to send."
        hint="The app writes to new estate agents every Monday, and to solicitors on the 1st of each month."
      />
    );
  }
  return (
    <div className="flex flex-col gap-7">
      <OpenLinkedRow gone="That one is already done." />
      {emails.length > 0 && (
        <Section title="To sellers">
          <HeldEmails emails={emails} gmail={google.connected} />
        </Section>
      )}
      {agents.length > 0 && (
        <Section title="To estate agents">
          <DraftRows items={agents} empty={null} />
        </Section>
      )}
      {solicitors.length > 0 && (
        <Section title="To solicitors">
          <DraftRows items={solicitors} empty={null} />
        </Section>
      )}
    </div>
  );
}

const SENT_WORDS: Record<string, string> = {
  sent: 'Sent',
  drafted: 'Put in your Gmail drafts',
};

async function Sent() {
  const now = new Date();
  const [rows, holds] = await Promise.all([
    database.founderAction.findMany({
      where: { ...DRAFTS, status: 'completed' },
      orderBy: { resolvedAt: 'desc' },
      take: LIMIT,
      select: DRAFT_FIELDS,
    }),
    database.outreachHold.findMany({
      where: { status: { in: Object.keys(SENT_WORDS) } },
      orderBy: { reviewedAt: 'desc' },
      take: LIMIT,
    }),
  ]);
  if (rows.length + holds.length === 0) {
    return (
      <Nothing
        title="Nothing sent yet."
        hint="Emails you send from here are kept in this list."
      />
    );
  }
  return (
    <div className="flex flex-col gap-7">
      {holds.length > 0 && (
        <Section title="To sellers">
          <Panel flush>
            {holds.map((h) => (
              <FoldRow
                key={h.id}
                title={h.recipientName ?? h.recipientEmail ?? 'A seller'}
                status={`${SENT_WORDS[h.status]} ${ukOn(h.reviewedAt ?? h.createdAt, now)}`}
              >
                <p className="font-semibold">{h.renderedSubject}</p>
                <p className="mt-2 max-w-[38rem] whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">
                  {h.editedBody ?? h.renderedBody}
                </p>
              </FoldRow>
            ))}
          </Panel>
        </Section>
      )}
      {rows.length > 0 && (
        <Section title="To estate agents and solicitors">
          <DraftRows
            here="completed"
            items={toDraftItems(rows, now)}
            empty={null}
          />
        </Section>
      )}
    </div>
  );
}

async function Everybody() {
  const rows = await database.contact.findMany({
    orderBy: { updatedAt: 'desc' },
    take: 2000,
  });
  return (
    <People
      people={rows.map(
        (c): Contact => ({
          id: c.id,
          type: c.type,
          name: c.name,
          company: c.company ?? '',
          phone: c.phone ?? '',
          email: c.email ?? '',
          location: c.location ?? '',
          notes: c.notes ?? '',
          contacted: !notContacted(c.tags),
        })
      )}
    />
  );
}

const CAMPAIGN_WORDS: Record<string, string> = {
  draft: 'Not started',
  active: 'Running',
  paused: 'Paused',
  completed: 'Finished',
};

async function Campaigns() {
  const [campaigns, templates] = await Promise.all([
    database.outreachCampaign.findMany({
      orderBy: { updatedAt: 'desc' },
      include: { recipients: { select: { status: true } } },
    }),
    database.outreachTemplate.findMany({
      orderBy: [{ type: 'asc' }, { sequence: 'asc' }],
    }),
  ]);
  return (
    <div className="flex flex-col gap-7">
      <Panel flush>
        <ul>
          {campaigns.map((c) => {
            const sent = c.recipients.filter((r) => r.status !== 'pending');
            const replied = c.recipients.filter((r) => r.status === 'replied');
            return (
              <li
                key={c.id}
                className="border-t px-5 py-4 [overflow-wrap:anywhere] first:border-t-0"
              >
                <p className="font-semibold">{c.name}</p>
                <p className="text-muted-foreground text-sm">
                  {CAMPAIGN_WORDS[c.status] ?? c.status}. Sent to {sent.length}{' '}
                  of {c.recipients.length}, {replied.length} replied
                </p>
              </li>
            );
          })}
        </ul>
      </Panel>
      {templates.length > 0 && (
        <Section title="The emails they use">
          <Panel flush>
            {templates.map((t) => (
              <FoldRow
                key={t.id}
                title={t.name}
                status={
                  t.delayDays > 0
                    ? `Email ${t.sequence}, ${t.delayDays} days later`
                    : `Email ${t.sequence}`
                }
              >
                <p className="font-semibold">{t.subject}</p>
                <p className="mt-2 max-w-[38rem] whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">
                  {t.body}
                </p>
              </FoldRow>
            ))}
          </Panel>
        </Section>
      )}
    </div>
  );
}

export default OutreachPage;
