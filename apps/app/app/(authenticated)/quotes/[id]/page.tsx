import { enquiryPlace } from '@/lib/enquiry-queries';
import { enquiryReason, howSure, listOf } from '@/lib/enquiry-words';
import { type FormAnswers, formAnswers } from '@/lib/form-answers';
import { aboutPounds, pounds } from '@/lib/money';
import type { Fact } from '@/lib/scout-facts';
import { dialable, readablePhone } from '@/lib/seller-people';
import { ukClock, ukDateTime, ukDay, ukOn, ukPast } from '@/lib/uk-time';
import { together } from '@/lib/words';
import { leadChannelLabel } from '@repo/analytics/lead-source';
import { brand } from '@repo/brand';
import { database } from '@repo/database';
import { firstName } from '@repo/database/person-name';
import { ADDRESS_NOT_GIVEN } from '@repo/database/pipeline';
import { SIGNED_OFFER_NOTIFIER } from '@repo/deal-updates/src/constants';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CopyButton } from '../../components/copy-button';
import { Facts } from '../../components/facts';
import { FoldRow } from '../../components/fold-row';
import { OutsideLink } from '../../components/outside-link';
import { Page, Panel, Section } from '../../components/page-frame';
import { SellerLink } from '../../components/person/seller-link';
import { BAR_BUTTON, QUIET_BUTTON } from '../../components/seller/button-style';
import { SignedOffer } from './signed-offer';
import { TellThem } from './tell-them';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'An enquiry — Kept',
};

const HOUR = 60 * 60 * 1000;
/** An agent is promised a signed offer this long after they ask. */
const OFFER_HOURS = 24;

const loadEnquiry = (id: string) =>
  Promise.all([
    database.quoteRequest.findUnique({
      where: { id },
      include: {
        offer: true,
        trackToken: { select: { token: true } },
        dealUpdates: { orderBy: { createdAt: 'desc' } },
        dealLink: { select: { dealId: true } },
        // Which advert, search or site brought them.
        visitSource: true,
      },
    }),
    database.founderAction.findFirst({
      where: {
        type: 'approve_offer',
        status: 'pending',
        metadata: { path: ['quoteRequestId'], equals: id },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, metadata: true },
    }),
  ]);

type Loaded = Awaited<ReturnType<typeof loadEnquiry>>;
type Enquiry = NonNullable<Loaded[0]>;

const site = () => process.env.NEXT_PUBLIC_WEB_URL || 'http://localhost:3001';

const letterOf = (todo: Loaded[1]): string | null => {
  const url = (todo?.metadata as { signedOfferUrl?: unknown } | null)
    ?.signedOfferUrl;
  return typeof url === 'string' ? url : null;
};

/** "We promised it by 3pm today." */
function promised(createdAt: Date, now: Date): string {
  const by = new Date(createdAt.getTime() + OFFER_HOURS * HOUR);
  if (by <= now) {
    return `We promised it ${ukOn(by, now)}, so it is late.`;
  }
  const day = ukDay(by) === ukDay(now) ? 'today' : 'tomorrow';
  return `We promised it by ${ukClock(by)} ${day}.`;
}

const known = (label: string, value: string | null | undefined): Fact[] =>
  value ? [{ label, value }] : [];

const EnquiryPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const now = new Date();
  const [quote, todo] = await loadEnquiry(id);
  if (!quote) {
    notFound();
  }
  const agent = quote.referralCode
    ? await database.agentAccount.findUnique({
        where: { referralCode: quote.referralCode },
        select: { firmName: true, contactName: true, email: true },
      })
    : null;

  const form = formAnswers(quote);
  const letter = letterOf(todo);
  const dealId = quote.dealLink?.dealId;
  const first = firstName(quote.contactName) ?? 'them';
  const noAddress = quote.address === ADDRESS_NOT_GIVEN;

  return (
    <Page
      title={noAddress ? quote.contactName : enquiryPlace(quote)}
      intro={together(
        `${form.title}, sent ${ukOn(quote.createdAt, now)} by ${quote.contactName}.`
      )}
      back={{ title: 'Enquiry log', url: '/quotes' }}
      actions={
        dealId && (
          <SellerLink
            dealId={dealId}
            name={quote.contactName}
            className={BAR_BUTTON}
          >
            Open the seller
          </SellerLink>
        )
      }
    >
      {todo && letter && (
        <SignedOffer
          quoteId={quote.id}
          todoId={todo.id}
          letter={letter}
          name={first}
          email={quote.contactEmail}
          due={promised(quote.createdAt, now)}
        />
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-8">
        <div className="flex flex-col gap-6">
          <TheForm form={form} />
          <TheirPage
            quote={quote}
            who={listOf([
              first,
              ...(agent && agent.email !== quote.contactEmail
                ? [agent.firmName || agent.contactName]
                : []),
              'us',
            ])}
            now={now}
          />
        </div>
        <div className="flex flex-col gap-6">
          <Section title="Who sent it">
            <Panel>
              <WhoFacts quote={quote} hasCard={Boolean(dealId)} />
              {agent && agent.email !== quote.contactEmail && (
                <p className="mt-4 border-t pt-4">
                  Sent to us by {agent.contactName} at {agent.firmName}.
                </p>
              )}
            </Panel>
          </Section>
          <Section title="What brought them">
            <Panel>
              <Brought visit={quote.visitSource} />
            </Panel>
          </Section>
          {quote.offer && <Estimate offer={quote.offer} />}
        </div>
      </div>
    </Page>
  );
};

export default EnquiryPage;

function TheForm({ form }: { form: FormAnswers }) {
  return (
    <Section title="What they told us">
      <Panel>
        {form.answers.length === 0 && !form.words && (
          <p className="text-muted-foreground">
            Only their name and how to reach them.
          </p>
        )}
        <Facts facts={form.answers} />
        {form.words && (
          <p className="mt-4 max-w-[38rem] whitespace-pre-line border-t pt-4 text-base leading-relaxed [overflow-wrap:anywhere] first:mt-0 first:border-t-0 first:pt-0">
            {form.words}
          </p>
        )}
      </Panel>
    </Section>
  );
}

function WhoFacts({ quote, hasCard }: { quote: Enquiry; hasCard: boolean }) {
  const phone = dialable(quote.contactPhone);
  const facts = [
    ...known('Name', quote.contactName),
    ...known('Firm', quote.firmName),
    ...known('Phone', phone && readablePhone(phone)),
    ...known('Email', quote.contactEmail),
  ];
  return (
    <>
      <Facts facts={facts} />
      {/* With a card, the calls belong there, where they are written down. */}
      {!hasCard && (
        <div className="-mb-2 -ml-2 mt-2 flex flex-wrap gap-1">
          {phone && (
            <a href={`tel:${phone}`} className={QUIET_BUTTON}>
              Call
            </a>
          )}
          <a href={`mailto:${quote.contactEmail}`} className={QUIET_BUTTON}>
            Email
          </a>
        </div>
      )}
    </>
  );
}

function Brought({ visit }: { visit: Enquiry['visitSource'] }) {
  const channel = leadChannelLabel(visit?.channel);
  if (!(visit && channel)) {
    return (
      <p className="text-muted-foreground">
        We do not know. It came before we began to save this, or not through the
        website.
      </p>
    );
  }
  // Google's campaign number arrives untagged; a name needs a tag on the ad.
  const campaign =
    visit.utmCampaign ??
    (visit.adCampaignId ? `Number ${visit.adCampaignId}` : null);
  return (
    <>
      <Facts
        facts={[
          { label: 'Came from', value: channel },
          ...known('Campaign', campaign),
          ...known('Advert', visit.utmContent),
          ...known('They searched', visit.utmTerm),
          ...known('Landed on', visit.landingPath),
          ...known('Website before', visit.referrerHost),
        ]}
      />
      {visit.channel === 'meta' && (
        <p className="mt-4 text-muted-foreground text-sm">
          It could be an advert or a post. They look the same until the
          advert&rsquo;s link has a tag.
        </p>
      )}
    </>
  );
}

const CLOSED_TO_YES = new Set(['accepted', 'converted_to_deal', 'declined']);

function TheirPage({
  quote,
  who,
  now,
}: { quote: Enquiry; who: string; now: Date }) {
  const link = quote.trackToken && `${site()}/track/${quote.trackToken.token}`;
  const offerSent = quote.dealUpdates.some(
    (u) => u.kind === 'offer_sent' && u.notifiedBy === SIGNED_OFFER_NOTIFIER
  );
  return (
    <Section
      title="Their own page"
      intro="Where they can see how it is going, with no password."
      side={
        link && (
          <span className="-mx-2 flex flex-wrap">
            <CopyButton text={link} />
            <OutsideLink href={link}>Open it</OutsideLink>
          </span>
        )
      }
    >
      <TellThem
        quoteId={quote.id}
        who={who}
        canSayYes={!CLOSED_TO_YES.has(quote.status)}
        canSayNo={quote.status !== 'declined'}
      />
      <Panel flush>
        {quote.dealUpdates.length === 0 ? (
          <p className="p-5 text-muted-foreground">Nothing on it yet.</p>
        ) : (
          <ol>
            {quote.dealUpdates.map((u) => (
              <li key={u.id} className="border-t px-5 py-4 first:border-t-0">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                    {u.title}
                  </p>
                  <time
                    dateTime={u.createdAt.toISOString()}
                    title={ukDateTime(u.createdAt, now)}
                    className="shrink-0 text-muted-foreground text-sm"
                  >
                    {ukPast(u.createdAt, now)}
                  </time>
                </div>
                {u.detail && (
                  <p className="mt-0.5 max-w-[38rem] whitespace-pre-line [overflow-wrap:anywhere]">
                    {u.detail}
                  </p>
                )}
                <Emailed to={u.notifiedTo} seen={u.visibility === 'public'} />
              </li>
            ))}
          </ol>
        )}
      </Panel>
      {offerSent && (
        <OutsideLink
          href={`${site()}/instant-offer/offer/${quote.id}`}
          className={`${QUIET_BUTTON} -ml-2 self-start`}
        >
          The offer they can print
        </OutsideLink>
      )}
    </Section>
  );
}

/** Who else read it, leaving ourselves out. */
function Emailed({ to, seen }: { to: string[]; seen: boolean }) {
  const theirs = to.filter(
    (address) =>
      !(address.endsWith(`@${brand.domain}`) || address.includes('(skipped'))
  );
  const words = seen
    ? theirs.length > 0 && `Emailed to ${listOf(theirs)}`
    : 'Only we can see this one';
  return words ? (
    <p className="mt-1 text-muted-foreground text-sm [overflow-wrap:anywhere]">
      {words}
    </p>
  ) : null;
}

function Estimate({ offer }: { offer: NonNullable<Enquiry['offer']> }) {
  const reasons = (Array.isArray(offer.reasoning) ? offer.reasoning : [])
    .filter((line): line is string => typeof line === 'string')
    .map(enquiryReason);
  const low = offer.estimatedMarketValueMinPence;
  const high = offer.estimatedMarketValueMaxPence;
  return (
    <Section
      title="What the app worked out"
      intro="For us only. Nobody outside sees it."
    >
      <Panel flush>
        <div className="p-5">
          <Facts
            facts={[
              {
                label: 'Worth about',
                value: `${aboutPounds(low)} to ${aboutPounds(high)}`,
              },
              {
                label: 'Offer it suggests',
                value: pounds(offer.offerPence),
                note: `${Math.round(offer.offerPercentOfAvm * 100)}% of what it is worth`,
              },
              {
                label: 'How sure it is',
                value: howSure(offer.confidenceScore),
              },
            ]}
          />
        </div>
        {reasons.length > 0 && (
          <div className="border-t">
            <FoldRow title="How it got there">
              <ul className="list-disc space-y-1.5 pl-5">
                {reasons.map((r) => (
                  <li
                    key={r.words}
                    className={r.warn ? 'font-medium text-warn-ink' : undefined}
                  >
                    {r.words}
                  </li>
                ))}
              </ul>
            </FoldRow>
          </div>
        )}
      </Panel>
    </Section>
  );
}
