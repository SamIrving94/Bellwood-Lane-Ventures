import { appraisalOf } from '@/lib/appraisal-queries';
import { type ScoutStatus, askHref, readAsk } from '@/lib/scout-ask';
import { noticeOf, planningFacts, sharedHouseFacts } from '@/lib/scout-facts';
import { type Linked, readLinked } from '@/lib/scout-linked';
import { readAround } from '@/lib/scout-queries';
import {
  bag,
  factsLine,
  homeAddress,
  listingLink,
  outsideLink,
  text,
} from '@/lib/scout-words';
import { readWorth } from '@/lib/scout-worth';
import { auth } from '@repo/auth/server';
import { getBookingLink } from '@repo/calendly';
import { getBookingSettings } from '@repo/calendly/settings';
import { database } from '@repo/database';
import type { ScoutLead } from '@repo/database/generated/client';
import { addressKey } from '@repo/property-data/src/uprn';
import { mergeValuationConfig } from '@repo/valuation';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Facts } from '../../components/facts';
import { OutsideLink } from '../../components/outside-link';
import { Page, Panel, Section } from '../../components/page-frame';
import { EDGE_BUTTON } from '../../components/seller/button-style';
import { Photo } from '../components/photo';
import { ContactSection } from './contact';
import { DecideBar, DecideHere, DecideOn, Standing, Steps } from './decision';
import { Glance } from './glance';
import { Rows } from './rows';
import { WhichHome } from './which-home';
import { WorthSection } from './worth';

export const metadata: Metadata = {
  title: 'A home on Scout — Kept',
};

/** What a public register says, for a home that came from one. */
function Register({ home }: { home: ScoutLead }) {
  const planning = home.source.startsWith('planning_');
  if (!(planning || home.source.startsWith('hmo_'))) {
    return null;
  }
  const facts = planning
    ? planningFacts(home.rawPayload)
    : sharedHouseFacts(home.rawPayload);
  const council = planning
    ? text(bag(bag(home.rawPayload).planning).url)
    : null;
  return facts.length === 0 ? null : (
    <Section
      title={planning ? 'The planning application' : 'The shared house licence'}
      side={
        council?.startsWith('http') && (
          <OutsideLink href={council} className={EDGE_BUTTON}>
            The council's page
          </OutsideLink>
        )
      }
    >
      <Panel>
        <Facts facts={facts} />
      </Panel>
    </Section>
  );
}

/**
 * On the shortlist, and still we cannot say which home it is: nothing matched
 * it, or the listing never gave a number.
 */
const needsPicking = (home: ScoutLead): boolean =>
  home.status === 'shortlisted' &&
  !home.uprn &&
  (home.uprnReason !== null ||
    !addressKey(
      text(bag(bag(home.rawPayload).propertyData).preciseAddress) ??
        home.address
    ).designator);

/**
 * One scouted home. What it is and why to look, then what it is worth, then
 * who to talk to. The rest is folded away underneath.
 */
const ScoutedHomePage = async ({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const ask = readAsk(query);

  const reading = database.scoutLead.findUnique({ where: { id } });
  const [home, linked, around, last, levers, booking, appraisal] =
    await Promise.all([
      reading,
      reading.then((h): Promise<Linked[]> | Linked[] =>
        h ? readLinked(h) : []
      ),
      readAround(ask, id),
      database.founderFeedback.findFirst({
        where: { targetType: 'scout_lead', targetId: id },
        orderBy: { createdAt: 'desc' },
        select: { rating: true, notes: true },
      }),
      database.setting.findUnique({ where: { key: 'valuation.config' } }),
      getBookingSettings(),
      appraisalOf(id),
    ]);
  if (!home) {
    notFound();
  }

  const raw = home.rawPayload;
  const address = homeAddress(home.address, raw);
  const listing = listingLink(text(bag(bag(raw).propertyData).listingUrl));
  const link = outsideLink(raw);
  const notice = noticeOf(raw);
  const worth = readWorth(raw);
  const valuation = mergeValuationConfig(levers?.value ?? null);
  const inPipeline = home.status === 'converted';

  // A card has its own seller and its own buttons, so once it is in the
  // Pipeline this page is only for looking things up.
  const contact = !inPipeline && (
    <ContactSection
      person={{
        name: home.contactName,
        phone: home.contactPhone,
        email: home.contactEmail,
      }}
      notice={notice}
      listing={listing}
      address={address}
      postcode={home.postcode}
      bookingLink={getBookingLink(home.id, booking?.url)}
    />
  );

  return (
    <DecideOn
      key={id}
      home={{
        id,
        address,
        status: home.status as ScoutStatus,
        dealId: home.convertedDealId,
        link,
      }}
      ask={ask}
      after={around?.after ?? null}
    >
      <Page
        title={address}
        intro={
          <>
            <span className="mr-1">{home.postcode}</span> <Standing />
          </>
        }
        back={{ title: 'Scout', url: askHref(ask) }}
        actions={
          around && around.total > 1 && <Steps around={around} ask={ask} />
        }
        className="pb-20 md:pb-0"
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-8">
          {/* On a phone the buttons are at the bottom, so with no photo there
              is nothing here. */}
          <aside className="hidden gap-4 has-[img]:grid md:grid md:grid-cols-2 lg:sticky lg:top-[calc(var(--strip)+--spacing(18))] lg:order-last lg:grid-cols-1 lg:self-start">
            <Photo
              src={text(bag(bag(raw).propertyData).imageUrl)}
              alt={`The listing's photo of ${address}`}
              className="h-56 w-full rounded-2xl md:h-60"
            />
            <div className="hidden flex-col gap-2 md:flex">
              <DecideHere />
              {link && (
                <OutsideLink href={link.href}>Open {link.title}</OutsideLink>
              )}
            </div>
          </aside>
          <div className="flex min-w-0 flex-col gap-8">
            <Glance home={home} />
            {notice && contact}
            <Register home={home} />
            {needsPicking(home) && (
              <WhichHome
                id={id}
                postcode={home.postcode}
                listing={listing}
                facts={factsLine(raw)}
              />
            )}
            <WorthSection
              id={id}
              worth={worth}
              appraisal={appraisal?.id ?? null}
            />
            {!notice && contact}
            <Rows
              home={home}
              address={address}
              worth={worth}
              levers={{
                discounts: valuation.conditionDiscounts,
                target: valuation.targetCashRoi,
              }}
              linked={linked}
              last={last}
            />
          </div>
        </div>
      </Page>
      <DecideBar />
    </DecideOn>
  );
};

export default ScoutedHomePage;
