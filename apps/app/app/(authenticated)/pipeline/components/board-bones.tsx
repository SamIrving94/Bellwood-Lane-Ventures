import { STAGES } from '@/lib/pipeline-stages';
import { Bone, RowBones } from '../../components/shell/bones';

/** The board's grey shapes: six tiles and a list, or six columns. */
export function BoardBones() {
  return (
    <div className="flex min-h-0 flex-1 animate-late flex-col gap-5">
      <div className="grid board:hidden grid-cols-3 gap-2">
        {STAGES.map((s) => (
          <Bone key={s.key} className="h-[4.125rem] rounded-xl" />
        ))}
      </div>
      <div className="board:hidden">
        <RowBones />
      </div>
      <div className="board:grid hidden min-h-0 flex-1 grid-cols-6 gap-2">
        {STAGES.map((s, i) => (
          <div
            key={s.key}
            className="flex flex-col gap-1.5 rounded-2xl bg-well p-1.5"
          >
            <p className="px-[0.8125rem] pt-1.5 pb-2.5 font-semibold text-base">
              {s.label}
              <span className="block font-normal text-muted-foreground text-sm leading-snug">
                {s.hint}
              </span>
            </p>
            {Array.from({ length: Math.max(0, 4 - i) }, (_, n) => (
              <Bone
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed shapes
                key={n}
                className="h-24 rounded-xl"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
