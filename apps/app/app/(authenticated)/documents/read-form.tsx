'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { FilePick, fileProblem } from '../components/file-pick';
import { SelectField } from '../components/form';
import { longJob } from '../components/long-job';
import { Panel } from '../components/page-frame';
import { buttonStyle } from '../components/seller/button-style';

const reader = longJob<{ id: string }>(
  '/api/documents/read',
  'We lost touch with it. Try again in a minute.'
);

/** Keep the most the same as the route checks (api/documents/read). */
const PDF = { ends: /\.pdf$/i, what: 'a PDF', mostMb: 4 };
const HERE = '/documents';
const LONG_MS = 20_000;

/** Choose a grant, say whose it is if you know, and have it read. */
export function ReadForm({
  sellers,
}: { sellers: [id: string, name: string][] }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dealId, setDealId] = useState('');
  const reading = reader.useOut();

  const pick = (picked: File) => {
    const wrong = fileProblem(picked, PDF);
    setProblem(wrong);
    setFile(wrong ? null : picked);
  };

  const read = async (pdf: File) => {
    const form = new FormData();
    form.set('file', pdf);
    form.set('dealId', dealId);
    const done = await reader.send(form);
    if (!done) {
      return;
    }
    const url = `${HERE}/${done.id}`;
    if (window.location.pathname === HERE) {
      router.push(url);
      return;
    }
    toast('The grant has been read.', {
      duration: LONG_MS,
      action: { label: 'See it', onClick: () => router.push(url) },
    });
  };

  return (
    <Panel className="flex flex-col gap-4">
      <FilePick
        label="Choose a PDF"
        hint="A grant of probate or letters of administration, up to 4 MB."
        accept="application/pdf,.pdf"
        file={file}
        disabled={reading}
        onPick={pick}
      />
      {problem && (
        <p role="alert" className="font-medium text-bad-ink text-base">
          {problem}
        </p>
      )}
      {(file || reading) && (
        <>
          {sellers.length > 0 && (
            <SelectField
              label="Which seller is it for?"
              hint="It will show on their Details page."
              value={dealId}
              disabled={reading}
              onChange={(e) => setDealId(e.target.value)}
              className="max-w-md"
            >
              <option value="">Not one of these</option>
              {sellers.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </SelectField>
          )}
          <button
            type="button"
            onClick={() => file && read(file)}
            aria-busy={reading}
            className={`${buttonStyle(true)} px-5 sm:self-start`}
          >
            {reading ? 'Reading it…' : 'Read it'}
          </button>
          {reading && (
            <p role="status" className="text-muted-foreground text-sm">
              This takes about twenty seconds. You can leave this page, and we
              will tell you when it is ready.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
