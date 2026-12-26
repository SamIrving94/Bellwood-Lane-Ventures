'use client';

/**
 * Something small kept on this phone, one entry under each name, that a page
 * can watch. For what one of us is still writing, sending or saving, so a
 * refresh, a lost signal or a closed app never loses it. Nothing a seller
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

  const onPhone = (): Record<string, T> => {
    try {
      return JSON.parse(localStorage.getItem(name) ?? '{}');
    } catch {
      // Nothing kept, or nothing we can read. Start empty.
      return {};
    }
  };

  const load = () => {
    if (read) {
      return;
    }
    read = true;
    for (const [path, entry] of Object.entries(onPhone())) {
      const tidied = tidy(entry);
      if (tidied !== null) {
        all[path] = tidied;
      }
    }
  };

  /** Only this one: another tab may have put its own there since. */
  const keep = (path: string, entry: T | null) => {
    const { [path]: _, ...others } = onPhone();
    const next = entry === null ? others : { ...others, [path]: entry };
    try {
      if (Object.keys(next).length > 0) {
        localStorage.setItem(name, JSON.stringify(next));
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
    get(path: string): T | undefined {
      load();
      return all[path];
    },
    paths(): string[] {
      load();
      return Object.keys(all);
    },
    set(path: string, entry: T | null) {
      load();
      const { [path]: _, ...others } = all;
      all = entry === null ? others : { ...others, [path]: entry };
      keep(path, entry);
      for (const tell of watchers) {
        tell();
      }
    },
  };
}
