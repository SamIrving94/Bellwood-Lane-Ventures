'use client';

import {
  disconnectGoogleAccount,
  refreshPartnerSheetNow,
  removeGoogleMailbox,
} from '@/app/actions/google';
import { useConfirm } from '../../components/confirm';
import { OutsideLink } from '../../components/outside-link';
import { useSave } from '../../components/saving';
import {
  QUIET_BUTTON,
  buttonStyle,
} from '../../components/seller/button-style';

export function Disconnect({ email }: { email: string }) {
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const disconnect = async () => {
    const yes = await confirm({
      title: 'Disconnect Google?',
      hint: `Drafts, the calendar, Drive folders and the email log all stop until ${email} is connected again. Nothing is deleted.`,
      yes: 'Disconnect',
      no: 'Keep it',
    });
    if (yes) {
      save(disconnectGoogleAccount, { say: 'Google is disconnected.' });
    }
  };
  return (
    <button
      type="button"
      disabled={busy}
      onClick={disconnect}
      className={QUIET_BUTTON}
    >
      {busy ? 'Working…' : 'Disconnect'}
    </button>
  );
}

export function RemoveMailbox({ email }: { email: string }) {
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const remove = async () => {
    const yes = await confirm({
      title: `Stop reading ${email}?`,
      hint: 'Emails already in the log stay there.',
      yes: 'Stop reading it',
      no: 'Keep it',
    });
    if (yes) {
      save(() => removeGoogleMailbox(email), { say: 'It is not read now.' });
    }
  };
  return (
    <button
      type="button"
      disabled={busy}
      onClick={remove}
      className={QUIET_BUTTON}
    >
      Remove
      <span className="sr-only"> {email}</span>
    </button>
  );
}

export function PartnerSheet({ sheetUrl }: { sheetUrl: string | null }) {
  const { busy, save } = useSave();
  const words = sheetUrl ? 'Bring it up to date' : 'Make the sheet';
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          save(refreshPartnerSheetNow, { say: 'The sheet is up to date.' })
        }
        className={`${buttonStyle(false)} px-4`}
      >
        {busy ? 'Working…' : words}
      </button>
      {sheetUrl && (
        <OutsideLink href={sheetUrl} className={`${buttonStyle(false)} px-4`}>
          Open the sheet
        </OutsideLink>
      )}
    </div>
  );
}
