'use client';

import { saveBuilder } from '@/app/actions/network/builders';
import {
  type Builder,
  type BuilderForm,
  type BuilderWrong,
  NO_BUILDER,
  builderDone,
  checkBuilder,
} from '@/lib/builders';
import { readablePhone } from '@/lib/seller-people';
import { PlusIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { AreaField, TextField } from '../components/form';
import {
  FormPopUp,
  NOT_YET,
  PopUpButton,
  type PopUpState,
} from '../components/form-pop-up';
import { BAR_BUTTON } from '../components/seller/button-style';
import { SwitchRow } from '../components/switch-row';

/** Who a builder is and where they work: to add one, or to put it right. */
export function BuilderPopUp({
  who,
  ...popUp
}: PopUpState & {
  /** Null for somebody new. */
  who: Builder | null;
}) {
  const [form, setForm] = useState<BuilderForm>(
    who
      ? { ...who, phone: who.phone ? readablePhone(who.phone) : '' }
      : NO_BUILDER
  );
  const [working, setWorking] = useState(who?.working ?? true);
  const [wrong, setWrong] = useState<BuilderWrong>({});
  const boxes = useRef<HTMLDivElement>(null);
  const done = who && builderDone(who);

  const box = (name: keyof BuilderForm) => ({
    name,
    value: form[name],
    error: wrong[name],
    onChange: (e: { target: { value: string } }) => {
      const { value } = e.target;
      setForm((f) => ({ ...f, [name]: value }));
      setWrong((w) => ({ ...w, [name]: undefined }));
    },
  });

  return (
    <FormPopUp
      {...popUp}
      title={who ? who.name : 'Add a builder'}
      hint={
        who
          ? done && `${done} for us so far.`
          : 'Somebody who can look round a home for us, or do the work on one.'
      }
      yes={who ? 'Save' : 'Add them'}
      say={who ? 'Saved.' : `${form.name.trim()} is added.`}
      onSave={() => {
        const problems = checkBuilder(form);
        setWrong(problems);
        const [first] = Object.keys(problems);
        if (first) {
          boxes.current
            ?.querySelector<HTMLInputElement>(`[name="${first}"]`)
            ?.focus();
          return Promise.resolve(NOT_YET);
        }
        return saveBuilder(form, working, who?.id);
      }}
    >
      <div ref={boxes} className="flex flex-col gap-4">
        <TextField label="Name" autoComplete="off" {...box('name')} />
        <TextField
          label="What they do"
          hint="Retired builder, roofer, surveyor."
          autoComplete="off"
          {...box('background')}
        />
        <TextField
          label="Email"
          hint="Each viewing is sent here, with a short form to fill in."
          type="email"
          inputMode="email"
          autoComplete="off"
          {...box('email')}
        />
        <TextField
          label="Phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          {...box('phone')}
        />
        <TextField
          label="Where they work"
          hint="SE15, SE22. Or SE for all of it."
          autoComplete="off"
          autoCapitalize="characters"
          {...box('areas')}
        />
        <AreaField label="Notes" {...box('notes')} />
        <div className="overflow-hidden rounded-xl border">
          <SwitchRow
            title="Taking work now"
            hint="Off, and you are not offered them for a viewing."
            on={working}
            onChange={setWorking}
          />
        </div>
      </div>
    </FormPopUp>
  );
}

export function AddBuilder() {
  return (
    <PopUpButton label="Add a builder" icon={PlusIcon} className={BAR_BUTTON}>
      {(popUp) => <BuilderPopUp {...popUp} who={null} />}
    </PopUpButton>
  );
}
