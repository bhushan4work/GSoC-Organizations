import type { ReactNode } from 'react';
import {
  COMPARISON_LIMIT,
  COMPARISON_LIMIT_MESSAGE,
  comparisonPath,
  type ComparisonSelection,
} from '../lib/comparison';
import {
  saveComparison,
  toggleSavedComparison,
  useComparison,
} from '../lib/comparison-store';
import OrganizationViewIcon from './OrganizationViewIcon';

const visibleSelectionCount = 3;

export function ComparisonToggle({
  organization,
  compact = false,
}: {
  organization: ComparisonSelection;
  compact?: boolean;
}) {
  const { selected } = useComparison();
  const isSelected = selected.some(({ slug }) => slug === organization.slug);
  const atLimit = !isSelected && selected.length >= COMPARISON_LIMIT;

  return (
    <button
      type="button"
      className={
        compact
          ? 'comparison-toggle comparison-card-toggle'
          : 'icon-button comparison-toggle'
      }
      aria-label={
        compact ? `Compare ${organization.name}` : 'Compare organization'
      }
      aria-pressed={isSelected}
      aria-disabled={atLimit || undefined}
      title={
        atLimit
          ? COMPARISON_LIMIT_MESSAGE
          : isSelected
            ? 'Remove from comparison'
            : 'Add to comparison'
      }
      data-comparison-toggle={organization.slug}
      data-comparison-entry={!compact || undefined}
      onClick={() => toggleSavedComparison(organization)}
    >
      <OrganizationViewIcon name="compare" className="comparison-icon" />
    </button>
  );
}

export function ComparisonLink() {
  const { selected } = useComparison();

  return (
    <a
      className="button secondary-button comparison-entry"
      href={comparisonPath(selected.map(({ slug }) => slug))}
      data-comparison-entry
    >
      <OrganizationViewIcon name="compare" className="comparison-icon" />
      Compare organizations
      {selected.length > 0 && (
        <span className="organization-count-badge">{selected.length}</span>
      )}
    </a>
  );
}

export function ComparisonSelectionTray({
  selected,
  onRemove,
  onClear,
  compareHref,
  browseLink,
}: {
  selected: readonly ComparisonSelection[];
  onRemove: (organization: ComparisonSelection) => void;
  onClear: () => void;
  compareHref?: string;
  browseLink?: ReactNode;
}) {
  if (!selected.length) return null;

  const visible = selected.slice(0, visibleSelectionCount);
  const remaining = selected.slice(visibleSelectionCount);
  const atLimit = selected.length >= COMPARISON_LIMIT;

  const renderSelection = (organization: ComparisonSelection) => (
    <li key={organization.slug}>
      <span>{organization.name}</span>
      <button
        className="comparison-remove"
        type="button"
        aria-label={`Remove ${organization.name} from comparison`}
        onClick={() => onRemove(organization)}
      >
        <svg className="comparison-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    </li>
  );

  return (
    <section className="comparison-tray" aria-label="Comparison selection">
      <div className="comparison-tray-content">
        <p className="comparison-tray-heading">
          <strong>
            {selected.length}{' '}
            {selected.length === 1 ? 'organization' : 'organizations'} selected
          </strong>
          {atLimit && <span>Limit reached. Remove one to add another.</span>}
          {selected.length === 1 && <span>Add one more to compare.</span>}
        </p>
        <ul className="comparison-selection-list">
          {visible.map(renderSelection)}
        </ul>
        {remaining.length > 0 && (
          <details className="comparison-more">
            <summary className="button secondary-button comparison-more-button">
              <span className="comparison-more-count">
                +{remaining.length} more
              </span>
              <span className="comparison-show-fewer">Show fewer</span>
            </summary>
            <ul className="comparison-selection-list comparison-overflow-list">
              {remaining.map(renderSelection)}
            </ul>
          </details>
        )}
      </div>
      <div className="comparison-tray-actions">
        <button
          className="button secondary-button"
          type="button"
          onClick={onClear}
        >
          Clear all
        </button>
        {browseLink}
        {compareHref &&
          (selected.length < 2 ? (
            <button className="button primary-button" type="button" disabled>
              Open comparison
            </button>
          ) : (
            <a className="button primary-button" href={compareHref}>
              Open comparison
            </a>
          ))}
      </div>
    </section>
  );
}

export default function ComparisonControls() {
  const { selected, announcement } = useComparison();

  function returnFocus(slug: string) {
    const toggle = document.querySelector<HTMLElement>(
      `[data-comparison-toggle="${slug}"]`,
    );
    const entry = document.querySelector<HTMLElement>(
      '[data-comparison-entry]',
    );
    (toggle ?? entry)?.focus();
  }

  return (
    <>
      <p className="sr-only" role="status">
        {announcement}
      </p>
      {selected.length > 0 && (
        <div className="comparison-floating">
          <ComparisonSelectionTray
            selected={selected}
            onRemove={({ slug, name }) => {
              saveComparison(
                selected.filter((entry) => entry.slug !== slug),
                `${name} removed from comparison.`,
              );
              returnFocus(slug);
            }}
            onClear={() => {
              saveComparison([], 'Comparison cleared.');
              returnFocus(selected[0].slug);
            }}
            compareHref={comparisonPath(selected.map(({ slug }) => slug))}
          />
        </div>
      )}
    </>
  );
}
