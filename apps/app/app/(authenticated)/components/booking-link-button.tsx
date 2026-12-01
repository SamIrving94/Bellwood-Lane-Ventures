'use client';

import Link from 'next/link';
import { useState } from 'react';

type Props = {
  bookingLink: string;
};

/** Copy a seller's booking link to paste into an email or text. */
export const BookingLinkButton = ({ bookingLink }: Props) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(bookingLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: open in new tab so the founder can copy manually
      window.open(bookingLink, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="rounded-md bg-secondary px-4 py-2 font-medium text-secondary-foreground text-sm hover:bg-secondary/80"
        >
          {copied ? 'Copied!' : 'Copy booking link'}
        </button>
        <a
          href={bookingLink}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted-foreground text-xs hover:underline"
        >
          Open link
        </a>
      </div>
      <p className="break-all text-muted-foreground text-xs">{bookingLink}</p>
    </div>
  );
};

/** Shown where a booking link would be, until one is saved in Settings. */
export const NoBookingPage = () => (
  <p className="text-muted-foreground text-xs">
    No booking page yet.{' '}
    <Link href="/settings/booking" className="text-primary hover:underline">
      Add it in Settings → Booking
    </Link>
    .
  </p>
);
