import { covers } from '@/lib/builders';
import { cardHistory } from '@/lib/card-history';
import { loadDealEmails } from '@/lib/deal-emails';
import { getEmailLogState } from '@/lib/email-log-db';
import { paperTitle } from '@/lib/grant-words';
import { legalStatus, legalSteps } from '@/lib/legal-words';
import { pounds } from '@/lib/money';
import { isOfferSent } from '@/lib/offer-label';
import { CARD_SUMMARY_ACTION } from '@/lib/pipeline-stages';
import type { SellerDetailsPage } from '@/lib/seller-details';
import { UNDONE_ACTION } from '@/lib/seller-outcome';
import { loadStaffNames } from '@/lib/staff-names';
import { shortDay, ukDateTime, ukPast, ukWhen } from '@/lib/uk-time';
import { database } from '@repo/database';
import type { FeedbackTargetType } from '@repo/database/generated/client';
import { CONDITION_AREAS } from '@repo/database/viewing-report';
import { getDealFolderUrl, getGoogleStatus } from '@repo/google';
import {
  EyeIcon,
  FileTextIcon,
  HammerIcon,
  HistoryIcon,
  MailsIcon,
  PoundSterlingIcon,
  ScaleIcon,
  StarIcon,
  UsersIcon,
} from 'lucide-react';
import { FoldRow } from '../../components/fold-row';
import { LinkRow } from '../../components/link-row';
import { OpenLinkedRow } from '../../components/open-linked-row';
import { Panel } from '../../components/page-frame';
import { RateForm, VIEWS } from '../../components/rate-form';
import { ShowMore } from '../../components/show-more';
import { Emails } from './emails';
import { Investors } from './investors';
import { Legal } from './legal';
import { Money } from './money';
import { type ViewingView, Viewings } from './viewings';
import { Works } from './works';

/**
 * The rest of a deal, folded away: one line each that says how it stands.
 * Read after the top of the page, so who they are and what is next never
 * wait for it. The row that matters at this stage starts open.
 */

const LOG_ROWS = 200;
const LOG_FIRST = 8;
const FULL_STOP = /\.$/;
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const oneEmail = (text: string | null) => {
  const email = text?.trim() ?? '';
  return EMAIL.test(email) ? email : null;
};

const count = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

const readDeal = (id: string) =>
  database.deal.findUniqueOrThrow({
    where: { id },
    include: {
      activities: {
        // The model's one-line read is at the top of the page, and a tap
        // somebody took back is not news.
        where: { action: { notIn: [CARD_SUMMARY_ACTION, UNDONE_ACTION] } },
        orderBy: { createdAt: 'desc' },
        take: LOG_ROWS,
      },
      legalSteps: true,
      avmResults: { orderBy: { createdAt: 'desc' }, take: 1 },
      investorInterests: { orderBy: { createdAt: 'desc' } },
      investorPack: true,
      viewings: {
        orderBy: { createdAt: 'desc' },
        include: { partner: { select: { name: true } } },
      },
      worksProject: {
        include: {
          workOrders: {
            orderBy: { createdAt: 'asc' },
            include: { partner: { select: { name: true } } },
          },
        },
      },
    },
  });

type Deal = Awaited<ReturnType<typeof readDeal>>;

const lastRating = (
  targetType: FeedbackTargetType,
  targetId: string | undefined
) =>
  targetId
    ? database.founderFeedback.findFirst({
        where: { targetType, targetId },
        orderBy: { createdAt: 'desc' },
        select: { rating: true, notes: true },
      })
    : null;

/** An email to chase our solicitor, written by a job and not yet sent. */
async function readChaser(dealId: string) {
  const action = await database.founderAction.findFirst({
    where: { dealId, type: 'legal_flag', status: 'pending' },
    orderBy: { createdAt: 'desc' },
    select: { id: true, metadata: true },
  });
  const draft = action?.metadata as {
    draftSubject?: string;
    draftBody?: string;
  } | null;
  return action && draft?.draftSubject && draft.draftBody
    ? {
        actionId: action.id,
        subject: draft.draftSubject,
        body: draft.draftBody,
      }
    : null;
}

// ─── What each row says while it is closed ────────────────────────────────

