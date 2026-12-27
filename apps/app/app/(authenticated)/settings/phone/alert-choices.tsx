'use client';

import { useState } from 'react';
import { tryingAgain } from '../../components/notice';
import { Panel } from '../../components/page-frame';
import { sayNotSaved, tried } from '../../components/saving';
import { SwitchRow } from '../../components/switch-row';
import { saveAlertChoices } from './actions';

/**
 * What buzzes YOUR phone. Each founder chooses for themselves: Ant can keep
 * texts on and emails off without changing Sam's. Saved as you tap.
 */
export function AlertChoices({
  choices,
  off,
}: {
  choices: { kind: string; label: string }[];
  off: string[];
}) {
  const [now, setNow] = useState(off);
  const flip = async (kind: string, on: boolean) => {
    const put = (list: string[], buzz: boolean) =>
      buzz ? list.filter((k) => k !== kind) : [...list, kind];
    const next = put(now, on);
    setNow(next);
    tryingAgain(kind);
    const r = await tried(() => saveAlertChoices(next));
    if (!r.ok) {
      // Only this one goes back: another may have been tapped since.
      setNow((was) => put(was, !on));
      sayNotSaved(r, () => flip(kind, on), kind);
    }
  };
  return (
    <Panel flush>
      {choices.map((c) => (
        <SwitchRow
          key={c.kind}
          title={c.label}
          on={!now.includes(c.kind)}
          onChange={(on) => flip(c.kind, on)}
        />
      ))}
    </Panel>
  );
}
