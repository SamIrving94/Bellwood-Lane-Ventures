import {
  Bone,
  Loading,
  TabBones,
  WordBone,
} from '../../components/shell/bones';
import { Late } from '../../components/shell/late';

const CARDS = ['a', 'b', 'c', 'd'];
const GRID = 'grid @min-[46rem]:grid-cols-2 @min-[46rem]:gap-4 gap-3';
const CARD = 'rounded-2xl border bg-card p-4 shadow-xs';

/** The homes the scout found, on their way: the same shapes and places. */
export const HomeCardBones = () => (
  <>
    <Loading />
    <Late className="flex flex-col gap-6">
      <TabBones />
      <div className="@container flex flex-col gap-7">
        <Bone className="h-12 w-60 rounded-xl" />
        <div className="flex flex-col gap-3">
          <p className="text-lg">
            <WordBone className="w-24" />
          </p>
          <ul className={GRID}>
            {CARDS.map((key) => (
              <li key={key} className={CARD}>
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
      </div>
    </Late>
  </>
);

/** Auction lots, which have no photo. */
export const LotCardBones = () => (
  <>
    <Loading />
    <Late className="flex flex-col gap-6">
      <TabBones />
      <div className="@container">
        <ul className={GRID}>
          {CARDS.map((key) => (
            <li key={key} className={CARD}>
              <div className="space-y-2.5">
                <Bone className="h-5 w-2/5" />
                <Bone className="h-4 w-3/5" />
                <Bone className="h-3.5 w-1/4" />
                <Bone className="h-3.5 w-1/2" />
              </div>
              <Bone className="mt-5 h-4 w-11/12" />
              <Bone className="mt-5 h-11 rounded-xl" />
            </li>
          ))}
        </ul>
      </div>
    </Late>
  </>
);
