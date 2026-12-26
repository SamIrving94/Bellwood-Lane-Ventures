import { HomeIcon, SearchXIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { FindInstead } from './components/find/find-instead';
import { MessagePage, SIDE_ACTION } from './components/shell/message-page';

export const metadata: Metadata = { title: 'Not found — Kept' };

export default function NotFound() {
  return (
    <MessagePage
      icon={SearchXIcon}
      title="That is not here"
      actions={
        <>
          <FindInstead />
          <Link href="/" className={SIDE_ACTION}>
            <HomeIcon aria-hidden className="size-5" />
            Home
          </Link>
        </>
      }
    >
      <p>The card may have been removed, or the link is out of date.</p>
    </MessagePage>
  );
}
