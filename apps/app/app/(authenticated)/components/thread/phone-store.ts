'use client';

/**
 * Something small kept on this phone, one entry for each conversation, that a
 * page can watch. For words one of us is still writing or sending, so a
 * refresh, a lost signal or a closed app never loses them. Nothing a seller
 * wrote is ever put here.
 */
export function phoneStore<T>(
  name: string,
  /** Run once on what was kept from last time. */
  tidy: (entry: T) => T | null
) {
  let all: Record<string, T> = {};
  let read = false;
  const watchers = new Set<() => void>();

  const load = () => {
    if (read) {
      return;
    }
    read = true;
    try {
      const kept: Record<string, T> = JSON.parse(
        localStorage.getItem(name) ?? '{}'
      );
      for (const [path, entry] of Object.entries(kept)) {
        const tidied = tidy(entry);
        if (tidied !== null) {
          all[path] = tidied;
        }
      }
    } catch {
      // Nothing kept, or nothing we can read. Start empty.
    }
  };

  const keep = () => {
    try {
      if (Object.keys(all).length > 0) {
        localStorage.setItem(name, JSON.stringify(all));
      } else {
        localStorage.removeItem(name);
      }
    } catch {
      // No room on the phone, or a private window. It works until they leave.
    }
  };

  return {
    watch(tell: () => void) {
      load();
      watchers.add(tell);
      return () => {
        watchers.delete(tell);
      };
    },
    get: (path: string): T | undefined => all[path],
    paths: (): string[] => Object.keys(all),
    set(path: string, entry: T | null) {
      load();
      const { [path]: _, ...others } = all;
      all = entry === null ? others : { ...others, [path]: entry };
      keep();
      for (const tell of watchers) {
        tell();
      }
    },
  };
}
