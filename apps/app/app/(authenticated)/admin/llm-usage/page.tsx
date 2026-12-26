import { redirect } from 'next/navigation';

/** What the AI costs is on its own page in Settings now. */
export default function LlmUsagePage() {
  redirect('/settings/ai');
}
