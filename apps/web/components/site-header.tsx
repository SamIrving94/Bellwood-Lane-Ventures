import { Button, LogoLockup } from '@/components/brand';
import { SiteMenu } from '@/components/site-menu';
import { AGENT_SIDE_PUBLIC, METHODOLOGY_PUBLIC } from '@/lib/public-sections';
import { cn } from '@repo/design-system/lib/utils';
import Link from 'next/link';

/**
 * The one header, on every page a seller can reach (27 Dec 2026: there were
 * four, and the home page had no menu at all on a phone).
 *
 *  - `formHere`: the enquiry form is on this page, so the button jumps down
 *    to it. On a phone the button leaves the header, because the form is the
 *    next thing they see and FormBar brings the button back when it is not.
 *  - `bare`: the ad page. The name and the button, nowhere else to go.
 */

const NAV = [
  { href: '/sell#how', label: 'How it works' },
  { href: '/sell#promise', label: 'Our promise' },
  { href: '/guides', label: 'Guides' },
  { href: '/about', label: 'Kept’s story' },
  ...(METHODOLOGY_PUBLIC
    ? [{ href: '/instant-offer/methodology', label: 'How we price' }]
    : []),
  ...(AGENT_SIDE_PUBLIC ? [{ href: '/agents', label: 'For agents' }] : []),
];

export function SiteHeader({
  formHere = false,
  bare = false,
}: {
  formHere?: boolean;
  bare?: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 border-hair border-b bg-cream">
      <div className="rail flex min-h-16 flex-wrap items-center justify-between gap-x-4">
        <LogoLockup animate={formHere} href="/sell" />
        <div className="flex items-center gap-2 lg:gap-8">
          {!bare && (
            <nav aria-label="Main" className="hidden gap-8 lg:flex">
              {NAV.map((item) => (
                <Link
                  className="flex min-h-11 items-center text-[1rem] text-forest underline-offset-[6px] hover:text-leaf hover:underline"
                  href={item.href}
                  key={item.href}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
          <Button
            arrow={false}
            className={cn(
              'min-h-11 whitespace-nowrap px-5 max-[26rem]:px-4 py-2 text-[1rem]',
              formHere && 'max-md:hidden'
            )}
            href={formHere ? '#offer' : '/sell#offer'}
          >
            <span className="max-[26rem]:hidden">Send us your details</span>
            <span className="min-[26rem]:hidden">Get in touch</span>
          </Button>
          {!bare && <SiteMenu />}
        </div>
      </div>
    </header>
  );
}
