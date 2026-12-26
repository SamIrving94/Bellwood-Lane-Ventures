import { cn } from '@repo/design-system/lib/utils';

// The letters of Libre Caslon Bold, set close.
const K =
  'M682 -35V0H450L308 -245L255 -192V-55L342 -35V0H15V-35L100 -55V-731L15 -758V-781L233 -830H255V-264L418 -435Q443 -462 443 -471Q443 -480 426 -485Q408 -490 357 -495V-530H632V-495Q588 -489 565 -482Q542 -475 528 -466Q515 -457 496 -438L411 -351L600 -55Z';
const EPT =
  'M1204 -290H840Q841 -190 880 -142Q919 -93 997 -93Q1043 -93 1088 -110Q1132 -127 1160 -159L1167 -167L1195 -143L1190 -131Q1163 -65 1098 -28Q1032 10 949 10Q867 10 804 -24Q742 -57 708 -118Q674 -178 674 -257Q674 -340 712 -404Q750 -469 818 -504Q886 -540 974 -540Q1088 -540 1148 -478Q1208 -416 1212 -296ZM1050 -383Q1050 -435 1027 -462Q1004 -489 961 -489Q910 -489 880 -450Q849 -411 842 -338L1046 -345Q1050 -357 1050 -383Z M1598 226V250H1222V226L1309 200V-441L1225 -468V-492L1432 -540H1455V-466H1460Q1488 -500 1532 -520Q1577 -540 1627 -540Q1692 -540 1743 -506Q1794 -473 1822 -413Q1851 -353 1851 -277Q1851 -191 1815 -126Q1779 -61 1713 -26Q1647 10 1559 10Q1509 10 1464 -5V200ZM1682 -260Q1682 -353 1650 -408Q1618 -462 1564 -462Q1533 -462 1504 -445Q1476 -428 1464 -403V-154Q1464 -108 1492 -76Q1521 -44 1561 -44Q1597 -44 1624 -72Q1652 -99 1667 -148Q1682 -197 1682 -260Z M1991 -18Q1970 -34 1962 -62Q1953 -89 1953 -132V-480H1882L1876 -511L2077 -664L2108 -659V-530H2263L2248 -480H2108V-166Q2108 -129 2110 -114Q2112 -99 2118 -90Q2135 -62 2171 -62Q2209 -62 2233 -90L2256 -57Q2230 -24 2188 -7Q2147 10 2096 10Q2066 10 2038 2Q2009 -5 1991 -18Z';

/**
 * The logo. It is drawn, so it is the very same "k." as the app's picture on
 * the phone (public/icons), and there is no typeface to wait for. The full
 * stop IS the logo: always wax. Its height is a font size: `h-[1.375rem]`.
 */
export const Wordmark = ({
  short,
  className,
  height,
  dot,
}: {
  /** Just "k.", where there is no room for the word. */
  short?: boolean;
  className?: string;
  /** For the one page that cannot count on our styles (global-error.tsx). */
  height?: number;
  dot?: string;
}) => (
  <svg
    aria-hidden="true"
    viewBox={short ? '15 -830 863 840' : '15 -830 2442 1080'}
    height={height}
    className={cn('block w-auto shrink-0', className)}
  >
    <path fill="currentColor" d={short ? K : `${K} ${EPT}`} />
    <circle
      cx={short ? 788 : 2367}
      cy="-81"
      r="90"
      fill={dot}
      className="fill-wax"
    />
  </svg>
);
