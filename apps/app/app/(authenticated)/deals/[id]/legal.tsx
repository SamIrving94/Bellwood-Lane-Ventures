'use client';

import {
  saveSolicitor,
  seedLegalSteps,
  sendSolicitorChaser,
  toggleLegalStep,
} from '@/app/actions/legal/steps';
import type { LegalStepView } from '@/lib/legal-words';
import { readablePhone } from '@/lib/seller-people';
import { ukPast } from '@/lib/uk-time';
import { cn } from '@repo/design-system/lib/utils';
import { CheckIcon, MailIcon } from 'lucide-react';
import { useState } from 'react';
import { AreaField, TextField } from '../../components/form';
import {
  FormPopUp,
  PopUpButton,
  type PopUpState,
} from '../../components/form-pop-up';
import { useSave } from '../../components/saving';
import {
  QUIET_BUTTON,
  buttonStyle,
} from '../../components/seller/button-style';

/**
 * The legal work, as a list to tick off. When a step runs late, a job writes
 * an email to chase our solicitor and leaves it here: a person reads it and
 * sends it.
 */

export type Solicitor = {
  solicitorFirm: string | null;
  solicitorName: string | null;
  solicitorEmail: string | null;
  solicitorPhone: string | null;
  solicitorRef: string | null;
};

const NOT_DIALLED = /[^\d+]/g;

export type Chaser = { actionId: string; subject: string; body: string };

function SolicitorForm({
  dealId,
  saved,
  ...popUp
}: PopUpState & { dealId: string; saved: Solicitor }) {
  const [f, setF] = useState({
    solicitorFirm: saved.solicitorFirm ?? '',
    solicitorName: saved.solicitorName ?? '',
    solicitorEmail: saved.solicitorEmail ?? '',
    solicitorPhone: saved.solicitorPhone ?? '',
    solicitorRef: saved.solicitorRef ?? '',
  });
  const box = (key: keyof typeof f) => ({
    value: f[key],
    autoComplete: 'off',
    onChange: (e: { target: { value: string } }) =>
      setF((was) => ({ ...was, [key]: e.target.value })),
  });
  return (
    <FormPopUp
      {...popUp}
      title="Our solicitor"
      hint="For this home only."
      onSave={() =>
        saveSolicitor(dealId, {
          solicitorFirm: f.solicitorFirm || null,
          solicitorName: f.solicitorName || null,
          solicitorEmail: f.solicitorEmail || null,
          solicitorPhone: f.solicitorPhone || null,
          solicitorRef: f.solicitorRef || null,
        })
      }
    >
      <TextField label="Firm" {...box('solicitorFirm')} />
      <TextField label="Who you speak to" {...box('solicitorName')} />
      <TextField
        label="Email"
        type="email"
        autoCapitalize="none"
        {...box('solicitorEmail')}
      />
      <TextField label="Phone" type="tel" {...box('solicitorPhone')} />
      <TextField
        label="Their reference"
        hint="They ask for it when you ring."
        {...box('solicitorRef')}
      />
    </FormPopUp>
  );
}

function ChaserForm({
  dealId,
  chaser,
  to,
  ...popUp
}: PopUpState & { dealId: string; chaser: Chaser; to: string | null }) {
  const [subject, setSubject] = useState(chaser.subject);
  const [body, setBody] = useState(chaser.body);
  return (
    <FormPopUp
      {...popUp}
      title="Chase our solicitor"
      hint={
        to ? `Goes to ${to}.` : 'Add our solicitor’s email first, then send it.'
      }
      yes="Send it"
      say="Sent."
      ready={Boolean(to && subject.trim() && body.trim())}
      onSave={() =>
        sendSolicitorChaser(dealId, {
          subject,
          body,
          actionId: chaser.actionId,
        })
      }
    >
      <TextField
        label="Subject"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
      />
      <AreaField
        label="Email"
        rows={8}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
    </FormPopUp>
  );
}

