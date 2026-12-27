'use client';

import { ClerkProvider } from '@clerk/nextjs';
import { dark } from '@clerk/themes';
import { useTheme } from 'next-themes';
import type { ComponentProps } from 'react';
import { elements, localization, variables } from './look';

export const AuthProvider = (
  properties: ComponentProps<typeof ClerkProvider>
) => {
  const { resolvedTheme } = useTheme();
  // Only for the few pictures Clerk draws itself. The colours are ours.
  const baseTheme = resolvedTheme === 'dark' ? dark : undefined;

  return (
    <ClerkProvider
      {...properties}
      supportEmail="sam@wearekept.co.uk"
      localization={localization}
      appearance={{ baseTheme, variables, elements }}
    />
  );
};
