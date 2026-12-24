import { useSyncExternalStore } from 'react';
import {
  COMPARISON_LIMIT,
  COMPARISON_LIMIT_MESSAGE,
  toggleComparison,
  type ComparisonSelection,
} from './comparison';
import { profileAliases } from '../data/published-routes.json';
import { normalizeOrganizationSlugs } from './organization-slugs';

const storageKey = 'gsoc-organization-comparison-v1';
const initialState = {
  selected: [] as readonly ComparisonSelection[],
  announcement: '',
};
let state = initialState;
let initialized = false;
const listeners = new Set<() => void>();

function publish(
  selected: readonly ComparisonSelection[],
  announcement: string,
) {
  state = { selected, announcement };
  listeners.forEach((listener) => listener());
}

function restoreSelection() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    const selected = new Map<string, ComparisonSelection>();
    if (Array.isArray(saved)) {
      for (const item of saved) {
        if (
          !item ||
          typeof item.slug !== 'string' ||
          typeof item.name !== 'string' ||
          !item.name.trim()
        ) {
          continue;
        }
        const [slug] = normalizeOrganizationSlugs(
          [item.slug],
          undefined,
          profileAliases,
        );
        if (!slug || selected.has(slug)) continue;
        selected.set(slug, { slug, name: item.name });
        if (selected.size === COMPARISON_LIMIT) break;
      }
    }
    publish([...selected.values()], '');
  } catch {
    // Keep the current selection when browser storage is unavailable.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!initialized) {
    initialized = true;
    restoreSelection();
    window.addEventListener('storage', (event) => {
      if (event.key === storageKey || event.key === null) restoreSelection();
    });
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) restoreSelection();
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useComparison() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initialState,
  );
}

export function saveComparison(
  selected: readonly ComparisonSelection[],
  announcement = '',
) {
  const entries = selected.map(({ slug, name }) => ({ slug, name }));
  try {
    localStorage.setItem(storageKey, JSON.stringify(entries));
  } catch {
    // In-memory selection and comparison URLs still work.
  }
  publish(entries, announcement);
}

export function toggleSavedComparison(organization: ComparisonSelection) {
  const { selected } = state;
  const next = toggleComparison(selected, organization);
  if (next === selected) {
    publish(selected, COMPARISON_LIMIT_MESSAGE);
    return;
  }
  saveComparison(
    next,
    next.length > selected.length
      ? `${organization.name} added to comparison.`
      : `${organization.name} removed from comparison.`,
  );
}
