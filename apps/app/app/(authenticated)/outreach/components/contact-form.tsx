'use client';

import { saveContact } from '@/app/actions/contacts/save';
import {
  CONTACT_TYPES,
  type Contact,
  type ContactForm,
  type ContactWrong,
  NO_CONTACT,
  checkContact,
} from '@/lib/contacts';
import { readablePhone } from '@/lib/seller-people';
import { PlusIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { AreaField, SelectField, TextField } from '../../components/form';
import {
  FormPopUp,
  NOT_YET,
  PopUpButton,
  type PopUpState,
} from '../../components/form-pop-up';
import { BAR_BUTTON } from '../../components/seller/button-style';
import { SwitchRow } from '../../components/switch-row';

/** Who somebody is and how to reach them: to add them, or to put it right. */
export function ContactPopUp({
  who,
  ...popUp
}: PopUpState & {
  /** Null for somebody new. */
  who: Contact | null;
}) {
  const [form, setForm] = useState<ContactForm>(
    who
      ? { ...who, phone: who.phone ? readablePhone(who.phone) : '' }
      : NO_CONTACT
  );
  const [wrong, setWrong] = useState<ContactWrong>({});
  const boxes = useRef<HTMLDivElement>(null);

  const box = (name: Exclude<keyof ContactForm, 'contacted'>) => ({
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
      title={who ? who.name : 'Add somebody'}
      hint={who ? undefined : 'An estate agent, a solicitor, an investor.'}
      yes={who ? 'Save' : 'Add them'}
      say={
        who ? 'Saved.' : `${form.name.trim() || form.company.trim()} is added.`
      }
      onSave={() => {
        const problems = checkContact(form);
        setWrong(problems);
        const [first] = Object.keys(problems);
        if (first) {
          boxes.current
            ?.querySelector<HTMLInputElement>(`[name="${first}"]`)
            ?.focus();
          return Promise.resolve(NOT_YET);
        }
        return saveContact(form, who?.id);
      }}
    >
      <div ref={boxes} className="flex flex-col gap-4">
        <TextField label="Name" autoComplete="off" {...box('name')} />
        <SelectField label="What they do" {...box('type')}>
          {CONTACT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.one}
            </option>
          ))}
        </SelectField>
        <TextField label="Firm" autoComplete="off" {...box('company')} />
        <TextField
          label="Phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          {...box('phone')}
        />
        <TextField
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="off"
          {...box('email')}
        />
        <TextField
          label="Where they work"
          autoComplete="off"
          {...box('location')}
        />
        <AreaField label="Notes" {...box('notes')} />
        <div className="overflow-hidden rounded-xl border">
          <SwitchRow
            title="We have been in touch"
            on={form.contacted}
            onChange={(contacted) => setForm((f) => ({ ...f, contacted }))}
          />
        </div>
      </div>
    </FormPopUp>
  );
}

export function AddContact() {
  return (
    <PopUpButton label="Add somebody" icon={PlusIcon} className={BAR_BUTTON}>
      {(popUp) => <ContactPopUp {...popUp} who={null} />}
    </PopUpButton>
  );
}