function moneyStatus(deal: Deal): string {
  if (deal.acquisitionPricePence !== null) {
    return `We paid ${pounds(deal.acquisitionPricePence)}`;
  }
  if (deal.ourOfferPence === null) {
    return 'No figure yet';
  }
  const figure = pounds(deal.ourOfferPence);
  return isOfferSent(deal.status)
    ? `We offered ${figure}`
    : `We might pay ${figure}. Not sent`;
}

function viewingStatus(viewings: ViewingView[]): {
  status: string;
  look: boolean;
} {
  const live = viewings.filter((v) => v.status !== 'cancelled');
  const report = live.find((v) => v.status === 'submitted');
  if (report) {
    return {
      status: report.who
        ? `${report.who}’s report is in. Have a read`
        : 'The report is in. Have a read',
      look: true,
    };
  }
  const booked = live.find((v) => v.status === 'scheduled');
  if (booked) {
    return {
      status: [booked.when, booked.who && `with ${booked.who}`]
        .filter(Boolean)
        .join(', '),
      look: false,
    };
  }
  if (live.some((v) => v.status === 'requested')) {
    return { status: 'Asked for. No time set yet', look: false };
  }
  return { status: live.length > 0 ? 'Done' : 'None yet', look: false };
}

function investorStatus(deal: Deal): string {
  if (deal.releasedForResale) {
    return 'Passed to investors';
  }
  const pack = deal.investorPack;
  if (!pack) {
    return 'Nothing sent to them';
  }
  const interested = deal.investorInterests.length;
  return (
    {
      draft: 'The pack is not finished',
      live: `The pack is out. ${interested || 'Nobody'} interested so far`,
      closed: `Closed. ${count(interested, 'person', 'people')} interested`,
      withdrawn: 'The pack was taken back',
    }[pack.status] ?? ''
  );
}

function packLine(pack: Deal['investorPack']): string | null {
  if (!pack) {
    return null;
  }
  return pack.status === 'draft'
    ? `The pack is a draft, at ${pounds(pack.pricePence)}.`
    : `Sent to ${count(pack.sentCount, 'person', 'people')} at ${pounds(pack.pricePence)}. Looked at ${count(pack.viewCount, 'time')}.`;
}

/** What the listing gave away about the seller, when the figure was made. */
function marketLine(result: unknown): string | null {
  const signals = (
    result as {
      marketSignals?: {
        distressListed: boolean;
        daysOnMarket: number | null;
        reductionCount: number | null;
        discountPercent: number | null;
        sstc: boolean | null;
      } | null;
    } | null
  )?.marketSignals;
  if (!signals?.distressListed) {
    return null;
  }
  const cuts = signals.reductionCount ?? 0;
  return `${[
    signals.daysOnMarket === null
      ? 'It is up for sale'
      : `It has been up for sale for ${count(signals.daysOnMarket, 'day')}`,
    cuts > 0 &&
      `the price was cut ${count(cuts, 'time')}${signals.discountPercent === null ? '' : `, by ${signals.discountPercent}%`}`,
  ]
    .filter(Boolean)
    .join(
      ', and '
    )}.${signals.sstc ? ' It is under offer to somebody else.' : ''}`;
}

/** Short enough to sit beside a score on a phone. */
const AREAS: Record<string, string> = {
  damp: 'Damp',
  windows: 'Windows',
  heating: 'Heating',
  externals: 'Outside',
};

/** How keen the seller seemed to whoever went. */
const MOODS: Record<string, string> = {
  hot: 'The seller wants to get on with it.',
  warm: 'The seller is open to it, but in no hurry.',
  cold: 'The seller does not seem keen.',
};

const viewingViews = (deal: Deal, now: Date): ViewingView[] => {
  const site = process.env.NEXT_PUBLIC_WEB_URL || 'http://localhost:3001';
  return deal.viewings.map((v) => {
    const scores = (v.conditionScores ?? {}) as Record<string, number>;
    return {
      id: v.id,
      status: v.status,
      link: `${site}/viewing/${v.token}`,
      who: v.partner?.name ?? null,
      when: v.scheduledAt ? ukWhen(v.scheduledAt, now) : null,
      scores: CONDITION_AREAS.flatMap((area) =>
        scores[area.key]
          ? [{ area: AREAS[area.key] ?? area.label, score: scores[area.key] }]
          : []
      ),
      worksPence: v.refurbEstimatePence,
      seller: MOODS[v.vendorMotivation ?? ''] ?? null,
      summary: v.summary,
      worries: v.redFlags,
      photos: v.photos,
    };
  });
};

