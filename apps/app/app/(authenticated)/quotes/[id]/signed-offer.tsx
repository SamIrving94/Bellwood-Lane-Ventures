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
  due,
}: {
  quoteId: string;
  todoId: string;
  /** The address of the letter itself. */
  letter: string;
  name: string;
  email: string;
  /** "We promised it by 3pm today." */
  due: string;
}) {
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const onSend = async () => {
    const yes = await confirm({
      title: `Send the offer to ${name}?`,
      hint: `It goes to ${email} now. It is a signed offer, so Kept has to stand by it.`,
      yes: 'Send it',
      no: 'Not yet',
    });
    if (yes) {
      save(() => approveAndSendOffer(quoteId, todoId), { say: 'Offer sent.' });
    }
  };
  return (
    <Panel className="border-warn-line bg-warn-soft">
      <h2 className="font-semibold text-lg">A signed offer is ready to send</h2>
      <p className="mt-0.5">Read it before it goes. {due}</p>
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
