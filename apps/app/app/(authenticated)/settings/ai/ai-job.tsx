'use client';

import { type RouteInput, saveRoute } from '@/app/actions/ai-routing/update';
import { useState } from 'react';
import { FoldRow } from '../../components/fold-row';
import { TextField } from '../../components/form';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';

/**
 * Models checked on openrouter.ai, September 2026. The first two are the ones
 * Kept uses unless told otherwise. The rest are cheap ones worth trying beside
 * them. A job that looks at photos needs one that can see: Claude, Kimi K2.6,
 * Llama 4 Maverick or MiniMax M3.
 */
const MODELS = [
  'anthropic/claude-sonnet-4.5',
  'anthropic/claude-haiku-4.5',
  'qwen/qwen3-235b-a22b-2507',
  'qwen/qwen3.8-27b',
  'deepseek/deepseek-v4-flash',
  'z-ai/glm-5.2',
  'moonshotai/kimi-k2.6',
  'minimax/minimax-m3',
  'meta-llama/llama-4-maverick',
];
const LIST = 'ai-models';

export const ModelList = () => (
  <datalist id={LIST}>
    {MODELS.map((m) => (
      <option key={m} value={m} />
    ))}
  </datalist>
);

export type Job = {
  feature: string;
  name: string;
  /** "Claude Haiku 4.5. 120 times, $1.20" */
  status: string;
  /** Something did not work this week. */
  trouble: string | null;
  route: RouteInput;
};

export function AiJob({ job }: { job: Job }) {
  const { busy, save } = useSave();
  const [model, setModel] = useState(job.route.model ?? '');
  const [beside, setBeside] = useState(job.route.shadowModel ?? '');
  const [secret, setSecret] = useState(!!job.route.piiSafe);
  const changed =
    model.trim() !== (job.route.model ?? '') ||
    beside.trim() !== (job.route.shadowModel ?? '') ||
    secret !== !!job.route.piiSafe;

  return (
    <FoldRow
      title={job.name}
      look={changed || !!job.trouble}
      status={changed ? 'Not saved yet' : (job.trouble ?? job.status)}
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          save(
            () =>
              saveRoute(job.feature, {
                model,
                shadowModel: beside,
                shadowSampleRate: job.route.shadowSampleRate,
                piiSafe: secret,
              }),
            { say: 'Saved. It counts within a minute.' }
          );
        }}
      >
        {job.trouble && <p className="text-muted-foreground">{job.status}</p>}
        <TextField
          label="Which AI does it"
          hint="Leave it empty for the one we normally use."
          list={LIST}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={model}
          onChange={(e) => setModel(e.target.value)}
        />
        <TextField
          label="Try another one beside it"
          hint="It does the same work quietly, so you can see what it would cost. Nobody ever sees what it writes."
          list={LIST}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={beside}
          onChange={(e) => setBeside(e.target.value)}
        />
        <label className="flex cursor-pointer items-center gap-4">
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-sm">
              It sees sellers’ names or addresses
            </span>
            <span className="mt-0.5 block text-muted-foreground text-sm">
              Then only companies that keep nothing and learn nothing from it
              may do it.
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={secret}
            onChange={(e) => setSecret(e.target.checked)}
            className="switch"
          />
        </label>
        {changed && (
          <div className="flex animate-appear flex-wrap gap-2">
            <button type="submit" disabled={busy} className={buttonStyle(true)}>
              {busy ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setModel(job.route.model ?? '');
                setBeside(job.route.shadowModel ?? '');
                setSecret(!!job.route.piiSafe);
              }}
              className={buttonStyle(false)}
            >
              Leave it as it was
            </button>
          </div>
        )}
      </form>
    </FoldRow>
  );
}