export async function MoreRows({
  seller,
  now,
}: { seller: SellerDetailsPage; now: Date }) {
  const { card, person } = seller;
  const [
    deal,
    partners,
    chaser,
    papers,
    emails,
    google,
    folderUrl,
    dealRating,
  ] = await Promise.all([
    readDeal(card.id),
    database.fieldPartner.findMany({
      where: { active: true },
      orderBy: { viewingsCompleted: 'desc' },
      select: { id: true, name: true, postcodeAreas: true },
    }),
    readChaser(card.id),
    database.documentExtract.findMany({
      where: { dealId: card.id, errorReason: null },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        filename: true,
        deceasedName: true,
        primaryAddress: true,
        errorReason: true,
      },
    }),
    // Never throws: null until its table exists and is current.
    loadDealEmails(card.id),
    getGoogleStatus(),
    getDealFolderUrl(card.id),
    lastRating('deal', card.id),
  ]);
  const avm = deal.avmResults[0];
  const [avmRating, staff, logState] = await Promise.all([
    lastRating('avm_result', avm?.id),
    loadStaffNames(deal.activities.map((a) => a.userId)),
    emails === null ? getEmailLogState() : ('current' as const),
  ]);

  const agreed = card.status === 'under_offer' || card.status === 'exchanged';
  const viewings = viewingViews(deal, now);
  const looks = viewingStatus(viewings);
  const steps = legalSteps(deal.legalSteps, now);
  const legal =
    card.status === 'completed' && steps.length === 0
      ? { status: 'No list was kept', look: false }
      : legalStatus(steps, agreed);
  const waiting = emails?.filter((e) => e.waitingOnUs).length ?? 0;
  const history = cardHistory(deal.activities, {
    seller: person.first,
    sellerEmail: card.sellerEmail?.trim().toLowerCase() || null,
    staff,
  });
  const outward = card.postcode.split(' ')[0]?.toUpperCase() ?? '';
  const works = deal.worksProject;
  const spent = works?.workOrders.reduce((n, o) => n + (o.actualPence ?? 0), 0);

  return (
    <Panel flush className="animate-appear">
      <OpenLinkedRow />
      <FoldRow
        id="money"
        icon={PoundSterlingIcon}
        title="Money"
        status={moneyStatus(deal)}
        open={card.status === 'offer_made'}
      >
        <Money
          dealId={deal.id}
          status={deal.status}
          askingPence={deal.askingPricePence}
          offerPence={deal.ourOfferPence}
          worthPence={deal.estimatedMarketValuePence}
          underPercent={deal.marginPercent}
          verdict={deal.verdict}
          figure={
            avm
              ? {
                  id: avm.id,
                  risk: avm.riskScore,
                  when: ukPast(avm.createdAt, now),
                  market: marketLine(avm.resultJson),
                }
              : null
          }
          lastRating={avmRating}
          showActuals={
            agreed ||
            card.status === 'completed' ||
            deal.acquisitionPricePence !== null
          }
          actuals={{
            acquisitionPricePence: deal.acquisitionPricePence,
            acquiredAt: deal.acquiredAt,
            refurbCostPence: deal.refurbCostPence,
            legalFeesPence: deal.legalFeesPence,
            otherCostsPence: deal.otherCostsPence,
            exitPricePence: deal.exitPricePence,
            exitedAt: deal.exitedAt,
          }}
        />
      </FoldRow>
      <FoldRow
        id="viewings"
        icon={EyeIcon}
        title="Viewings"
        status={looks.status}
        look={looks.look}
        open={looks.look}
      >
        <Viewings
          dealId={deal.id}
          viewings={viewings}
          partners={partners
            .map((p) => ({
              id: p.id,
              name: p.name,
              local: covers(p.postcodeAreas, outward),
            }))
            .sort((a, b) => Number(b.local) - Number(a.local))}
        />
      </FoldRow>
      <FoldRow
        id="legal"
        icon={ScaleIcon}
        title="Legal"
        status={chaser ? `${legal.status}. An email is ready` : legal.status}
        look={legal.look || chaser !== null}
        open={agreed}
      >
        <Legal
          dealId={deal.id}
          steps={steps}
          solicitor={{
            solicitorFirm: deal.solicitorFirm,
            solicitorName: deal.solicitorName,
            solicitorEmail: deal.solicitorEmail,
            solicitorPhone: deal.solicitorPhone,
            solicitorRef: deal.solicitorRef,
          }}
          chaser={chaser}
        />
      </FoldRow>
      {papers.map((paper) => (
        <LinkRow
          key={paper.id}
          href={`/documents/${paper.id}`}
          icon={FileTextIcon}
          title={paperTitle(paper)}
        >
          Who can sell, from the grant
        </LinkRow>
      ))}
      <FoldRow
        id="emails"
        icon={MailsIcon}
        title="Gmail and files"
        status={
          emails && emails.length > 0
            ? `${count(emails.length, 'email')}${waiting > 0 ? `, ${waiting} waiting for us` : ''}`
            : 'No emails from Gmail yet'
        }
        look={waiting > 0}
      >
        <Emails
          dealId={deal.id}
          emails={emails}
          logState={logState}
          google={google}
          sellerEmail={oneEmail(deal.sellerEmail)}
          solicitorEmail={oneEmail(deal.solicitorEmail)}
          subject={[deal.address, deal.postcode].filter(Boolean).join(', ')}
          folderUrl={folderUrl}
        />
      </FoldRow>
      {works || card.status === 'completed' || deal.acquisitionPricePence ? (
        <FoldRow
          id="works"
          icon={HammerIcon}
          title="Building work"
          status={
            works
              ? `${pounds(spent ?? 0)} spent${works.budgetPence === null ? '' : ` of ${pounds(works.budgetPence)}`}`
              : 'Not started'
          }
        >
          <Works
            dealId={deal.id}
            partners={partners.map((p) => ({ id: p.id, name: p.name }))}
            project={
              works && {
                id: works.id,
                finished: works.status === 'complete',
                budgetPence: works.budgetPence,
                finishBy: works.targetEndAt
                  ? shortDay(works.targetEndAt, now)
                  : null,
                jobs: works.workOrders.map((o) => ({
                  id: o.id,
                  title: o.title,
                  trade: o.trade,
                  who: o.partner?.name ?? o.contractorName,
                  quotedPence: o.quotedPence,
                  spentPence: o.actualPence,
                  status: o.status,
                  due: o.dueAt ? shortDay(o.dueAt, now) : null,
                  late:
                    o.dueAt !== null &&
                    o.dueAt < now &&
                    o.status !== 'done' &&
                    o.status !== 'paid',
                })),
              }
            }
          />
        </FoldRow>
      ) : null}
      <FoldRow
        id="investors"
        icon={UsersIcon}
        title="Investors"
        status={investorStatus(deal)}
      >
        <Investors
          dealId={deal.id}
          released={deal.releasedForResale}
          why={deal.resaleReason}
          pack={packLine(deal.investorPack)}
          interests={deal.investorInterests.map((i) => ({
            id: i.id,
            name: i.investorName,
            email: i.investorEmail,
            note: i.note,
            getsNews: i.notify,
            fromPackPence: i.source === 'pack' ? i.pricePence : null,
          }))}
          fee={{
            pence: deal.sourcingFeePence,
            status: deal.sourcingFeeStatus,
            name: deal.sourcedToName,
            email: deal.sourcedToEmail,
          }}
        />
      </FoldRow>
      {history[0] && (
        <FoldRow
          id="history"
          icon={HistoryIcon}
          title="History"
          status={`${history[0].text.replace(FULL_STOP, '')}, ${ukPast(history[0].at, now)}`}
        >
          <ShowMore first={LOG_FIRST} what="lines" className="-mt-1 divide-y">
            {history.map((line) => (
              <li key={line.id} className="py-2.5 text-base leading-snug">
                <span className="[overflow-wrap:anywhere]">{line.text}</span>
                <span className="mt-0.5 block text-muted-foreground text-sm">
                  {[line.who, ukDateTime(line.at, now)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </li>
            ))}
          </ShowMore>
        </FoldRow>
      )}
      <FoldRow
        id="rating"
        icon={StarIcon}
        title="Rate this home"
        status={
          dealRating
            ? `You gave it ${dealRating.rating} out of 5`
            : 'Tell Kept what a good one looks like'
        }
      >
        <RateForm
          targetType="deal"
          targetId={deal.id}
          question="How good is this home for us?"
          last={dealRating}
          corrections={[
            {
              key: 'verdict',
              label: 'Your view',
              type: 'choice',
              now: deal.verdict,
              choices: VIEWS,
            },
          ]}
        />
      </FoldRow>
    </Panel>
  );
}
