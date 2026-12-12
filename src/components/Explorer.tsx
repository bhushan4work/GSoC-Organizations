import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  activeFilterCount,
  defaultFilters,
  filterOrganizations,
  sortOrganizations,
} from '../lib/filter';
import { parseFilterState, serializeFilterState } from '../lib/url-state';
import type {
  DirectoryFilterOptions,
  FilterState,
  OrganizationSummary,
} from '../types';
import { loadDirectory } from '../lib/directory-data';
import {
  directoryPageUrl,
  ORGANIZATIONS_PER_BATCH,
} from '../lib/directory-pagination';
import ContributionAnnouncement from './ContributionAnnouncement';
import FilterSidebar from './FilterSidebar';
import GitHubStarButton from './GitHubStarButton';
import OrganizationCard from './OrganizationCard';
import SortControl from './SortControl';

const BOOKMARKS_KEY = 'gsoc-explorer-bookmarks-v1';

export default function Explorer({
  initialOrganizations,
  options,
  totalCount,
  dataUrl,
  profileAliases = {},
  shortlistOnly = false,
  initialPage = 1,
  heading = 'GSoC Organizations',
}: {
  initialOrganizations: OrganizationSummary[];
  options: DirectoryFilterOptions;
  totalCount: number;
  dataUrl: string;
  profileAliases?: Record<string, string>;
  shortlistOnly?: boolean;
  initialPage?: number;
  heading?: string;
}) {
  const [state, setState] = useState<FilterState>(defaultFilters);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [organizations, setOrganizations] = useState<
    OrganizationSummary[] | null
  >(null);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [visibleLimit, setVisibleLimit] = useState(ORGANIZATIONS_PER_BATCH);
  const resultsColumnRef = useRef<HTMLElement>(null);
  const sidebarFilterChangeRef = useRef(false);
  const sidebarTopBeforeChangeRef = useRef<number | null>(null);
  const filterCount = activeFilterCount(state);
  const needsFullDirectory =
    shortlistOnly ||
    filterCount > 0 ||
    state.sort !== 'recent' ||
    visibleLimit > ORGANIZATIONS_PER_BATCH;
  const loading =
    initialized && needsFullDirectory && !organizations && !loadError;
  const ready =
    initialized && (!needsFullDirectory || organizations !== null || loadError);

  useEffect(() => {
    const syncStateFromUrl = () =>
      setState(parseFilterState(window.location.search));
    syncStateFromUrl();
    try {
      const stored = JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]');
      if (Array.isArray(stored))
        setBookmarks([
          ...new Set(
            stored
              .filter((value): value is string => typeof value === 'string')
              .map((slug) => profileAliases[slug] ?? slug),
          ),
        ]);
    } catch {
      localStorage.removeItem(BOOKMARKS_KEY);
    }
    window.addEventListener('popstate', syncStateFromUrl);
    setInitialized(true);
    return () => window.removeEventListener('popstate', syncStateFromUrl);
  }, [profileAliases]);

  useEffect(() => {
    if (!initialized || !needsFullDirectory || organizations) return;
    let cancelled = false;
    setLoadError(false);
    loadDirectory(dataUrl)
      .then((data) => {
        if (!cancelled) setOrganizations(data);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [initialized, needsFullDirectory, organizations, dataUrl, retry]);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.classList.add('page-ready');
    window.dispatchEvent(new CustomEvent('gsoc:explorer-ready'));
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const nextUrl = `${window.location.pathname}${serializeFilterState(state)}`;
    window.history.replaceState(null, '', nextUrl);
  }, [state, ready]);

  useEffect(() => {
    setVisibleLimit(ORGANIZATIONS_PER_BATCH);
  }, [state, shortlistOnly]);

  const results = useMemo(() => {
    if (!organizations) return initialOrganizations;
    const filtered = filterOrganizations(organizations, state);
    const available = shortlistOnly
      ? filtered.filter((organization) => bookmarks.includes(organization.slug))
      : filtered;
    return sortOrganizations(available, state.sort, state.query);
  }, [organizations, initialOrganizations, bookmarks, shortlistOnly, state]);

  useLayoutEffect(() => {
    if (loading || !sidebarFilterChangeRef.current) return;
    sidebarFilterChangeRef.current = false;
    const previousScrollBehavior =
      document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';

    if (results.length < ORGANIZATIONS_PER_BATCH) {
      const resultsColumn = resultsColumnRef.current;
      if (resultsColumn) {
        const resultsTop =
          resultsColumn.getBoundingClientRect().top + window.scrollY - 16;
        window.scrollTo({ top: Math.max(0, resultsTop), behavior: 'auto' });
      }
    }

    const sidebar = document.querySelector<HTMLElement>(
      '.desktop-filters .filters-panel',
    );
    const topBeforeChange = sidebarTopBeforeChangeRef.current;
    if (sidebar && topBeforeChange !== null) {
      const topDifference =
        sidebar.getBoundingClientRect().top - topBeforeChange;
      if (Math.abs(topDifference) > 0.5) window.scrollBy(0, topDifference);
    }

    sidebarTopBeforeChangeRef.current = null;
    document.documentElement.style.scrollBehavior = previousScrollBehavior;
  }, [results, loading]);

  function updateSidebarFilters(next: FilterState) {
    sidebarFilterChangeRef.current = true;
    sidebarTopBeforeChangeRef.current =
      document
        .querySelector<HTMLElement>('.desktop-filters .filters-panel')
        ?.getBoundingClientRect().top ?? null;
    setState(next);
  }

  function toggleBookmark(slug: string) {
    const next = bookmarks.includes(slug)
      ? bookmarks.filter((value) => value !== slug)
      : [...bookmarks, slug];
    setBookmarks(next);
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
  }

  const isDirectoryPage =
    !shortlistOnly && filterCount === 0 && state.sort === 'recent';
  const pageStart = isDirectoryPage
    ? (initialPage - 1) * ORGANIZATIONS_PER_BATCH
    : 0;
  const resultCount = organizations
    ? results.length
    : shortlistOnly
      ? 0
      : totalCount;
  const visibleEnd = Math.min(pageStart + visibleLimit, resultCount);
  const visibleOrganizations = organizations
    ? results.slice(pageStart, visibleEnd)
    : initialOrganizations;
  const hasMore = visibleEnd < resultCount;
  const nextPage = Math.floor(visibleEnd / ORGANIZATIONS_PER_BATCH) + 1;

  return (
    <div
      className="explorer-shell"
      data-testid="explorer"
      data-ready={ready ? 'true' : 'false'}
    >
      <div className="directory-masthead">
        <header className="directory-header">
          <div className="directory-brand">
            <a
              className="directory-brand-link"
              href="/"
              aria-label="GSoC Organizations home"
            >
              <img
                className="gsoc-mark"
                src="/brand/gsoc-organizations-logo.svg"
                alt=""
                width="512"
                height="512"
              />
              <div className="directory-title">
                <h1>{heading}</h1>
              </div>
            </a>
          </div>
          <label className="global-search">
            <span className="sr-only">Search organizations</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.75" cy="10.75" r="6.75" />
              <path d="m15.75 15.75 4.25 4.25" />
            </svg>
            <input
              type="search"
              placeholder="Search organizations, technologies, topics…"
              value={state.query}
              onChange={(event) =>
                setState({ ...state, query: event.target.value })
              }
            />
            {state.query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setState({ ...state, query: '' })}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
                </svg>
              </button>
            )}
          </label>
          <GitHubStarButton />
        </header>
      </div>
      <nav className="directory-discovery" aria-label="Browse GSoC archives">
        <a href="/year/2026/">GSoC 2026 organizations</a>
        <a href="/years/">All program years</a>
      </nav>
      <div className="explorer-layout">
        <aside className="desktop-filters" aria-label="Organization filters">
          <FilterSidebar
            state={state}
            options={options}
            onChange={updateSidebarFilters}
          />
        </aside>

        {filtersOpen && (
          <div
            className="filter-drawer-backdrop"
            role="presentation"
            onMouseDown={() => setFiltersOpen(false)}
          >
            <aside
              className="filter-drawer"
              aria-label="Organization filters"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <FilterSidebar
                state={state}
                options={options}
                onChange={updateSidebarFilters}
                onClose={() => setFiltersOpen(false)}
              />
            </aside>
          </div>
        )}

        <main
          ref={resultsColumnRef}
          className="results-column"
          id="results"
          aria-busy={loading}
        >
          <div className="results-toolbar">
            <div>
              <strong>{resultCount.toLocaleString()}</strong>{' '}
              {resultCount === 1
                ? 'organization name record'
                : 'organization name records'}
            </div>
            <div className="toolbar-actions">
              <a
                className="button secondary-button saved-organizations-link"
                href={shortlistOnly ? '/' : '/shortlist/'}
                data-organization-view={shortlistOnly ? 'all' : 'saved'}
              >
                {shortlistOnly ? (
                  <svg
                    className="save-icon all-organizations-icon"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1" />
                    <rect x="14" y="3.5" width="6.5" height="6.5" rx="1" />
                    <rect x="3.5" y="14" width="6.5" height="6.5" rx="1" />
                    <rect x="14" y="14" width="6.5" height="6.5" rx="1" />
                  </svg>
                ) : (
                  <svg
                    className="save-icon"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="M7.25 3.5h9.5c.97 0 1.75.78 1.75 1.75v15.1L12 16.4l-6.5 3.95V5.25c0-.97.78-1.75 1.75-1.75Z" />
                  </svg>
                )}
                {shortlistOnly ? 'All organizations' : 'Saved organizations'}
                {!shortlistOnly && bookmarks.length > 0 && (
                  <span className="saved-count">{bookmarks.length}</span>
                )}
              </a>
              <button
                className="button secondary-button filter-trigger"
                type="button"
                onClick={() => setFiltersOpen(true)}
              >
                Filters {filterCount > 0 && `(${filterCount})`}
              </button>
              <SortControl
                value={state.sort}
                onChange={(sort) => setState({ ...state, sort })}
              />
            </div>
          </div>

          <ContributionAnnouncement compact />

          {loadError && needsFullDirectory ? (
            <div className="empty-state" role="alert">
              <h2>Couldn't load organizations</h2>
              <p>Check your connection and try again.</p>
              <button
                className="button secondary-button"
                type="button"
                onClick={() => setRetry((value) => value + 1)}
              >
                Try again
              </button>
            </div>
          ) : loading ? (
            <p className="directory-loading" role="status">
              Loading organizations…
            </p>
          ) : visibleOrganizations.length ? (
            <>
              <div className="organization-grid">
                {visibleOrganizations.map((organization, index) => (
                  <OrganizationCard
                    key={organization.slug}
                    organization={organization}
                    bookmarked={bookmarks.includes(organization.slug)}
                    priority={index < 8}
                    onBookmark={toggleBookmark}
                  />
                ))}
              </div>
              {(hasMore || pageStart > 0) && (
                <div className="load-more-row">
                  {pageStart > 0 && (
                    <a
                      className="button secondary-button"
                      href={directoryPageUrl(initialPage - 1)}
                      rel="prev"
                    >
                      Previous page
                    </a>
                  )}
                  {hasMore &&
                    (isDirectoryPage ? (
                      <a
                        className="button secondary-button"
                        href={directoryPageUrl(nextPage)}
                        rel="next"
                        data-load-more
                        onClick={(event) => {
                          if (
                            event.button !== 0 ||
                            event.metaKey ||
                            event.ctrlKey ||
                            event.shiftKey ||
                            event.altKey
                          )
                            return;
                          event.preventDefault();
                          setVisibleLimit(
                            (limit) => limit + ORGANIZATIONS_PER_BATCH,
                          );
                        }}
                      >
                        Load more organizations
                      </a>
                    ) : (
                      <button
                        className="button secondary-button"
                        type="button"
                        onClick={() =>
                          setVisibleLimit(
                            (limit) => limit + ORGANIZATIONS_PER_BATCH,
                          )
                        }
                      >
                        Load more organizations
                      </button>
                    ))}
                  <span>
                    Showing {pageStart > 0 && `${pageStart + 1}–`}
                    {visibleEnd.toLocaleString()} of{' '}
                    {resultCount.toLocaleString()}
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="empty-state">
              <div aria-hidden="true">⌕</div>
              <h2>
                {shortlistOnly && !bookmarks.length
                  ? 'Your shortlist is empty'
                  : 'No organizations match'}
              </h2>
              <p>
                {shortlistOnly && !bookmarks.length
                  ? 'Save organizations from the directory to compare them here.'
                  : 'Try removing an exclusion or clearing the current filters.'}
              </p>
              {shortlistOnly && !bookmarks.length ? (
                <a className="button primary-button" href="/">
                  Browse organizations
                </a>
              ) : (
                <button
                  className="button primary-button"
                  type="button"
                  onClick={() => setState(defaultFilters)}
                >
                  Clear all filters
                </button>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
