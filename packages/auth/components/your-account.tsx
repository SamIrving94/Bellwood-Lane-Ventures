import { UserProfile } from '@clerk/nextjs';
import type { ReactNode } from 'react';
import { accountPage } from '../look';

/** Clerk's own page about whoever is signed in, lying flat on one of ours. */
export const YourAccount = ({ fallback }: { fallback: ReactNode }) => (
  <UserProfile routing="hash" appearance={accountPage} fallback={fallback} />
);
