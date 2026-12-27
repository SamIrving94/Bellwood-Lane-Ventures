'use client';

import { approveAndSendOffer } from '@/app/actions/quotes/update';
import { useConfirm } from '../../components/confirm';
import { OutsideLink } from '../../components/outside-link';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';

/** The offer letter the app prepared. Nobody outside has seen it yet. */
export function SignedOffer({
  quoteId,
  todoId,
  letter,
  name,
  email,
  unseen,
}: {
  quoteId: string;
  todoId: string;
  /** The address of the letter itself. */
  letter: string;
  name: string;
  email: string;
  /** Nobody has been to the home. We say we always go before we offer. */
  unseen: boolean;
}) {
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const onSend = async () => {
    const yes = await confirm({
      title: `Send the offer to ${name}?`,
      hint: `It goes to ${email} now. It is a signed offer, so Kept has to stand by it.${
        unseen ? ' Nobody has been to see this home yet.' : ''
      }`,
      yes: 'Send it',
      no: 'Not yet',
    });
    if (yes) {
      save(() => approveAndSendOffer(quoteId, todoId), {
        say: ({ moved }) =>
          moved
            ? 'Offer sent. Their card is at Offer sent.'
            : 'Offer sent. Their card did not move, so move it by hand.',
      });
    }
  };
  return (
    <Panel className="border-warn-line bg-warn-soft">
      <h2 className="font-semibold text-lg">A signed offer is ready to send</h2>
      <p className="mt-0.5">
        Read it before it goes.{' '}
        {unseen
          ? 'Nobody has been to see this home yet, and we say we go first.'
          : 'We tell them it comes quickly after our visit. Aim for two working days.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <OutsideLink
          href={letter}
          className={`${buttonStyle(false)} sm:flex-none sm:px-5`}
        >
          Read the offer
        </OutsideLink>
        <button
          type="button"
          disabled={busy}
          onClick={onSend}
          className={`${buttonStyle(true)} sm:flex-none sm:px-5`}
        >
          {busy ? 'Sending…' : 'Send it'}
        </button>
      </div>
    </Panel>
  );
}
