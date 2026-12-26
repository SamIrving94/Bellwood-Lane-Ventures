'use client';

import type { Found } from '@/lib/find-seller';
import { detailsPath } from '@/lib/seller-people';
import { CommandPrimitive as Command } from '@repo/design-system/components/ui/command';
import {
  Dialog,
  DialogOverlay,
  DialogPortal,
  DialogPrimitive,
  DialogTitle,
} from '@repo/design-system/components/ui/dialog';
import { cn } from '@repo/design-system/lib/utils';
import {
  CornerDownLeftIcon,
  ExternalLinkIcon,
  Loader2Icon,
  SearchIcon,
  SparklesIcon,
  UserRoundIcon,
} from 'lucide-react';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { SETTINGS } from '../../settings/pages';
import { askNext } from '../home/ask-next';
import { onceClosed, openPage, useLayer } from '../layers';
import { freshPass } from '../pass';
import { remember } from '../person/remember';
import { useFrame } from '../shell/frame';
import { MAIN_NAV, NAV_GROUPS, type NavItem } from '../shell/nav';
import { cannotOpen } from '../shell/offline-strip';
import { isTyping } from '../typing';

/**
 * One box that finds anything: a seller by name, place or number, or by their
 * solicitor or agent, and any page by what it is for. Ctrl+K (Cmd+K on a Mac)
 * or "/" from anywhere, the search button at the top of every page, or the box
 * in the menu.
 *
 * With nothing typed it shows the sellers touched last, because "the person I
 * was just on" is the search people make most.
 */

const FindContext = createContext<() => void>(() => undefined);
/** Opens the Find box. */
export const useFind = () => useContext(FindContext);

const PAGES: NavItem[] = [
  ...MAIN_NAV,
  ...NAV_GROUPS.flatMap((g) => g.items),
  ...SETTINGS.flatMap((g) => g.pages),
];

/** A page matches when every word typed starts a word in its name or its job. */
export function matchPages(q: string, pages: NavItem[] = PAGES): NavItem[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  const starts = (text: string, word: string) =>
    ` ${text.toLowerCase()}`.includes(` ${word}`);
  return pages
    .filter((p) => words.every((w) => starts(`${p.title} ${p.hint}`, w)))
    .sort(
      (a, b) =>
        Number(starts(b.title, words[0])) - Number(starts(a.title, words[0]))
    );
}

type Search = Found & { state: 'loading' | 'ready' | 'failed' };

const NOBODY: Found = { sellers: [], near: false };

export function FindProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  useLayer(open, () => setOpen(false));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const combo = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
      const slash =
        e.key === '/' && !(e.metaKey || e.ctrlKey || isTyping(e.target));
      if (combo || slash) {
        e.preventDefault();
        setOpen((now) => (combo ? !now : true));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <FindContext.Provider value={show}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPortal>
          <DialogOverlay />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className={cn(
              'fixed inset-0 z-50 flex flex-col bg-popover text-popover-foreground outline-none',
              'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:duration-100 data-[state=open]:duration-200',
              'sm:inset-x-0 sm:top-[12vh] sm:bottom-auto sm:mx-auto sm:max-h-[70vh] sm:w-[min(40rem,92vw)] sm:overflow-hidden sm:rounded-2xl sm:border sm:shadow-xl'
            )}
          >
            <DialogTitle className="sr-only">Find a seller or page</DialogTitle>
            <FindBody close={() => setOpen(false)} />
          </DialogPrimitive.Content>
        </DialogPortal>
      </Dialog>
    </FindContext.Provider>
  );
}

