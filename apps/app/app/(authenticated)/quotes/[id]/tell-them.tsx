'use client';

import {
  type Told,
  notGoingAhead,
  postNote,
  sellerSaidYes,
} from '@/app/actions/quotes/update';
import { TOLD } from '@/lib/enquiry-words';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useConfirm } from '../../components/confirm';
import { AreaField } from '../../components/form';
import {
  FormPopUp,
  PopUpButton,
  type PopUpState,
} from '../../components/form-pop-up';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';

const BUTTON = `${buttonStyle(false)} px-4 sm:flex-none`;

/** It is on their page either way. Only say it was emailed if it was. */
const said = ({ emailed }: Told) =>
  emailed
    ? 'Sent, and on their page.'
    : 'It is on their page, but the email did not go.';

type Props = {
  quoteId: string;
  /** Everybody who gets the email: "Jo and Hartley Homes". */
  who: string;
  /** What can still be said to them. */
  canSayYes: boolean;
  canSayNo: boolean;
};

export function TellThem({ quoteId, who, canSayYes, canSayNo }: Props) {
  const router = useRouter();
  const confirm = useConfirm();
  const { busy, save } = useSave();

  const onYes = async () => {
    const yes = await confirm({
      title: 'They said yes to our offer?',
      hint: (
        <Words
          who={who}
          words={TOLD.yes.detail}
          after="Their card moves to Agreed."
        />
      ),
      yes: 'Yes, tell them',
    });
    if (yes) {
      save(() => sellerSaidYes(quoteId), {
        say: said,
        after: ({ dealId }) => router.push(`/deals/${dealId}`),
      });
    }
  };
  const onNo = async () => {
    const yes = await confirm({
      title: 'Tell them we are not going ahead?',
      hint: (
        <Words
          who={who}
          words={TOLD.no.detail}
          after="Their card in the pipeline closes."
        />
      ),
      yes: 'Yes, tell them',
    });
    if (yes) {
      save(() => notGoingAhead(quoteId), { say: said });
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      <PopUpButton label="Write an update" className={BUTTON}>
        {(popUp) => <Update popUp={popUp} quoteId={quoteId} who={who} />}
      </PopUpButton>
      {canSayYes && (
        <button
          type="button"
          disabled={busy}
          onClick={onYes}
          className={BUTTON}
        >
          They said yes
        </button>
      )}
      {canSayNo && (
        <button type="button" disabled={busy} onClick={onNo} className={BUTTON}>
          We are not going ahead
        </button>
      )}
    </div>
  );
}

/** What they will read, before it goes. */
function Words({
  who,
  words,
  after,
}: { who: string; words: string; after: string }) {
  return (
    <span className="flex flex-col gap-3">
      <span>This goes by email to {who} now:</span>
      <span className="rounded-xl bg-well px-4 py-3 text-foreground">
        {words}
      </span>
      <span>{after}</span>
    </span>
  );
}

function Update({
  popUp,
  quoteId,
  who,
}: { popUp: PopUpState; quoteId: string; who: string }) {
  const [text, setText] = useState('');
  return (
    <FormPopUp
      {...popUp}
      title="Write an update"
      hint={`It goes on their page, and by email to ${who}.`}
      yes="Send it"
      say={said}
      ready={text.trim() !== ''}
      onSave={() => postNote(quoteId, text)}
    >
      <AreaField
        label="Your update"
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </FormPopUp>
  );
}
