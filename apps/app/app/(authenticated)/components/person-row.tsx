import { together } from '@/lib/words';
import { MailIcon, PhoneIcon } from 'lucide-react';
import type { ReactNode } from 'react';

const ICON =
  'flex size-11 shrink-0 items-center justify-center rounded-xl text-link hover:bg-accent';

const WORDS =
  'min-h-[4.25rem] min-w-[min(100%,11rem)] flex-1 px-5 py-3 text-left';

/**
 * Somebody on a list who is not a seller: an agent, a builder. The name opens
 * them, and ringing or writing to them is one tap.
 */
export function PersonRow({
  name,
  line,
  phone,
  email,
  onOpen,
  children,
}: {
  name: string;
  line: string;
  phone: string | null;
  email: string | null;
  /** Left out when there is nothing more to see. */
  onOpen?: () => void;
  /** One more line, when there is something to notice. */
  children?: ReactNode;
}) {
  const words = (
    <>
      <span className="block font-semibold leading-snug [overflow-wrap:anywhere]">
        {name}
      </span>
      {line && (
        <span className="block text-muted-foreground text-sm leading-snug [overflow-wrap:anywhere]">
          {together(line)}
        </span>
      )}
      {children}
    </>
  );
  return (
    <li className="flex flex-wrap items-center border-t pr-2 first:border-t-0">
      {onOpen ? (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={onOpen}
          className={`${WORDS} outline-offset-[-3px] hover:bg-accent/50`}
        >
          {words}
        </button>
      ) : (
        <div className={WORDS}>{words}</div>
      )}
      {(phone || email) && (
        <span className="ml-auto flex gap-1">
          {phone && (
            <a
              href={`tel:${phone}`}
              aria-label={`Call ${name}`}
              className={ICON}
            >
              <PhoneIcon aria-hidden className="size-5" />
            </a>
          )}
          {email && (
            <a
              href={`mailto:${email}`}
              aria-label={`Email ${name}`}
              className={ICON}
            >
              <MailIcon aria-hidden className="size-5" />
            </a>
          )}
        </span>
      )}
    </li>
  );
}
