import { redirect } from 'next/navigation';

/**
 * Ask Kept is the box at the top of Home now. Phones that installed the app
 * before 24 Dec 2026 still open here, so this must stay.
 */
export default function AskPage() {
  redirect('/');
}
