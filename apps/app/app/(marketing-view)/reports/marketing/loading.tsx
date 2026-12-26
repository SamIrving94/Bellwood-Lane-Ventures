import { cn } from '@repo/design-system/lib/utils';
import {
  UNDER_THE_HEADING,
  pageColumn,
} from '../../../(authenticated)/components/page-frame';
import {
  Bone,
  Loading,
  RowBones,
} from '../../../(authenticated)/components/shell/bones';

/** A founder's phone has a bar over the page. A marketer's frame has its own. */
const ReportLoading = () => (
  <>
    <Loading />
    <div
      aria-hidden
      className="in-data-plain:hidden h-[calc(3.5rem+var(--safe-top))] shrink-0 md:hidden"
    />
    <div className={cn(pageColumn('wide'), 'animate-late')}>
      <div className={UNDER_THE_HEADING}>
        <Bone className="my-0.5 h-8 w-64 max-w-full md:my-1.5 md:h-9" />
        <Bone className="mt-3 mb-1 h-4 w-80 max-w-[85%]" />
      </div>
      <RowBones rows={5} />
    </div>
  </>
);

export default ReportLoading;
