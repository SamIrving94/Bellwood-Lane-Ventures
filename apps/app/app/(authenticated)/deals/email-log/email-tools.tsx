'use client';

import { fileDealEmail } from '@/app/actions/deals/file-email';
import { removeDealEmail } from '@/app/actions/deals/remove-email';
import { MailXIcon, UserRoundSearchIcon } from 'lucide-react';
import { useState } from 'react';
import { useConfirm } from '../../components/confirm';
import { SelectField } from '../../components/form';
import {
  FormPopUp,
  type PopUpState,
  QUIET_BUTTON,
} from '../../components/form-pop-up';
import { MoreButton } from '../../components/more-button';
import { Choice } from '../../components/pop-up';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';

/** A seller an email can go to, by name and home. */
export type EmailHome = { id: string; label: string };

const send = (values: Record<string, string>) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    form.set(key, value);
  }
  return form;
};

const Homes = ({ homes }: { homes: EmailHome[] }) => (
  <>
    <option value="">Pick one</option>
    {homes.map((home) => (
      <option key={home.id} value={home.id}>
        {home.label}
      </option>
    ))}
  </>
);

/** For an email nobody could place: who is it about? */
export function PlaceEmail({
  emailId,
  homes,
}: { emailId: string; homes: EmailHome[] }) {
  const { busy, save } = useSave();
  const [dealId, setDealId] = useState('');
  return (
    <div className="flex flex-wrap items-end gap-3">
      <SelectField
        label="Who is it about?"
        value={dealId}
        onChange={(e) => setDealId(e.target.value)}
        className="min-w-56 flex-1"
      >
        <Homes homes={homes} />
      </SelectField>
      <button
        type="button"
        disabled={!dealId || busy}
        onClick={() =>
          save(() => fileDealEmail(send({ emailId, dealId })), {
            say: 'Put with them.',
          })
        }
        className={`${buttonStyle(true)} flex-none px-4`}
      >
        {busy ? 'Saving…' : 'Put it with them'}
      </button>
    </div>
  );
}

const useTakeOut = (emailId: string) => {
  const { busy, save } = useSave();
  const confirm = useConfirm();
  const takeOut = async () => {
    const yes = await confirm({
      title: 'Take it out of Kept?',
      hint: 'It stays in Gmail. Kept forgets it and will not read it again. You cannot undo this.',
      yes: 'Take it out',
    });
    if (yes) {
      save(() => removeDealEmail(send({ emailId })), { say: 'Taken out.' });
    }
  };
  return { busy, takeOut };
};

/** For one that should never have been kept. It wipes our copy. */
export function RemoveEmail({ emailId }: { emailId: string }) {
  const { busy, takeOut } = useTakeOut(emailId);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={takeOut}
      className={`${QUIET_BUTTON} text-muted-foreground`}
    >
      Not about a sale?
    </button>
  );
}

function MoveEmail({
  emailId,
  homes,
  ...popUp
}: PopUpState & { emailId: string; homes: EmailHome[] }) {
  const [dealId, setDealId] = useState('');
  return (
    <FormPopUp
      {...popUp}
      title="Who is it about?"
      hint="The whole conversation moves with it."
      yes="Move it"
      say="Moved."
      ready={dealId !== ''}
      onSave={() => fileDealEmail(send({ emailId, dealId }))}
    >
      <SelectField
        label="Seller"
        value={dealId}
        onChange={(e) => setDealId(e.target.value)}
      >
        <Homes homes={homes} />
      </SelectField>
    </FormPopUp>
  );
}

/** Why it is here, and the two ways to put it right. */
export function EmailMenu({
  emailId,
  subject,
  why,
  homes,
}: {
  emailId: string;
  subject: string;
  why?: string;
  homes: EmailHome[];
}) {
  const [moving, setMoving] = useState(false);
  const { takeOut } = useTakeOut(emailId);
  return (
    <>
      <MoreButton
        label={`More for the email “${subject}”`}
        title={subject}
        hint={why}
        className="-mt-2 -mr-2"
      >
        {(close) => (
          <>
            <Choice
              icon={UserRoundSearchIcon}
              title="Wrong seller"
              hint="Move it to the right one"
              onClick={() => {
                close();
                setMoving(true);
              }}
            />
            <Choice
              icon={MailXIcon}
              title="Not about a sale"
              hint="Take it out of Kept"
              onClick={() => {
                close();
                takeOut();
              }}
            />
          </>
        )}
      </MoreButton>
      {moving && (
        <MoveEmail
          open
          onClose={() => setMoving(false)}
          emailId={emailId}
          homes={homes}
        />
      )}
    </>
  );
}
