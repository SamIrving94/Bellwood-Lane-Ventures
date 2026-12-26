import {
  Bone,
  Loading,
  RowBones,
} from '../../../(authenticated)/components/shell/bones';

/** No bar of its own, because a marketer's frame has nothing to put in one. */
const ReportLoading = () => (
  <>
    <Loading />
    <div aria-hidden className="in-data-plain:hidden h-14 shrink-0" />
    <div className="mx-auto w-full max-w-7xl animate-late px-4 in-data-plain:pt-6 pt-2 md:px-8">
      <Bone className="h-9 w-56" />
      <Bone className="mt-3 mb-8 h-4 w-72 max-w-full" />
      <RowBones rows={5} />
    </div>
  </>
);

export default ReportLoading;
