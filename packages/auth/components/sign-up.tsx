import { SignUp as ClerkSignUp } from '@clerk/nextjs';
import type { ComponentProps } from 'react';
import { onThePage } from '../look';

export const SignUp = (properties: ComponentProps<typeof ClerkSignUp>) => (
  <ClerkSignUp appearance={onThePage} {...properties} />
);