function FindBody({ close }: { close: () => void }) {
  const { both } = useFrame();
  const [text, setText] = useState('');
  const [search, setSearch] = useState<Search>({ state: 'loading', ...NOBODY });
  // Answers already seen while the box is open, so deleting a letter is instant.
  const seen = useRef(new Map<string, Found>());
  const q = text.trim();

  useEffect(() => {
    const key = q.length >= 2 ? q.toLowerCase() : '';
    const known = seen.current.get(key);
    if (known) {
      setSearch({ state: 'ready', ...known });
      return;
    }
    const stop = new AbortController();
    setSearch((s) => ({ ...s, state: 'loading' }));
    const wait = setTimeout(
      async () => {
        try {
          await freshPass();
          const res = await fetch('/api/find', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ q: key }),
            signal: stop.signal,
          });
          if (!res.ok) {
            throw new Error(String(res.status));
          }
          const found = (await res.json()) as Found;
          seen.current.set(key, found);
          setSearch({ state: 'ready', ...found });
        } catch {
          if (!stop.signal.aborted) {
            setSearch({ state: 'failed', ...NOBODY });
          }
        }
      },
      key ? 120 : 0
    );
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [q]);

  const pages = useMemo(() => matchPages(q), [q]);
  const go = (href: string) => {
    close();
    if (!cannotOpen()) {
      openPage(href);
    }
  };
  const openIt = (page: NavItem) => {
    if (page.external) {
      close();
      window.open(page.url, '_blank', 'noreferrer');
      return;
    }
    go(page.url);
  };
  const ask = () => {
    // Home may be the page under this box, and then it only needs the question.
    if (window.location.pathname === '/') {
      close();
      onceClosed(() => askNext(q));
    } else {
      askNext(q);
      go('/');
    }
  };
  const nobody =
    q.length >= 2 && search.state === 'ready' && search.sellers.length === 0;

  let heading = 'Your last few';
  if (q.length >= 2) {
    heading = search.near ? 'Did you mean' : 'Sellers';
  }

  // A name that is only near never stands above the page they asked for.
  const pagesFirst = search.near && pages.length > 0;

  // Enter always opens the top row, also when the sellers turn up after it.
  const [picked, setPicked] = useState('');
  const seller = search.sellers[0] && `seller-${search.sellers[0].id}`;
  const page = pages[0] && `page-${pages[0].url}`;
  const top = (pagesFirst ? page : seller || page) ?? '';
  useEffect(() => setPicked(top), [top]);

  const sellerRows = search.sellers.length > 0 && (
    <Command.Group heading={heading}>
      {search.sellers.map((s) => (
        <Row
          key={s.id}
          value={`seller-${s.id}`}
          icon={<UserRoundIcon />}
          title={s.name}
          under={s.under}
          side={s.stage}
          onSelect={() => {
            remember(s.id, { name: s.name });
            go(both ? detailsPath(s.id) : s.href);
          }}
        />
      ))}
    </Command.Group>
  );
  const pageRows = (pages.length > 0 || q.length === 0) && (
    <Command.Group heading="Pages">
      {(q.length === 0 ? MAIN_NAV : pages.slice(0, 6)).map((p) => (
        <Row
          key={p.url}
          value={`page-${p.url}`}
          icon={<p.icon />}
          title={p.title}
          under={p.hint}
          side={
            p.external ? (
              <ExternalLinkIcon
                aria-label="Opens in a new tab"
                className="size-4"
              />
            ) : null
          }
          onSelect={() => openIt(p)}
        />
      ))}
    </Command.Group>
  );

  return (
    <Command
      shouldFilter={false}
      loop
      value={picked}
      onValueChange={setPicked}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex items-center gap-3 border-b px-4 pt-[env(safe-area-inset-top)] sm:pt-0">
        {search.state === 'loading' && q.length >= 2 ? (
          <Loader2Icon
            aria-hidden
            className="size-5 shrink-0 animate-spin text-muted-foreground"
          />
        ) : (
          <SearchIcon
            aria-hidden
            className="size-5 shrink-0 text-muted-foreground"
          />
        )}
        <Command.Input
          autoFocus
          value={text}
          onValueChange={setText}
          placeholder="Name, postcode or phone"
          className="h-16 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted-foreground"
        />
        <button
          type="button"
          onClick={close}
          className="-mr-2 min-h-11 shrink-0 rounded-lg px-2 font-medium text-base text-link"
        >
          Close
        </button>
      </div>
      <Command.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] sm:max-h-[calc(70vh-4rem)] [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:text-sm">
        {search.state === 'failed' && (
          <p className="px-3 py-4 text-base text-muted-foreground">
            The search did not work. Check your internet, then type again.
          </p>
        )}
        {!pagesFirst && sellerRows}
        {nobody && (
          <p className="px-3 pt-4 pb-1 text-base text-muted-foreground">
            No seller matches “{q}”.
          </p>
        )}
        {pageRows}
        {pagesFirst && sellerRows}
        {q.length >= 3 && (
          <Command.Group heading="Ask Kept">
            <Row
              value="ask"
              icon={<SparklesIcon className="text-link!" />}
              title={`“${q}”`}
              under="Ask it as a question"
              onSelect={ask}
            />
          </Command.Group>
        )}
      </Command.List>
    </Command>
  );
}

function Row({
  value,
  icon,
  title,
  under,
  side,
  onSelect,
}: {
  value: string;
  icon: ReactNode;
  title: string;
  under: string;
  side?: ReactNode;
  onSelect: () => void;
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="group flex min-h-14 cursor-pointer select-none items-center gap-3 rounded-xl px-3 py-2 data-[selected=true]:bg-accent"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground group-data-[selected=true]:bg-background [&_svg]:size-[1.125rem]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-base">{title}</span>
        <span className="block truncate text-muted-foreground text-sm">
          {under}
        </span>
      </span>
      {side && (
        <span className="shrink-0 text-muted-foreground text-sm">{side}</span>
      )}
      <CornerDownLeftIcon
        aria-hidden
        className="hidden size-4 shrink-0 text-muted-foreground opacity-0 group-data-[selected=true]:opacity-100 sm:block"
      />
    </Command.Item>
  );
}

/** The magnifying glass at the top of every page. */
export function FindButton({ className }: { className?: string }) {
  const find = useFind();
  return (
    <button
      type="button"
      data-tour="find-icon"
      onClick={find}
      aria-label="Find a seller or page"
      data-press
      className={cn(
        'flex size-[44px] shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground',
        className
      )}
    >
      <SearchIcon className="size-[22px]" />
    </button>
  );
}
