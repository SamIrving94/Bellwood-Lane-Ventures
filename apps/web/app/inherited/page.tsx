import type { QualifyingQuestion } from '@/components/home/situation-offer-form';
import { SituationLanding } from '@/components/situation-landing';
import type { Metadata } from 'next';

export const revalidate = 300;

/**
 * The page the inherited-home Meta ads send people to (founder, 13 Dec
 * 2026: Meta instant forms gave an email and nothing else, so leads could
 * not be qualified or called).
 *
 * Same signed-off probate copy as /probate. Only the form differs: name,
 * phone and email first, saved straight away; then the property; then
 * these questions; every field required. The thank-you screen leads with
 * the founders' Google Calendar booking page (Settings → Booking).
 *
 * Ads only: noindex, and NOT in site-map.ts, so it never competes with
 * /probate in search and the Meta numbers stay apart from Google's.
 */
export const metadata: Metadata = {
  title: 'Selling an inherited home · Kept',
  description:
    'What happens to a home after someone dies, and when a cash sale is (and is not) the right call.',
  robots: { index: false, follow: false },
};

const QUESTIONS: QualifyingQuestion[] = [
  {
    q: 'Relationship to the home',
    prompt: 'How are you connected to the home?',
    options: [
      'Executor or administrator',
      'Family member',
      'Beneficiary',
      'Other',
    ],
  },
  {
    q: 'Probate stage',
    prompt: 'Where are you with probate?',
    options: ['Not started', 'Applied, waiting', 'Grant received', 'Not sure'],
  },
  {
    q: 'On the market',
    prompt: 'Is the home on the market?',
    options: ['No', 'Yes, with an agent', 'It was, but did not sell'],
  },
];

export default function InheritedPage() {
  return (
    <SituationLanding
      adPage={{ source: 'ad_inherited', questions: QUESTIONS }}
      situationKey="probate"
    />
  );
}
