'use client';

import { useState } from 'react';
import { AreaField } from '../components/form';
import { Panel, Section } from '../components/page-frame';
import { Prose } from '../components/prose';
import { SaveBar } from '../components/save-bar';
import { useSave } from '../components/saving';
import { QUIET_BUTTON, buttonStyle } from '../components/seller/button-style';
import { savePlan } from './actions';

/** The plan, to read. "Change the words" turns it into a box to type in. */
export function Plan({
  markdown,
  at,
  changed,
}: {
  markdown: string;
  /** When it was last changed, which the save checks nobody has done since. */
  at: string | null;
  /** That in words: "Sam changed it yesterday." */
  changed: string;
}) {
  const [text, setText] = useState(markdown);
  const [saved, setSaved] = useState({ text: markdown, at });
  const [writing, setWriting] = useState(false);
  const { busy, save } = useSave();

  return (
    <Section
      title="The plan"
      intro={changed}
      side={
        <button
          type="button"
          onClick={() => setWriting((w) => !w)}
          className={QUIET_BUTTON}
        >
          {writing ? 'Read it' : 'Change the words'}
        </button>
      }
    >
      <Panel className={writing ? undefined : 'px-5 py-7 md:px-9 md:py-9'}>
        {writing ? (
          <AreaField
            label="The plan"
            hint="Start a line with ## for a heading, or - for a bullet. Put ** on both sides of a word to make it bold."
            rows={20}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        ) : (
          <Prose>{text}</Prose>
        )}
      </Panel>
      {text !== saved.text && (
        <SaveBar words="Not saved yet.">
          <button
            type="button"
            disabled={busy}
            onClick={() => setText(saved.text)}
            className={`${buttonStyle(false)} px-4 sm:flex-none`}
          >
            Undo my changes
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              save(() => savePlan(text, saved.at), {
                after: (answer) => {
                  setSaved({ text, at: answer.at });
                  setWriting(false);
                },
              })
            }
            className={`${buttonStyle(true)} px-6 sm:flex-none`}
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </SaveBar>
      )}
    </Section>
  );
}
