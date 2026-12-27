import { cn } from '@repo/design-system/lib/utils';
import { PAGE_TABS, Panel, Section, Stat, Stats } from '../page-frame';
import { Late } from './late';

/**
 * The grey shapes that stand in for what is on its way. They are made of the
 * page's own parts where they can be, so nothing moves when it lands.
 */

export const Bone = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn('block animate-shimmer rounded-md bg-muted', className)}
  />
);

/**
 * One line of words on its way: as tall as a line of the text it stands in,
 * whatever size that is.
 */
export const WordBone = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn('flex h-[1lh] max-w-full items-center', className)}
  >
    <Bone className="h-[0.65lh] w-full" />
  </span>
);

/** How many lines a page's first words take, on a phone and on a computer. */
export type Lines = readonly [phone: number, computer: number];

/** The line under a page's name, when only the page itself knows the words. */
export const IntroBones = ({ lines: [phone, computer] }: { lines: Lines }) => (
  <Late as="span" className="block">
    {Array.from({ length: phone }, (_, i) => (
      <WordBone
        key={i}
        className={cn(
          i === phone - 1 && 'w-3/5',
          i === computer - 1 && 'md:w-3/5',
          i >= computer && 'md:hidden'
        )}
      />
    ))}
  </Late>
);

export const TabBones = () => (
  <div className={cn(PAGE_TABS, 'box-content flex h-11 items-center gap-6')}>
    <Bone className="h-4 w-16" />
    <Bone className="h-4 w-20" />
    <Bone className="h-4 w-14" />
  </div>
);

const WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2', 'w-1/3', 'w-3/5', 'w-2/5'];

export function RowBones({ rows = 6 }: { rows?: number }) {
  return (
    <Panel flush>
      <ul className="divide-y">
        {WIDTHS.concat(WIDTHS)
          .slice(0, rows)
          .map((width, i) => (
            <li key={i} className="space-y-2.5 px-4 py-4">
              <Bone className={cn('h-4', width)} />
              <Bone className="h-3.5 w-4/5" />
            </li>
          ))}
      </ul>
    </Panel>
  );
}

/** Rows that are still being read, on a page that is already up. */
export const LateRows = ({ rows }: { rows?: number }) => (
  <Late>
    <RowBones rows={rows} />
  </Late>
);

/** A named block of rows. Some have a line or two under the name. */
export const SectionBones = ({
  rows = 4,
  intro,
}: { rows?: number; intro?: Lines }) => (
  <Section
    title={<WordBone className="w-36" />}
    intro={intro && <IntroBones lines={intro} />}
  >
    <RowBones rows={rows} />
  </Section>
);

/** The box that finds the few you want, close over their list. */
export const SearchBones = () => (
  <div className="field -mb-2">
    <WordBone className="w-40" />
  </div>
);

/** The same, with a choice to make beside it. */
export const SearchAndPickBones = () => (
  <div className="flex flex-col gap-3 sm:flex-row">
    <div className="field">
      <WordBone className="w-40" />
    </div>
    <div className="field shrink-0 sm:w-60">
      <WordBone className="w-32" />
    </div>
  </div>
);

/** Big numbers side by side. */
export const NumberBones = () => (
  <Stats>
    {WIDTHS.slice(0, 4).map((width, i) => (
      <Stat
        key={i}
        label={<WordBone className="w-20" />}
        value={<WordBone className={width} />}
        hint={<WordBone className="w-24" />}
      />
    ))}
  </Stats>
);

/** Lines on the page itself, as on Home: a picture, a name, what is new. */
export function LineBones({
  rows = 6,
  pictures = true,
}: { rows?: number; pictures?: boolean }) {
  return (
    <ul className={cn('divide-y', !pictures && 'border-y')}>
      {WIDTHS.concat(WIDTHS)
        .slice(0, rows)
        .map((width, i) => (
          <li key={i} className="flex items-center gap-3 py-3.5">
            {pictures && <Bone className="size-10 shrink-0 rounded-full" />}
            <span className="flex-1 space-y-2">
              <Bone className={cn('h-4', width)} />
              {pictures && <Bone className="h-3.5 w-4/5" />}
            </span>
          </li>
        ))}
    </ul>
  );
}

/** The same, said out loud. */
export const Loading = () => <output className="sr-only">Loading</output>;
