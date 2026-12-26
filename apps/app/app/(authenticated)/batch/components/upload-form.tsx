'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { FilePick, fileProblem } from '../../components/file-pick';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { uploadBatch } from '../actions/upload';

/**
 * Keep the most the same as `uploadBatch` checks. It is checked here first,
 * because Next and Vercel turn a bigger file away before the action can say
 * why (next.config.ts).
 */
const SHEET = { ends: /\.xlsx?$/i, what: 'an Excel spreadsheet', mostMb: 4 };

export function UploadForm() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { busy, save } = useSave();

  const pick = (picked: File) => {
    const wrong = fileProblem(picked, SHEET);
    setProblem(wrong);
    setFile(wrong ? null : picked);
  };

  const send = () => {
    if (!file) {
      return;
    }
    const form = new FormData();
    form.set('file', file);
    save(() => uploadBatch(form), {
      say: null,
      after: ({ batchId, warnings }) => {
        if (warnings.length > 0) {
          toast(
            warnings.length === 1
              ? 'One price on the sheet could not be right, so it is left out.'
              : `${warnings.length} prices on the sheet could not be right, so they are left out.`
          );
        }
        router.push(`/batch/${batchId}`);
      },
    });
  };

  return (
    <Panel className="flex flex-col gap-3">
      <FilePick
        label="Choose a spreadsheet"
        hint="Excel, up to 4 MB. It needs a column called “Opportunity Name” with the address and the postcode."
        accept=".xls,.xlsx"
        file={file}
        disabled={busy}
        onPick={pick}
      />
      {problem && (
        <p role="alert" className="font-medium text-bad-ink text-base">
          {problem}
        </p>
      )}
      {file && (
        <button
          type="button"
          onClick={send}
          aria-busy={busy}
          className={`${buttonStyle(true)} px-5 sm:self-start`}
        >
          {busy ? 'Reading it…' : 'Read this list'}
        </button>
      )}
    </Panel>
  );
}
