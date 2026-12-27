'use client';

import { useClerk } from '@repo/auth/client';
import { useState } from 'react';
import { MAIN_ACTION } from './message-page';

export function UseAnother() {
  const { signOut } = useClerk();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        signOut({ redirectUrl: '/sign-in' }).catch(() => setBusy(false));
      }}
      className={MAIN_ACTION}
    >
      Use another account
    </button>
  );
}
