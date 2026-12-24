'use client';

import {
  type NumberResult,
  notASeller,
  putOnCard,
  putOnNewCard,
} from '@/app/actions/inbox/number';
import { threadPath } from '@/lib/seller-people';
import { type LucideIcon, SearchIcon, UserPlusIcon, XIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { buttonStyle } from '../../../components/seller/button-style';

/**
 * Three ways to say whose number this is. Putting a text on the wrong card
 * shows one seller's words to somebody working another, so picking a seller
 * asks once more before it saves.
 */

export type SellerOption = {
  id: string;
  name: string;
  /** "Talking · 9 Mill Lane, CT1 2AB". */
  under: string;
};

const SHOW = 6;
const TOP = { position: 'top-center' } as const;
const OFFLINE = 'No signal, so nothing was saved. Try again.';

function Way({
  icon: Icon,
  title,
  onClick,
  disabled,
}: {
  icon: LucideIcon;
  title: string;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-14 w-full items-center gap-4 rounded-2xl border bg-background px-4 py-2.5 text-left font-semibold text-base transition active:bg-accent disabled:opacity-50 md:hover:bg-accent"
    >
      <Icon aria-hidden className="h-5 w-5 shrink-0 text-primary" />
      {title}
    </button>
  );
}

export function WhoseIsThis({
  threadId,
  sellers,
  theirName,
}: {
  threadId: string;
  sellers: SellerOption[];
  /** The name they gave the text assistant, if they gave one. */
  theirName: string | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState<'ask' | 'find' | 'new'>('ask');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<SellerOption | null>(null);
  const [name, setName] = useState(theirName ?? '');
  const [isPending, startTransition] = useTransition();

  const save = (
    work: () => Promise<NumberResult>,
    after: (dealId: string | null) => void
  ) =>
    startTransition(async () => {
      const r = await work().catch(
        (): NumberResult => ({ ok: false, error: OFFLINE })
      );
      if (r.ok) {
        after(r.dealId);
      } else {
        toast.error(r.error, TOP);
      }
    });
  const openCard = (dealId: string | null) => {
    if (dealId) {
      router.replace(threadPath(dealId));
    }
  };
  const hide = () =>
    save(
      () => notASeller(threadId),
      () => {
        router.push('/');
        toast('Hidden. It comes back if they text again.', {
          duration: 8000,
          action: {
            label: 'Undo',
            onClick: () =>
              save(
                () => notASeller(threadId, false),
                () => {
                  // Home is open by now, and it does not redraw itself for a
                  // change that belongs to this page.
                  router.refresh();
                  toast('Put back as it was.');
                }
              ),
          },
        });
      }
    );
  const back = () => {
    setPicked(null);
    setStep('ask');
  };

  const words = search.trim().toLowerCase();
  const found =
    words.length < 2
      ? []
      : sellers.filter((s) =>
          `${s.name} ${s.under}`.toLowerCase().includes(words)
        );

  return (
    <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      {step === 'ask' && (
        <>
          <h2 className="font-semibold text-lg">Whose number is this?</h2>
          <Way
            icon={SearchIcon}
            title="A seller we know"
            disabled={isPending}
            onClick={() => setStep('find')}
          />
          <Way
            icon={UserPlusIcon}
            title="A new seller"
            disabled={isPending}
            onClick={() => setStep('new')}
          />
          <Way
            icon={XIcon}
            title="Not a seller. Hide it"
            disabled={isPending}
            onClick={hide}
          />
        </>
      )}

      {step === 'find' && !picked && (
        <>
          <label htmlFor="find-seller" className="font-semibold text-lg">
            Which seller?
          </label>
          <input
            id="find-seller"
            type="search"
            // They asked to search a moment ago, so the keyboard opens at once.
            autoFocus
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or postcode"
            className="min-h-12 w-full rounded-xl border bg-background px-4 text-base"
          />
          {found.length > 0 && (
            <ul className="divide-y rounded-xl border bg-background">
              {found.slice(0, SHOW).map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setPicked(s)}
                    className="block min-h-14 w-full px-4 py-2.5 text-left active:bg-accent md:hover:bg-accent"
                  >
                    <span className="block font-semibold text-base">
                      {s.name}
                    </span>
                    <span className="block text-muted-foreground text-sm">
                      {s.under}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {words.length >= 2 && found.length === 0 && (
            <p className="text-base text-muted-foreground">
              Nobody by that name or postcode.
            </p>
          )}
          {found.length > SHOW && (
            <p className="text-muted-foreground text-sm">
              {found.length - SHOW} more. Type a bit more to find them.
            </p>
          )}
        </>
      )}

      {picked && (
        <>
          <h2 className="font-semibold text-lg">Is it {picked.name}?</h2>
          <p className="text-base text-muted-foreground">
            {picked.under}. These texts go on that card.
          </p>
          <div className="flex">
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                save(() => putOnCard(threadId, picked.id), openCard)
              }
              className={buttonStyle(true)}
            >
              Yes, that is them
            </button>
          </div>
        </>
      )}

      {step === 'new' && (
        <>
          <label htmlFor="new-seller" className="font-semibold text-lg">
            What is their name?
          </label>
          <input
            id="new-seller"
            autoComplete="off"
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Leave it empty if you do not know"
            className="min-h-12 w-full rounded-xl border bg-background px-4 text-base"
          />
          <div className="flex">
            <button
              type="button"
              disabled={isPending}
              onClick={() => save(() => putOnNewCard(threadId, name), openCard)}
              className={buttonStyle(true)}
            >
              Make their card
            </button>
          </div>
        </>
      )}

      {step !== 'ask' && (
        <button
          type="button"
          onClick={back}
          className="mx-auto min-h-11 px-5 font-medium text-muted-foreground"
        >
          Go back
        </button>
      )}
    </section>
  );
}
