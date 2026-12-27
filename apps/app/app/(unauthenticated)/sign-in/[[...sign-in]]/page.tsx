import { SignIn } from '@repo/auth/components/sign-in';
import type { Metadata } from 'next';
import { Waiting } from '../../waiting';

export const metadata: Metadata = { title: 'Sign in — Kept' };

/** Clerk draws the form, in our colours and words (packages/auth/look.ts). */
const SignInPage = () => <SignIn fallback={<Waiting title="Sign in" />} />;

export default SignInPage;
