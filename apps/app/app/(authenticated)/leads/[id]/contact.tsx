import type { Notice } from '@/lib/scout-facts';
import { landRegistryLink } from '@/lib/scout-facts';
import type { OutsideLink as Outside } from '@/lib/scout-words';
import { dialable } from '@/lib/seller-people';
import {
  CalendarClockIcon,
  KeyRoundIcon,
  type LucideIcon,
  MailIcon,
  PhoneIcon,
  ScaleIcon,
  StoreIcon,
  UserIcon,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CopyButton } from '../../components/copy-button';
import { Facts } from '../../components/facts';
import { OutsideLink } from '../../components/outside-link';
import { Panel, Section } from '../../components/page-frame';
import { QUIET_BUTTON } from '../../components/seller/button-style';

/**
 * How to reach whoever can sell it. A scouted home hardly ever comes with a
 * name and a number, so these are the ways in, the quickest first. Kept
 * writes to nobody by itself.
 */

function Way({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="@container flex gap-4 border-t px-5 py-4 first:border-t-0">
      <Icon
        aria-hidden
        className="mt-0.5 size-5 shrink-0 text-muted-foreground"
      />
      <div className="flex min-w-0 flex-1 @min-[27rem]:flex-row flex-col @min-[27rem]:items-start @min-[27rem]:gap-4">
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <h3 className="font-semibold text-base leading-snug">{title}</h3>
          {children && (
            <div className="mt-0.5 text-muted-foreground text-sm">
              {children}
            </div>
          )}
        </div>
        {action && (
          <div className="-mb-2 -ml-2 @min-[27rem]:-my-2 @min-[27rem]:ml-0 flex flex-wrap">
            {action}
          </div>
        )}
      </div>
    </li>
  );
}

type Person = {
  name: string | null;
  phone: string | null;
  email: string | null;
};

function OnFile({ name, phone, email }: Person) {
  const number = dialable(phone);
  return (
    <Way
      icon={UserIcon}
      title={name ?? 'We have their details'}
      action={
        <>
          {number && (
            <a href={`tel:${number}`} className={QUIET_BUTTON}>
              <PhoneIcon aria-hidden className="size-4" />
              Call
            </a>
          )}
          {email && (
            <a href={`mailto:${email}`} className={QUIET_BUTTON}>
              <MailIcon aria-hidden className="size-4" />
              Email
            </a>
          )}
        </>
      }
    >
      {[phone, email].filter(Boolean).join(', ')}
    </Way>
  );
}

/** A probate notice says which firm to write to. The home comes second. */
function Firm({ notice }: { notice: Notice }) {
  return (
    <Way
      icon={ScaleIcon}
      title={notice.firm ? `Write to ${notice.firm}` : 'Write to the solicitor'}
      action={
        notice.link && (
          <OutsideLink href={notice.link}>Read the notice</OutsideLink>
        )
      }
    >
      {notice.firm
        ? 'They look after the estate. Write to them, not to the family.'
        : 'The notice says which firm looks after the estate. We could not read it, so open it to see.'}
      {notice.facts.length > 0 && (
        <Facts
          facts={notice.facts}
          className="mt-3 max-w-md border-t pt-2.5 text-foreground"
        />
      )}
      {notice.formerHome && (
        <p className="mt-3 font-medium text-warn-ink">
          The notice gives a care home. This is where they lived before, so
          check it has not been sold already.
        </p>
      )}
    </Way>
  );
}

export function ContactSection({
  person,
  notice,
  listing,
  address,
  postcode,
  bookingLink,
}: {
  person: Person;
  notice: Notice | null;
  /** Where it is for sale, when it is. */
  listing: Outside | null;
  address: string;
  postcode: string;
  bookingLink: string | null;
}) {
  const place = `${address}, ${postcode}`;
  return (
    <Section title="Who to contact">
      <Panel flush>
        <ul>
          {(person.name || person.phone || person.email) && (
            <OnFile {...person} />
          )}
          {notice && <Firm notice={notice} />}
          {listing && (
            <Way
              icon={StoreIcon}
              title="Ask the estate agent"
              action={
                <OutsideLink href={listing.href}>
                  Open {listing.title}
                </OutsideLink>
              }
            >
              Their name and number are on the listing.
            </Way>
          )}
          <Way
            icon={KeyRoundIcon}
            title="Find out who owns it"
            action={
              <OutsideLink href={landRegistryLink(place)}>
                Land Registry
              </OutsideLink>
            }
          >
            The title has the owner's name on it. A copy costs about £7.
          </Way>
          <Way
            icon={MailIcon}
            title="Write to the home"
            action={<CopyButton text={place} label="Copy the address" />}
          >
            {place}
          </Way>
          <Way
            icon={CalendarClockIcon}
            title="Let them pick a time to talk"
            action={
              bookingLink ? (
                <CopyButton text={bookingLink} />
              ) : (
                <Link href="/settings/booking" className={QUIET_BUTTON}>
                  Set it up
                </Link>
              )
            }
          >
            {bookingLink
              ? 'Paste this link in a message. They choose a time, and it lands in the calendar.'
              : 'A page where they choose a time to talk. It is not set up yet.'}
          </Way>
        </ul>
      </Panel>
    </Section>
  );
}
