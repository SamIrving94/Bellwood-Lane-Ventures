'use client';

import {
  type NumberResult,
  notASeller,
  putOnCard,
  putOnNewCard,
} from '@/app/actions/inbox/number';
import { threadPath } from '@/lib/seller-people';
import {
  EyeOffIcon,
  type LucideIcon,
  SearchIcon,
  UserPlusIcon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Choice, PopUp } from '../../../components/pop-up';
import { useSave } from '../../../components/saving';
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

type Step = 'find' | 'new' | 'sure' | null;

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
    <li>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="flex min-h-14 w-full items-center gap-3.5 px-4 text-left font-medium text-base transition-colors hover:bg-accent/60 active:bg-accent disabled:opacity-50"
      >
        <Icon aria-hidden className="size-5 shrink-0 text-link" />
        {title}
      </button>
    </li>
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
  const [step, setStep] = useState<Step>(null);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<SellerOption | null>(null);
  const [name, setName] = useState(theirName ?? '');
  const { busy, save } = useSave();

  const file = (work: () => Promise<NumberResult>) =>
    save(work, {
      say: null,
      // Their own page now, with these texts on it.
      then: (r) => r.ok && r.dealId && router.replace(threadPath(r.dealId)),
    });
  const hide = () =>
    save(() => notASeller(threadId), {
      say: null,
      then: () => {
        router.push('/');
        toast('Hidden. It comes back if they text again.', {
          duration: 8000,
          action: {
            label: 'Undo',
            onClick: () =>
              save(() => notASeller(threadId, false), {
                say: 'Put back as it was.',
                // Home is open by now, and it does not redraw itself for a
                // change that belongs to this page.
                then: () => router.refresh(),
              }),
          },
        });
      },
    });

  const words = search.trim().toLowerCase();
  const found =
    words.length < 2
      ? []
      : sellers.filter((s) =>
          `${s.name} ${s.under}`.toLowerCase().includes(words)
        );

  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-xs">
      <h2 className="border-b px-4 py-3 font-semibold text-base">
        Whose number is this?
      </h2>
      <ul className="divide-y">
        <Way
          icon={SearchIcon}
          title="A seller we know"
          disabled={busy}
          onClick={() => setStep('find')}
        />
        <Way
          icon={UserPlusIcon}
          title="A new seller"
          disabled={busy}
          onClick={() => setStep('new')}
        />
        <Way
          icon={EyeOffIcon}
          title="Not a seller. Hide it"
          disabled={busy}
          onClick={hide}
        />
      </ul>

      <PopUp
        open={step === 'find'}
        onClose={() => setStep(null)}
        title="Which seller?"
      >
        <label htmlFor="find-seller" className="sr-only">
          Name or postcode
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
          className="field min-h-12"
        />
        {/* A set height, so the box does not jump about as they type. */}
        <div className="mt-3 min-h-52">
          {found.slice(0, SHOW).map((s) => (
            <Choice
              key={s.id}
              title={s.name}
              hint={s.under}
              onClick={() => {
                setPicked(s);
                setStep('sure');
              }}
            />
          ))}
          {words.length >= 2 && found.length === 0 && (
            <p className="px-1 py-2 text-muted-foreground">
              Nobody by that name or postcode.
            </p>
          )}
          {found.length > SHOW && (
            <p className="px-1 py-2 text-muted-foreground text-sm">
              {found.length - SHOW} more. Type a bit more to find them.
            </p>
          )}
        </div>
      </PopUp>

      <PopUp
        open={step === 'sure'}
        onClose={() => setStep(null)}
        title={`Is it ${picked?.name ?? 'them'}?`}
        hint={`${picked?.under ?? ''}. These texts go on that card.`}
        footer={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep('find')}
              className={buttonStyle(false)}
            >
              Go back
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                picked && file(() => putOnCard(threadId, picked.id))
              }
              className={buttonStyle(true)}
            >
              Yes, that is them
            </button>
          </div>
        }
      />

      <PopUp
        open={step === 'new'}
        onClose={() => setStep(null)}
        title="What is their name?"
        hint="Leave it empty if you do not know yet."
        footer={
          <div className="flex">
            <button
              type="button"
              disabled={busy}
              onClick={() => file(() => putOnNewCard(threadId, name))}
              className={buttonStyle(true)}
            >
              {busy ? 'Making their card…' : 'Make their card'}
            </button>
          </div>
        }
      >
        <label htmlFor="new-seller" className="sr-only">
          Their name
        </label>
        <input
          id="new-seller"
          autoComplete="off"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          className="field min-h-12"
        />
      </PopUp>
    </section>
  );
}
