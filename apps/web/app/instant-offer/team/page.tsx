import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'The team · Kept',
  // One card is honest but thin — unlisted until the page grows into the
  // "named and accountable" promise properly.
  robots: { index: false },
};

export default function TeamPage() {
  return (
    <>
      <SiteHeader />
      <main
        className="rail grid items-start gap-x-16 gap-y-9 pt-8 pb-20 md:grid-cols-[1fr_18rem] md:pt-14 md:pb-28"
        id="main"
      >
        <div>
          <h1 className="t-display">Real people. Named. Accountable.</h1>
          <p className="t-lead mt-5 max-w-[54ch]">
            Every deal has a named owner from first contact to completion, and
            nothing is sent to a seller until a person has read it and put their
            name to it.
          </p>
          <h2 className="t-sub mt-10 text-forest">Anthony Taylor, founder</h2>
          <p className="t-body mt-2 max-w-[54ch]">
            Looks after every purchase from start to finish: viewings, offers
            and completions. Reads every enquiry that comes in.
          </p>
          <p className="t-body mt-8 max-w-[54ch]">
            Want to talk before you share anything?{' '}
            <Link className="link" href="/sell#offer">
              Leave your name and number
            </Link>{' '}
            and Anthony will come back to you within 24 hours, Monday to Friday.
          </p>
        </div>
        <Image
          alt="Anthony Taylor of Kept"
          className="h-auto w-full max-w-72 rounded-[4px]"
          height={1349}
          sizes="288px"
          src="/team/anthony-taylor.jpg"
          width={900}
        />
      </main>
      <SiteFooter />
    </>
  );
}
