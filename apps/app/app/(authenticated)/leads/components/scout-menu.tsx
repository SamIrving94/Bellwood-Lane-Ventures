'use client';

import { clearNewLeadsInbox } from '@/app/actions/leads/clear-inbox';
import { DownloadIcon, GaugeIcon, SearchIcon, Trash2Icon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useConfirm } from '../../components/confirm';
import { MoreButton } from '../../components/more-button';
import { useSave } from '../../components/saving';

const homes = (n: number) => (n === 1 ? '1 home' : `${n} homes`);

/** What is needed now and then on Scout, and not on every visit. */
export function ScoutMenu({ fresh = 0 }: { fresh?: number }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { save } = useSave();

  const clear = async () => {
    const yes = await confirm({
      title: `Clear all ${homes(fresh)} under New?`,
      hint: 'They are taken off the list, not marked as passed. If the scout finds one again, it comes back. The rest stay as they are.',
      yes: 'Clear them',
      no: 'Keep them',
    });
    if (yes) {
      save(clearNewLeadsInbox, {
        say: ({ deleted }) => `Cleared ${homes(deleted)}.`,
      });
    }
  };

  return (
    <MoreButton
      label="More for Scout"
      title="Scout"
      items={[
        {
          icon: SearchIcon,
          title: 'Look for new homes',
          hint: 'Choose the areas and start the scout',
          onPick: () => router.push('/settings/scouting'),
        },
        {
          icon: GaugeIcon,
          title: 'How good are the scores?',
          hint: 'What you thought, beside what it said',
          onPick: () => router.push('/leads/calibration'),
        },
        {
          icon: DownloadIcon,
          title: 'Download the probate list',
          hint: 'A spreadsheet of every probate notice',
          href: '/leads/export/probate',
          onPick: () => undefined,
        },
        ...(fresh > 0
          ? [
              {
                icon: Trash2Icon,
                title: 'Clear the new ones',
                hint: `All ${homes(fresh)}, to start again`,
                apart: true,
                onPick: clear,
              },
            ]
          : []),
      ]}
    />
  );
}