function StepRow({ step }: { step: LegalStepView }) {
  const { busy, save } = useSave();
  // Ticked the moment it is tapped, and put back if the save fails.
  const [tapped, setTapped] = useState<boolean | null>(null);
  if (tapped === step.done) {
    setTapped(null);
  }
  const done = tapped ?? step.done;
  const small = [
    done && step.doneAt && ukPast(new Date(step.doneAt)),
    !done &&
      step.daysLate > 0 &&
      `${step.daysLate} day${step.daysLate === 1 ? '' : 's'} late`,
    step.notes,
  ].filter(Boolean);
  const toggle = async () => {
    setTapped(!done);
    const ok = await save(() => toggleLegalStep(step.id), { say: null });
    if (!ok) {
      setTapped(null);
    }
  };
  return (
    <li>
      <label
        className={cn(
          '-mx-2 flex min-h-12 cursor-pointer items-center gap-3.5 rounded-xl px-2 py-2 hover:bg-accent/60 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/40',
          busy && 'cursor-default'
        )}
      >
        <input
          type="checkbox"
          checked={done}
          onChange={toggle}
          className="sr-only"
        />
        <span
          aria-hidden
          className={cn(
            'flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
            done
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-input bg-card'
          )}
        >
          {done && <CheckIcon className="size-4 stroke-3" />}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'block text-base leading-snug',
              done && 'text-muted-foreground'
            )}
          >
            {step.title}
          </span>
          {small.length > 0 && (
            <span
              className={cn(
                'block text-sm leading-snug',
                !done && step.daysLate > 0
                  ? 'font-medium text-warn-ink'
                  : 'text-muted-foreground'
              )}
            >
              {small.join(' · ')}
            </span>
          )}
        </span>
      </label>
    </li>
  );
}

export function Legal({
  dealId,
  steps,
  solicitor,
  chaser,
}: {
  dealId: string;
  steps: LegalStepView[];
  solicitor: Solicitor;
  chaser: Chaser | null;
}) {
  const { busy, save } = useSave();
  const known = Boolean(solicitor.solicitorFirm || solicitor.solicitorEmail);
  return (
    <>
      {chaser && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-warn-line bg-warn-soft py-3 pr-3 pl-4">
          <p className="min-w-[min(100%,12rem)] flex-1 text-base leading-snug">
            <span className="font-semibold">A step is late.</span> An email to
            chase our solicitor is ready.
          </p>
          <PopUpButton label="Read and send" icon={MailIcon} main>
            {(popUp) => (
              <ChaserForm
                {...popUp}
                dealId={dealId}
                chaser={chaser}
                to={solicitor.solicitorEmail}
              />
            )}
          </PopUpButton>
        </div>
      )}
      <div className="mb-2 flex items-start gap-3">
        <div className="min-w-0 flex-1 text-base">
          <h3 className="font-semibold">Our solicitor</h3>
          {known ? (
            <p className="[overflow-wrap:anywhere]">
              {[solicitor.solicitorName, solicitor.solicitorFirm]
                .filter(Boolean)
                .join(', ')}
              {solicitor.solicitorRef && (
                <span className="text-muted-foreground">
                  {' · '}ref {solicitor.solicitorRef}
                </span>
              )}
            </p>
          ) : (
            <p className="text-muted-foreground">Not added yet</p>
          )}
          <p className="flex flex-wrap gap-x-5 font-medium [overflow-wrap:anywhere]">
            {solicitor.solicitorPhone && (
              <a
                href={`tel:${solicitor.solicitorPhone.replace(NOT_DIALLED, '')}`}
                className="py-1.5 text-link tabular-nums hover:underline"
              >
                {readablePhone(solicitor.solicitorPhone)}
              </a>
            )}
            {solicitor.solicitorEmail && (
              <a
                href={`mailto:${solicitor.solicitorEmail}`}
                className="py-1.5 text-link hover:underline"
              >
                {solicitor.solicitorEmail}
              </a>
            )}
          </p>
        </div>
        <PopUpButton label={known ? 'Change' : 'Add'} className={QUIET_BUTTON}>
          {(popUp) => (
            <SolicitorForm {...popUp} dealId={dealId} saved={solicitor} />
          )}
        </PopUpButton>
      </div>
      {steps.length > 0 ? (
        <ul>
          {steps.map((s) => (
            <StepRow key={s.id} step={s} />
          ))}
        </ul>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            save(() => seedLegalSteps(dealId), { say: 'The list is ready.' })
          }
          className={`${buttonStyle(false)} mt-2 flex-none px-4`}
        >
          Start the legal list now
        </button>
      )}
    </>
  );
}
