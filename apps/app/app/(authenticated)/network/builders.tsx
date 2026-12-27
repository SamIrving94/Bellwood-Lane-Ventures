'use client';

import { type Builder, builderDone } from '@/lib/builders';
import { useState } from 'react';
import { Panel } from '../components/page-frame';
import { PersonRow } from '../components/person-row';
import { BuilderPopUp } from './builder-form';

export function Builders({ builders }: { builders: Builder[] }) {
  const [open, setOpen] = useState<{ who: Builder; now: boolean } | null>(null);
  return (
    <>
      <Panel flush>
        <ul>
          {builders.map((b) => (
            <PersonRow
              key={b.id}
              name={b.name}
              line={[b.background, b.areas].filter(Boolean).join('. ')}
              phone={b.phone || null}
              email={b.email}
              onOpen={() => setOpen({ who: b, now: true })}
            >
              <span className="block text-muted-foreground text-sm leading-snug">
                {b.working
                  ? (builderDone(b) ?? 'Nothing done for us yet')
                  : 'Not taking work just now'}
              </span>
            </PersonRow>
          ))}
        </ul>
      </Panel>
      {open && (
        <BuilderPopUp
          key={open.who.id}
          who={open.who}
          open={open.now}
          onClose={() => setOpen((o) => o && { ...o, now: false })}
        />
      )}
    </>
  );
}
