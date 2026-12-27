import { MOST_ENQUIRIES, loadEnquiries } from '@/lib/enquiry-queries';
import { signedInOnly } from '@/lib/signed-in';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Page } from '../components/page-frame';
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
  await signedInOnly();
  const { rows, all, thisMonth, today } = await loadEnquiries(new Date());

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
