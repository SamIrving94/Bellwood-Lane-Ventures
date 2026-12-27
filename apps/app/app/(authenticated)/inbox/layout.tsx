import { isPhone } from '@/lib/is-phone';
import { signedInOnly } from '@/lib/signed-in';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { Conversations } from './conversations';
import { TwoPanes } from './two-panes';

/**
 * On a computer the list stays on the left while conversations open beside
 * it, so going from one to the next is one click. A phone shows one thing at
 * a time, so a conversation there never waits for the list behind it.
 */
const InboxLayout = async ({ children }: { children: ReactNode }) => {
  await signedInOnly();
  if (isPhone((await headers()).get('user-agent'))) {
    return children;
  }
  return <TwoPanes list={<Conversations />}>{children}</TwoPanes>;
};

export default InboxLayout;
