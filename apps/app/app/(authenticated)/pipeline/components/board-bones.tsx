import { STAGES } from '@/lib/pipeline-stages';
import { Bone, RowBones, WordBone } from '../../components/shell/bones';
import { Late } from '../../components/shell/late';

/** The board's grey shapes: six tiles and a list, or six columns. */
export function BoardBones() {
  return (
    <Late className="flex min-h-0 flex-1 flex-col gap-5">
      <div className="grid board:hidden grid-cols-3 gap-2">
        {STAGES.map((s) => (
          <Bone key={s.key} className="h-[4.125rem] rounded-xl" />
        ))}
      </div>
      <div className="board:hidden">
        <p className="px-1 pb-2.5 text-lg">
          <WordBone className="w-32" />
        </p>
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
              <Bone key={n} className="h-24 rounded-xl" />
            ))}
          </div>
        ))}
      </div>
    </Late>
  );
}
