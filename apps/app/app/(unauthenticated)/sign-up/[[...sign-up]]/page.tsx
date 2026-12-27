import { SignUp } from '@repo/auth/components/sign-up';
import type { Metadata } from 'next';
import { Waiting } from '../../waiting';

export const metadata: Metadata = { title: 'Create your account — Kept' };

/** For the people we invite. Nobody else can sign up: Clerk checks. */
const SignUpPage = () => (
  <SignUp fallback={<Waiting title="Create your account" />} />
);

export default SignUpPage;
