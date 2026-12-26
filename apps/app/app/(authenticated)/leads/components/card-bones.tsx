import { Bone, Loading } from '../../components/shell/bones';

/** The Scout list on its way: the same shapes, in the same places. */
export function CardBones() {
  return (
    <div className="@container animate-late">
      <Loading />
      <div className="-mt-2 flex h-11 items-center gap-6 border-b px-1">
        <Bone className="h-4 w-14" />
        <Bone className="h-4 w-20" />
        <Bone className="h-4 w-20" />
      </div>
      <Bone className="mt-6 h-5 w-24" />
      <ul className="mt-3 grid @min-[46rem]:grid-cols-2 @min-[46rem]:gap-4 gap-3">
        {['a', 'b', 'c', 'd'].map((key) => (
          <li key={key} className="rounded-2xl border bg-card p-4 shadow-xs">
            <div className="flex gap-3.5">
              <Bone className="size-[5.5rem] shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2.5 pt-1">
                <Bone className="h-5 w-28" />
                <Bone className="h-4 w-4/5" />
                <Bone className="h-3.5 w-3/5" />
              </div>
            </div>
            <Bone className="mt-4 h-4 w-11/12" />
            <Bone className="mt-6 h-11 rounded-xl" />
          </li>
        ))}
      </ul>
    </div>
  );
}
