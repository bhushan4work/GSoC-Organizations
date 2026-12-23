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
import {
  normalizeOrganizationSlugs,
  pathWithOrganizationSlugs,
  readOrganizationSlugs,
} from '../lib/organization-slugs';
import {
  SHORTLIST_PATH,
  useSavedOrganizations,
} from '../lib/saved-organizations';
import { ComparisonLink } from './ComparisonControls';
import FilterSidebar from './FilterSidebar';
import GitHubStarButton from './GitHubStarButton';
import OrganizationCard from './OrganizationCard';
import OrganizationEmptyState from './OrganizationEmptyState';
import OrganizationPromptPicker from './OrganizationPromptPicker';
import {
  AllOrganizationsLink,
  SavedOrganizationsLink,
} from './OrganizationListLinks';
import OrganizationViewIcon from './OrganizationViewIcon';
import ProgramAnnouncement from './ProgramAnnouncement';
import { ShareLinkButton, ShareLinkNotice, useShareLink } from './ShareLink';
import SortControl from './SortControl';

const noProfileAliases: Record<string, string> = {};

export default function Explorer({
  initialOrganizations,
  options,
  totalCount,
  dataUrl,
  profileAliases = noProfileAliases,
  shortlistOnly = false,
  initialPage = 1,
  heading = 'GSoC Organizations',
  showProgramAnnouncement = false,
}: {
  initialOrganizations: OrganizationSummary[];
  options: DirectoryFilterOptions;
  totalCount: number;
  dataUrl: string;
  profileAliases?: Record<string, string>;
  shortlistOnly?: boolean;
  initialPage?: number;
  heading?: string;
  showProgramAnnouncement?: boolean;
}) {
  const [state, setState] = useState<FilterState>(defaultFilters);
  const { bookmarks, toggleBookmark } = useSavedOrganizations(profileAliases);
  const [sharedSlugs, setSharedSlugs] = useState<string[] | null>(null);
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
  const loading = needsFullDirectory && !organizations && !loadError;
  const ready =
    initialized && (!needsFullDirectory || organizations !== null || loadError);
  const isSharedShortlist = sharedSlugs !== null;
  const directorySlugs = useMemo(
    () =>
      shortlistOnly && organizations
        ? new Set(organizations.map(({ slug }) => slug))
        : undefined,
    [organizations, shortlistOnly],
  );
  const shortlistSlugs = useMemo(
    () =>
      shortlistOnly
        ? normalizeOrganizationSlugs(
            sharedSlugs ?? bookmarks,
            directorySlugs,
            profileAliases,
          )
        : [],
    [shortlistOnly, sharedSlugs, bookmarks, directorySlugs, profileAliases],
  );
  const sharePath =
    organizations && shortlistSlugs.length
      ? pathWithOrganizationSlugs(SHORTLIST_PATH, shortlistSlugs)
      : undefined;
  const { copyShareLink, copyResult } = useShareLink(sharePath);

  useEffect(() => {
    const syncStateFromUrl = () => {
      const search = window.location.search;
      setState(parseFilterState(search));
      if (shortlistOnly) setSharedSlugs(readOrganizationSlugs(search));
    };
    syncStateFromUrl();
    window.addEventListener('popstate', syncStateFromUrl);
    setInitialized(true);
    return () => window.removeEventListener('popstate', syncStateFromUrl);
  }, [shortlistOnly]);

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
    const { pathname, search } = window.location;
    const filters = serializeFilterState(state);
    const nextUrl = isSharedShortlist
      ? pathWithOrganizationSlugs(pathname, shortlistSlugs) +
        (filters ? `&${filters.slice(1)}` : '')
      : pathname + filters;
    if (nextUrl !== pathname + search) {
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  }, [state, ready, isSharedShortlist, shortlistSlugs]);

  useEffect(() => {
    setVisibleLimit(ORGANIZATIONS_PER_BATCH);
  }, [state, shortlistOnly, sharedSlugs]);

  const results = useMemo(() => {
    if (!organizations) return initialOrganizations;
    const filtered = filterOrganizations(organizations, state);
    if (!shortlistOnly)
      return sortOrganizations(filtered, state.sort, state.query);
    const shortlist = new Set(shortlistSlugs);
    return sortOrganizations(
      filtered.filter(({ slug }) => shortlist.has(slug)),
      state.sort,
      state.query,
    );
  }, [
    organizations,
    initialOrganizations,
    shortlistSlugs,
    shortlistOnly,
    state,
  ]);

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

  const isDirectoryPage =
    !shortlistOnly && filterCount === 0 && state.sort === 'recent';
  const moreRequested =
    isDirectoryPage && !organizations && visibleLimit > ORGANIZATIONS_PER_BATCH;
  const pageStart = isDirectoryPage
    ? (initialPage - 1) * ORGANIZATIONS_PER_BATCH
    : 0;
  const resultCount = organizations
    ? results.length
    : shortlistOnly
      ? 0
      : totalCount;
  const visibleEnd = Math.min(
    pageStart + (organizations ? visibleLimit : initialOrganizations.length),
    resultCount,
  );
  const visibleOrganizations = organizations
    ? results.slice(pageStart, visibleEnd)
    : initialOrganizations;
  const hasMore = visibleEnd < resultCount;
  const nextPage = Math.floor(visibleEnd / ORGANIZATIONS_PER_BATCH) + 1;
  const isEmptyShortlist = shortlistOnly && !shortlistSlugs.length;
  const compactHeader = shortlistOnly || initialPage > 1;

  return (
    <div
      className="explorer-shell"
      data-testid="explorer"
      data-ready={ready ? 'true' : 'false'}
    >
      <div className="directory-masthead">
        <header
          className={compactHeader ? 'secondary-header' : 'directory-header'}
        >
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
              <strong>
                {loading && !isDirectoryPage
                  ? '—'
                  : resultCount.toLocaleString()}
              </strong>{' '}
              {isSharedShortlist && 'shared '}
              {resultCount === 1 ? 'organization' : 'organizations'}
            </div>
            <div className="toolbar-actions">
              {sharePath && <ShareLinkButton onCopy={copyShareLink} />}
              {!shortlistOnly && <OrganizationPromptPicker />}
              <ComparisonLink />
              {shortlistOnly ? (
                <AllOrganizationsLink />
              ) : (
                <SavedOrganizationsLink count={bookmarks.length} />
              )}
              {isSharedShortlist && (
                <a className="button secondary-button" href={SHORTLIST_PATH}>
                  <OrganizationViewIcon
                    name="bookmark"
                    className="view-action-icon"
                  />
                  My saved organizations
                </a>
              )}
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

          {showProgramAnnouncement && <ProgramAnnouncement />}
          {shortlistOnly && <ShareLinkNotice result={copyResult} />}

          {loadError && needsFullDirectory && !moreRequested ? (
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
          ) : loading && !moreRequested ? (
            <p className="directory-loading loading-indicator" role="status">
              {shortlistOnly
                ? 'Loading saved organizations…'
                : 'Loading organizations…'}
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
                    (moreRequested ? (
                      <button
                        className={`button secondary-button${loading ? ' loading-indicator' : ''}`}
                        type="button"
                        disabled={loading}
                        onClick={() => setRetry((value) => value + 1)}
                      >
                        {loading ? 'Loading more organizations…' : 'Try again'}
                      </button>
                    ) : isDirectoryPage ? (
                      <a
                        className="button secondary-button"
                        href={directoryPageUrl(nextPage)}
                        rel="next"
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
                  {moreRequested && loadError && (
                    <span role="alert">Couldn't load more organizations.</span>
                  )}
                </div>
              )}
            </>
          ) : (
            <OrganizationEmptyState
              icon={isEmptyShortlist ? 'bookmark' : 'search'}
              title={
                !isEmptyShortlist
                  ? 'No organizations match'
                  : isSharedShortlist
                    ? 'No shared organizations found'
                    : 'Your shortlist is empty'
              }
              description={
                !isEmptyShortlist
                  ? 'Try removing an exclusion or clearing the current filters.'
                  : isSharedShortlist
                    ? 'The organizations in this link may have moved or been removed.'
                    : 'Bookmark organizations to come back to them later.'
              }
            >
              {isEmptyShortlist ? (
                <a className="button primary-button" href="/">
                  <OrganizationViewIcon
                    name="browse"
                    className="view-action-icon"
                  />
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
            </OrganizationEmptyState>
          )}
        </main>
      </div>
    </div>
  );
}
