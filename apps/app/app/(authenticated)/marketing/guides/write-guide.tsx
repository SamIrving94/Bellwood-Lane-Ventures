'use client';

import { LoaderCircleIcon, PenLineIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { openPage } from '../../components/layers';
import { longJob } from '../../components/long-job';
import { BAR_BUTTON } from '../../components/seller/button-style';

const writer = longJob<{ id: string | null; slow?: boolean }>(
  '/api/guide-draft',
  'We lost touch with it. The guide may still be on its way, so look here again in five minutes.'
);

const LONG_MS = 20_000;

/** Asks for this week's guide now. It takes a minute or three. */
export function WriteGuide() {
  const router = useRouter();
  const writing = writer.useOut();

  const write = async () => {
    toast('Writing a guide. It takes one to three minutes.', {
      description:
        'You can leave this page. We will tell you when it is ready.',
    });
    const answer = await writer.send();
    if (!answer) {
      return;
    }
    const { id } = answer;
    if (answer.slow) {
      toast('This one is taking a while. Look here again in five minutes.', {
        duration: LONG_MS,
      });
      return;
    }
    toast('A new guide is ready to read.', {
      duration: LONG_MS,
      action: id
        ? {
            label: 'Read it',
            onClick: () => openPage(`/marketing/guides/${id}`),
          }
        : undefined,
    });
    router.refresh();
  };

  return (
    <button
      type="button"
      data-press
      disabled={writing}
      onClick={write}
      className={BAR_BUTTON}
    >
      {writing ? (
        <LoaderCircleIcon
          aria-hidden
          className="size-[1.125rem] animate-spin"
        />
      ) : (
        <PenLineIcon aria-hidden className="size-[1.125rem]" />
      )}
      {writing ? 'Writing…' : 'Write one now'}
    </button>
  );
}
