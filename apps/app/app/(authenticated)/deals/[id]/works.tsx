'use client';

import {
  addWorkOrder,
  createWorksProject,
  updateWorkOrder,
  updateWorksProject,
} from '@/app/actions/works/works';
import { penceFrom, pounds, poundsOr, poundsText } from '@/lib/money';
import type { WorkOrderStatus } from '@repo/database/generated/client';
import { cn } from '@repo/design-system/lib/utils';
import { CheckIcon, ChevronRightIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { MoneyField, SelectField, TextField } from '../../components/form';
import {
  FormPopUp,
  PopUpButton,
  type PopUpState,
} from '../../components/form-pop-up';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';

/** The building work, once the home is ours: a budget and a list of jobs. */

export type Job = {
  id: string;
  title: string;
  trade: string | null;
  who: string | null;
  quotedPence: number | null;
  spentPence: number | null;
  status: WorkOrderStatus;
  /** "4 Jan". */
  due: string | null;
  late: boolean;
};

export type Project = {
  id: string;
  finished: boolean;
  budgetPence: number | null;
  /** "30 Apr". */
  finishBy: string | null;
  jobs: Job[];
};

const JOB_WORDS: Record<WorkOrderStatus, string> = {
  planned: 'To do',
  quoted: 'Got a price',
  in_progress: 'Under way',
  done: 'Done',
  paid: 'Paid',
};

function StartWorks({ dealId, ...popUp }: PopUpState & { dealId: string }) {
  const [budget, setBudget] = useState('');
  const [finish, setFinish] = useState('');
  return (
    <FormPopUp
      {...popUp}
      title="Start the building work"
      yes="Start"
      say="Ready. Add the first job."
      onSave={() =>
        createWorksProject(dealId, {
          budgetPence: penceFrom(budget),
          targetEndAt: finish || null,
        })
      }
    >
      <MoneyField
        label="What can we spend?"
        value={budget}
        onChange={setBudget}
      />
      <TextField
        label="When should it be done?"
        type="date"
        value={finish}
        onChange={(e) => setFinish(e.target.value)}
      />
    </FormPopUp>
  );
}

function AddJob({
  projectId,
  partners,
  ...popUp
}: PopUpState & {
  projectId: string;
  partners: { id: string; name: string }[];
}) {
  const [title, setTitle] = useState('');
  const [trade, setTrade] = useState('');
  const [partnerId, setPartnerId] = useState('');
  const [name, setName] = useState('');
  const [quote, setQuote] = useState('');
  const [due, setDue] = useState('');
  return (
    <FormPopUp
      {...popUp}
      title="Add a job"
      yes="Add it"
      say="Added."
      ready={Boolean(title.trim())}
      onSave={() =>
        addWorkOrder(projectId, {
          title: title.trim(),
          trade: trade.trim() || null,
          partnerId: partnerId || null,
          contractorName: partnerId ? null : name.trim() || null,
          quotedPence: penceFrom(quote),
          dueAt: due || null,
        })
      }
    >
      <TextField
        label="What needs doing?"
        hint="For example: rewire the ground floor."
        autoComplete="off"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextField
        label="Trade"
        hint="Electrics, roof, kitchen."
        autoComplete="off"
        value={trade}
        onChange={(e) => setTrade(e.target.value)}
      />
      <SelectField
        label="Who is doing it?"
        value={partnerId}
        onChange={(e) => setPartnerId(e.target.value)}
      >
        <option value="">Somebody else</option>
        {partners.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </SelectField>
      {!partnerId && (
        <TextField
          label="Their name"
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <MoneyField label="Their price" value={quote} onChange={setQuote} />
        <TextField
          label="Done by"
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
        />
      </div>
    </FormPopUp>
  );
}

function ChangeJob({ job, ...popUp }: PopUpState & { job: Job }) {
  const [status, setStatus] = useState(job.status);
  const [spent, setSpent] = useState(poundsText(job.spentPence));
  return (
    <FormPopUp
      {...popUp}
      title={job.title}
      hint={
        job.quotedPence === null
          ? undefined
          : `The price was ${pounds(job.quotedPence)}.`
      }
      onSave={() =>
        updateWorkOrder(job.id, { status, actualPence: penceFrom(spent) })
      }
    >
      <SelectField
        label="Where is it up to?"
        value={status}
        onChange={(e) => setStatus(e.target.value as WorkOrderStatus)}
      >
        {Object.entries(JOB_WORDS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      <MoneyField label="What it cost" value={spent} onChange={setSpent} />
    </FormPopUp>
  );
}

function JobRow({ job }: { job: Job }) {
  const finished = job.status === 'done' || job.status === 'paid';
  const small = [
    job.who ?? 'Nobody picked yet',
    job.trade,
    !finished &&
      job.due &&
      (job.late ? `was due ${job.due}` : `due ${job.due}`),
  ].filter(Boolean);
  return (
    <li>
      <PopUpButton
        className="-mx-2 flex min-h-14 w-[calc(100%+--spacing(4))] items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-accent/60 active:bg-accent"
        label={
          <>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-base leading-snug">
                {job.title}
              </span>
              <span
                className={cn(
                  'block text-sm leading-snug',
                  job.late
                    ? 'font-medium text-warn-ink'
                    : 'text-muted-foreground'
                )}
              >
                {small.join(' · ')}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-medium text-base leading-snug">
                {JOB_WORDS[job.status]}
              </span>
              <span className="block text-muted-foreground text-sm tabular-nums leading-snug">
                {poundsOr(job.spentPence ?? job.quotedPence, 'No price')}
              </span>
            </span>
            <ChevronRightIcon
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
          </>
        }
      >
        {(popUp) => <ChangeJob {...popUp} job={job} />}
      </PopUpButton>
    </li>
  );
}

function Budget({ project }: { project: Project }) {
  const spent = project.jobs.reduce((sum, j) => sum + (j.spentPence ?? 0), 0);
  const { budgetPence: budget } = project;
  const over = budget !== null && spent > budget;
  return (
    <div className="mb-4">
      <p className="text-base">
        <span className="font-semibold text-xl tabular-nums">
          {pounds(spent)}
        </span>{' '}
        spent
        {budget !== null && ` of ${pounds(budget)}`}
        {project.finishBy && `. To finish by ${project.finishBy}`}
      </p>
      {budget !== null && budget > 0 && (
        <span
          aria-hidden
          className="mt-2 block h-2 overflow-hidden rounded-full bg-foreground/10"
        >
          <span
            style={{ width: `${Math.min(100, (spent / budget) * 100)}%` }}
            className={cn(
              'block h-full rounded-full',
              over ? 'bg-bad' : 'bg-primary'
            )}
          />
        </span>
      )}
      {over && budget !== null && (
        <p className="mt-1.5 font-medium text-bad-ink text-sm">
          {pounds(spent - budget)} over
        </p>
      )}
    </div>
  );
}

export function Works({
  dealId,
  project,
  partners,
}: {
  dealId: string;
  project: Project | null;
  partners: { id: string; name: string }[];
}) {
  const { busy, save } = useSave();
  if (!project) {
    return (
      <>
        <p className="mb-4 text-base text-muted-foreground">
          Set a budget, then list the jobs.
        </p>
        <PopUpButton label="Start the building work" icon={PlusIcon}>
          {(popUp) => <StartWorks {...popUp} dealId={dealId} />}
        </PopUpButton>
      </>
    );
  }
  return (
    <>
      <Budget project={project} />
      {project.jobs.length > 0 && (
        <ul className="mb-4 divide-y border-y">
          {project.jobs.map((job) => (
            <JobRow key={job.id} job={job} />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <PopUpButton label="Add a job" icon={PlusIcon}>
          {(popUp) => (
            <AddJob {...popUp} projectId={project.id} partners={partners} />
          )}
        </PopUpButton>
        {!project.finished && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              save(
                () => updateWorksProject(project.id, { status: 'complete' }),
                { say: 'All finished. Put the final cost in under Money.' }
              )
            }
            className={`${buttonStyle(false)} flex-none px-4`}
          >
            <CheckIcon aria-hidden className="size-[1.125rem]" />
            All finished
          </button>
        )}
      </div>
    </>
  );
}
