'use client';

import { TrashIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useConfirm } from '../../components/confirm';
import { useSave } from '../../components/saving';
import { QUIET_BUTTON } from '../../components/seller/button-style';
import { removeDocument } from '../actions';

export function Remove({ id }: { id: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const remove = async () => {
    const sure = await confirm({
      title: 'Remove this document?',
      hint: 'What the app read from it goes for good. Your own copy of the PDF is not touched.',
      yes: 'Remove it',
    });
    if (sure) {
      save(() => removeDocument(id), {
        say: 'Removed.',
        after: () => router.replace('/documents'),
      });
    }
  };
  return (
    <button
      type="button"
      onClick={remove}
      aria-busy={busy}
      className={`${QUIET_BUTTON} -ml-2 self-start`}
    >
      <TrashIcon aria-hidden className="size-4" />
      Remove this document
    </button>
  );
}
