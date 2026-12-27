import { SignIn as ClerkSignIn } from '@clerk/nextjs';
import type { ComponentProps } from 'react';
import { onThePage } from '../look';

export const SignIn = (properties: ComponentProps<typeof ClerkSignIn>) => (
  <ClerkSignIn appearance={onThePage} {...properties} />
);
