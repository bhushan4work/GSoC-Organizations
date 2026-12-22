import { useMemo, useSyncExternalStore } from 'react';
import { normalizeOrganizationSlugs } from './organization-slugs';

export const SHORTLIST_PATH = '/shortlist/';
const BOOKMARKS_KEY = 'gsoc-explorer-bookmarks-v1';
const emptyBookmarks: readonly string[] = [];
let sharedBookmarks = emptyBookmarks;
const listeners = new Set<() => void>();

function readBookmarks() {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(BOOKMARKS_KEY) ?? '[]',
    );
    return Array.isArray(stored)
      ? stored.filter((value): value is string => typeof value === 'string')
      : emptyBookmarks;
  } catch {
    return undefined;
  }
}

function publishBookmarks(saved: readonly string[]) {
  sharedBookmarks = saved;
  listeners.forEach((listener) => listener());
}

function syncBookmarks() {
  const saved = readBookmarks();
  if (saved) publishBookmarks(saved);
}

function onStorage(event: StorageEvent) {
  if (event.key === BOOKMARKS_KEY || event.key === null) syncBookmarks();
}

function onPageShow(event: PageTransitionEvent) {
  if (event.persisted) syncBookmarks();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    syncBookmarks();
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onPageShow);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onPageShow);
    }
  };
}

export function useSavedOrganizations(
  profileAliases: Readonly<Record<string, string>>,
) {
  const stored = useSyncExternalStore(
    subscribe,
    () => sharedBookmarks,
    () => emptyBookmarks,
  );
  const bookmarks = useMemo(
    () => normalizeOrganizationSlugs(stored, undefined, profileAliases),
    [stored, profileAliases],
  );

  function toggleBookmark(slug: string) {
    const saved = normalizeOrganizationSlugs(
      readBookmarks() ?? sharedBookmarks,
      undefined,
      profileAliases,
    );
    const next = saved.includes(slug)
      ? saved.filter((value) => value !== slug)
      : [...saved, slug];
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    } catch {
      // Keep the current bookmarks available if browser storage is disabled.
    }
    publishBookmarks(next);
  }

  return { bookmarks, toggleBookmark };
}
