'use client';

import { SmartphoneIcon } from 'lucide-react';
import { useConfirm } from '../../components/confirm';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { QUIET_BUTTON } from '../../components/seller/button-style';
import { forgetPushDevice } from './actions';

type Device = { id: string; name: string; about: string };

export function Devices({ devices }: { devices: Device[] }) {
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const remove = async (device: Device) => {
    const yes = await confirm({
      title: `Stop alerts on ${device.name}?`,
      hint: 'You can turn them on again from that device.',
      yes: 'Stop alerts',
      no: 'Keep them',
    });
    if (yes) {
      save(() => forgetPushDevice({ id: device.id }), {
        say: 'Alerts are off there.',
      });
    }
  };
  return (
    <Panel flush>
      <ul>
        {devices.map((d) => (
          <li
            key={d.id}
            className="flex min-h-[4.25rem] items-center gap-4 border-t py-3 pr-3 pl-5 first:border-t-0"
          >
            <SmartphoneIcon
              aria-hidden
              className="size-5 shrink-0 text-muted-foreground"
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-base leading-snug">{d.name}</p>
              <p className="text-muted-foreground text-sm">{d.about}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => remove(d)}
              className={QUIET_BUTTON}
            >
              Remove
              <span className="sr-only"> {d.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
