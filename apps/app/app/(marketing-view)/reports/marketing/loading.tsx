import {
  HEADING,
  INTRO as UNDER_IT,
  UNDER_THE_HEADING,
  pageColumn,
} from '../../../(authenticated)/components/page-frame';
import {
  Loading,
  SectionBones,
  TabBones,
  WordBone,
} from '../../../(authenticated)/components/shell/bones';
import { Late } from '../../../(authenticated)/components/shell/late';
import { INTRO, TITLE } from './words';

/**
 * A founder's phone has a bar over the page, and a founder's page says who
 * else can see it. A marketer's frame has neither.
 */
const ReportLoading = () => (
  <>
    <Loading />
    <div
      aria-hidden
      className="in-data-plain:hidden h-[calc(--spacing(14)+1px+var(--safe-top))] shrink-0 md:hidden"
    />
    <div className={pageColumn('wide')}>
      <div className={UNDER_THE_HEADING}>
        <p className={HEADING}>{TITLE}</p>
        <div className={UNDER_IT}>
          {INTRO}
          <Late as="span" className="block in-data-plain:hidden">
            <WordBone className="w-48" />
          </Late>
        </div>
      </div>
      <Late className="flex flex-col gap-6">
        <TabBones />
        <SectionBones intro={[2, 1]} rows={5} />
      </Late>
    </div>
  </>
);

export default ReportLoading;
