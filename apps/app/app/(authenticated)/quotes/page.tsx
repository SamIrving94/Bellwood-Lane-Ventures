import { MOST_ENQUIRIES, loadEnquiries } from '@/lib/enquiry-queries';
import { loadOffersDue } from '@/lib/home-queries';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LinkRow } from '../components/link-row';
import { Page, Panel, Section } from '../components/page-frame';
import { EnquiryList } from './enquiry-list';

export const metadata: Metadata = {
  title: 'Enquiry log — Kept',
  description: 'Every form a seller or an agent has sent us.',
};

export const dynamic = 'force-dynamic';

const LINK = 'font-medium text-link underline underline-offset-4';

/** "3 so far this month, 1 of them today." */
function howMany(month: number, today: number): string | null {
  if (month === 0) {
    return null;
  }
  return `${month} so far this month${today > 0 ? `, ${today} today` : ''}.`;
}

const EnquiryLogPage = async () => {
  const now = new Date();
  const [{ rows, all, thisMonth, today }, offers] = await Promise.all([
    loadEnquiries(now),
    loadOffersDue(now),
  ]);

  return (
    <Page
      title="Enquiry log"
      intro={
        <>
          Every form somebody has sent us. {howMany(thisMonth, today)} To see
          which adverts bring them in, open the{' '}
          <Link href="/reports/marketing" className={LINK}>
            marketing report
          </Link>
          .
        </>
      }
    >
      {offers.length > 0 && (
        <Section
          title="Agents waiting for an offer"
          intro="We promise an agent a signed offer within 24 hours."
        >
          <Panel flush>
            {offers.map((o) => (
              <LinkRow
                key={o.quoteId}
                href={`/quotes/${o.quoteId}`}
                title={o.address}
                look={o.late}
              >
                {o.due}. {o.who}
              </LinkRow>
            ))}
          </Panel>
        </Section>
      )}
      <EnquiryList rows={rows} />
      {all > MOST_ENQUIRIES && (
        <p className="text-muted-foreground text-sm">
          These are the newest {MOST_ENQUIRIES} of {all}. For anybody older, use
          Find.
        </p>
      )}
    </Page>
  );
};

export default EnquiryLogPage;
