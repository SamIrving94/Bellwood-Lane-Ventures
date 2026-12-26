'use client';

import { cn } from '@repo/design-system/lib/utils';
import { FileIcon, UploadIcon } from 'lucide-react';
import { useState } from 'react';

const MB = 1024 * 1024;

const sizeWords = (bytes: number) =>
  bytes < MB
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / MB).toFixed(1)} MB`;

/** What is wrong with a file, before anybody waits for it to go up. */
export function fileProblem(
  file: File,
  { ends, what, mostMb }: { ends: RegExp; what: string; mostMb: number }
): string | null {
  if (!ends.test(file.name)) {
    return `That is not ${what}. Choose a different file.`;
  }
  return file.size > mostMb * MB
    ? `That file is ${sizeWords(file.size)}, and the most is ${mostMb} MB.`
    : null;
}

/** Choose a file, or drop one on it. */
export function FilePick({
  label,
  hint,
  accept,
  file,
  disabled = false,
  onPick,
}: {
  /** "Choose a spreadsheet". */
  label: string;
  hint: string;
  accept: string;
  file: File | null;
  disabled?: boolean;
  onPick: (file: File) => void;
}) {
  const [over, setOver] = useState(false);
  const Icon = file ? FileIcon : UploadIcon;
  const take = (files: FileList | null) => {
    setOver(false);
    if (files?.[0] && !disabled) {
      onPick(files[0]);
    }
  };
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        take(e.dataTransfer.files);
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-input border-dashed bg-background px-5 py-7 text-center transition-colors hover:bg-accent/50 has-focus-visible:outline-2 has-focus-visible:outline-ring has-focus-visible:outline-offset-2',
        over && 'border-primary bg-accent',
        disabled && 'pointer-events-none opacity-60'
      )}
    >
      <Icon aria-hidden className="mb-1 size-6 text-muted-foreground" />
      <span className="font-semibold text-base text-link [overflow-wrap:anywhere]">
        {file ? file.name : label}
      </span>
      <span className="max-w-md text-muted-foreground text-sm">
        {file ? `${sizeWords(file.size)}. Choose a different one` : hint}
      </span>
      <input
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={(e) => {
          take(e.target.files);
          // So the same file can be chosen again after it is put right.
          e.target.value = '';
        }}
        className="sr-only"
      />
    </label>
  );
}
