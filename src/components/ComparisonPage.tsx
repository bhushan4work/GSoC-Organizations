import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COMPARISON_LIMIT,
  comparisonPath,
  parseComparisonSlugs,
} from '../lib/comparison';
import { saveComparison } from '../lib/comparison-store';
import { loadDirectory } from '../lib/directory-data';
import { useSavedOrganizations } from '../lib/saved-organizations';
import type { ComparisonOrganization } from '../types';
import { ComparisonSelectionTray } from './ComparisonControls';
import ComparisonTable from './ComparisonTable';
import OrganizationEmptyState from './OrganizationEmptyState';
import {
  AllOrganizationsLink,
  SavedOrganizationsLink,
} from './OrganizationListLinks';
import OrganizationViewIcon from './OrganizationViewIcon';
import { ShareLinkButton, ShareLinkNotice, useShareLink } from './ShareLink';

export default function ComparisonPage({
  dataUrl,
  profileAliases,
}: {
  dataUrl: string;
  profileAliases: Readonly<Record<string, string>>;
}) {
  const [directory, setDirectory] = useState<ComparisonOrganization[]>();
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [selection, setSelected] = useState<
    readonly ComparisonOrganization[] | null
  >(null);
  const selected = selection ?? [];
  const [announcement, setAnnouncement] = useState('');
  const { bookmarks, toggleBookmark } = useSavedOrganizations(profileAliases);
  const browseButton = useRef<HTMLAnchorElement>(null);
  const atLimit = selected.length >= COMPARISON_LIMIT;
  const canCompare = selected.length >= 2;
  const { copyShareLink, copyResult } = useShareLink(
    canCompare ? comparisonPath(selected.map(({ slug }) => slug)) : undefined,
  );

  const bySlug = useMemo(
    () =>
      new Map(
        directory?.map((organization) => [organization.slug, organization]),
      ),
    [directory],
  );

  useEffect(() => {
    let active = true;
    loadDirectory(dataUrl).then(
      (organizations) => {
        if (active) setDirectory(organizations);
      },
      () => {
        if (active) setLoadError(true);
      },
    );
    return () => {
      active = false;
    };
  }, [dataUrl, retry]);

  useEffect(() => {
    if (!directory) return;
    const knownSlugs = new Set(bySlug.keys());

    function restoreFromUrl(announce = false) {
      const restored = parseComparisonSlugs(
        location.search,
        knownSlugs,
        profileAliases,
      );
      const organizations = restored.map((slug) => bySlug.get(slug)!);
      const path = comparisonPath(restored);
      if (path !== location.pathname + location.search + location.hash) {
        history.replaceState(history.state, '', path);
      }
      setSelected(organizations);
      saveComparison(organizations);
      setAnnouncement(
        announce
          ? `Comparison selection restored. ${organizations.length} selected.`
          : '',
      );
    }

    const onBackOrForward = () => restoreFromUrl(true);
    restoreFromUrl();
    window.addEventListener('popstate', onBackOrForward);
    window.addEventListener('pageshow', onBackOrForward);
    return () => {
      window.removeEventListener('popstate', onBackOrForward);
      window.removeEventListener('pageshow', onBackOrForward);
    };
  }, [bySlug, directory, profileAliases]);

  function updateSelection(
    next: readonly ComparisonOrganization[],
    message: string,
  ) {
    const path = comparisonPath(next.map(({ slug }) => slug));
    if (path === location.pathname + location.search) return;
    history.pushState(null, '', path);
    setSelected(next);
    saveComparison(next);
    setAnnouncement(message);
  }

  const toolbar = (
    <div className="results-toolbar comparison-toolbar">
      <h1>Compare organizations</h1>
      <nav className="toolbar-actions" aria-label="Organization lists">
        {canCompare && <ShareLinkButton onCopy={copyShareLink} />}
        <AllOrganizationsLink />
        <SavedOrganizationsLink count={bookmarks.length} />
      </nav>
    </div>
  );

  if (loadError) {
    return (
      <>
        {toolbar}
        <div className="detail-card comparison-panel">
          <p role="alert">Couldn’t load organizations.</p>
          <button
            className="button secondary-button"
            type="button"
            onClick={() => {
              setLoadError(false);
              setRetry(retry + 1);
            }}
          >
            Try again
          </button>
        </div>
      </>
    );
  }

  if (!directory || selection === null)
    return (
      <>
        {toolbar}
        <p className="comparison-loading loading-indicator" role="status">
          Loading organizations…
        </p>
      </>
    );

  const browseLink = (
    <a
      className={
        selected.length ? 'button secondary-button' : 'button primary-button'
      }
      href="/"
      ref={browseButton}
    >
      <OrganizationViewIcon name="browse" className="view-action-icon" />
      {selected.length > 0 && !atLimit
        ? 'Add organizations'
        : 'Browse organizations'}
    </a>
  );

  return (
    <>
      {toolbar}
      {canCompare && <ShareLinkNotice result={copyResult} />}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {selected.length > 0 ? (
        <ComparisonSelectionTray
          selected={selected}
          browseLink={browseLink}
          onRemove={({ slug, name }) => {
            updateSelection(
              selected.filter((entry) => entry.slug !== slug),
              `${name} removed from comparison.`,
            );
            requestAnimationFrame(() => browseButton.current?.focus());
          }}
          onClear={() => {
            updateSelection([], 'Comparison cleared.');
            requestAnimationFrame(() => browseButton.current?.focus());
          }}
        />
      ) : (
        <OrganizationEmptyState
          icon="compare"
          title="Your comparison is empty"
          description="Select at least two organizations from the directory to compare."
        >
          {browseLink}
        </OrganizationEmptyState>
      )}
      {canCompare && (
        <section
          className="comparison-results"
          aria-labelledby="comparison-results-heading"
        >
          <h2
            id="comparison-results-heading"
            className="comparison-results-heading"
          >
            Side-by-side comparison
          </h2>
          <ComparisonTable
            organizations={selected}
            bookmarks={bookmarks}
            onToggleBookmark={toggleBookmark}
          />
        </section>
      )}
    </>
  );
}
