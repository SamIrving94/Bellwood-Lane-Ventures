import { type SellerCardData, threadPath } from '@/lib/seller-people';
import {
  FileTextIcon,
  type LucideIcon,
  MailIcon,
  MessageSquareIcon,
  PhoneIncomingIcon,
} from 'lucide-react';
import Link from 'next/link';
import { SellerButtons } from './seller-buttons';

const HOW: Record<
  NonNullable<SellerCardData['by']>,
  { icon: LucideIcon; label: string }
> = {
  text: { icon: MessageSquareIcon, label: 'Text' },
  email: { icon: MailIcon, label: 'Email' },
  form: { icon: FileTextIcon, label: 'Form' },
  call: { icon: PhoneIncomingIcon, label: 'Call' },
};

/**
 * One seller, one job: who, where, what they said, and what to do. Tapping
 * the words opens everything we have said to each other.
 */
export function SellerCard({ seller }: { seller: SellerCardData }) {
  const how = seller.by ? HOW[seller.by] : null;
  return (
    <article
      className="rounded-2xl border bg-card p-4"
      data-seller={seller.dealId}
    >
      <Link href={threadPath(seller.dealId)} className="block">
        <span className="flex items-baseline gap-2">
          <span className="truncate font-semibold text-foreground text-lg leading-tight">
            {seller.name}
          </span>
          {seller.place && (
            <span className="shrink-0 text-[15px] text-muted-foreground">
              {seller.place}
            </span>
          )}
          <span
            className={`ml-auto flex shrink-0 items-center gap-1.5 pl-2 text-sm ${
              seller.late
                ? 'font-medium text-destructive'
                : 'text-muted-foreground'
            }`}
          >
            {how && <how.icon aria-label={how.label} className="h-4 w-4" />}
            {seller.when}
          </span>
        </span>
        <span className="mt-1.5 line-clamp-3 block text-base text-foreground leading-snug">
          {seller.line}
        </span>
        {seller.small && (
          <span className="mt-1 block text-muted-foreground text-sm">
            {seller.small}
          </span>
        )}
      </Link>
      <div className="mt-3.5">
        <SellerButtons seller={seller} kind={seller.kind} by={seller.by} />
      </div>
    </article>
  );
}
