import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  filterAndSortOptions,
  type FilterOption as Option,
  type FilterOptionSort as OptionSort,
} from '../lib/filter-options';
import type { TaxonomyHubKind } from '../lib/hubs';
import type { FilterState } from '../types';
import FilterIcon from './FilterIcon';
import { TaxonomyLabel, taxonomyPresentation } from './OrganizationTaxonomy';

type Props = {
  state: FilterState;
  options: {
    latestYear: number;
    firstTimeCount: number;
    years: { value: number; count: number }[];
    categories: Option[];
    technologies: Option[];
    topics: Option[];
  };
  onChange: (next: FilterState) => void;
  onClose?: () => void;
};

const previewOptionCount = 6;

function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

function FilterGroup({
  kind,
  values,
  options,
  onToggle,
  onReset,
  sortBy = 'frequency',
}: {
  kind: TaxonomyHubKind;
  values: string[];
  options: Option[];
  onToggle: (value: string) => void;
  onReset: () => void;
  sortBy?: OptionSort;
}) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const optionsRef = useRef<HTMLDivElement>(null);
  const pendingToggle = useRef<HTMLButtonElement>(null);
  const { title, badgeClass } = taxonomyPresentation[kind];
  const groupId = useId();
  const headingId = `${groupId}-heading`;
  const optionsId = `${groupId}-options`;
  const searching = Boolean(query.trim());

  const matchingOptions = useMemo(
    () => filterAndSortOptions(options, query, sortBy, kind !== 'category'),
    [options, query, sortBy, kind],
  );
  const previewOptions = matchingOptions.filter(
    (option, index) =>
      index < previewOptionCount || values.includes(option.value),
  );
  const canExpand = previewOptions.length < matchingOptions.length;
  const visibleOptions =
    expanded || searching ? matchingOptions : previewOptions;
  const optionsClass = searching
    ? 'filter-options'
    : `filter-options ${expanded ? 'is-expanded' : 'is-preview'}`;

  useLayoutEffect(() => {
    pendingToggle.current?.scrollIntoView({
      block: 'nearest',
      behavior: 'instant',
    });
    pendingToggle.current = null;
  }, [expanded]);

  return (
    <section className="filter-group" aria-labelledby={headingId}>
      <div className="filter-heading">
        <h3 id={headingId}>
          <TaxonomyLabel kind={kind} />
          {values.length > 0 && (
            <span className="filter-selected-count">{values.length}</span>
          )}
        </h3>
        {values.length > 0 && (
          <button className="text-button" type="button" onClick={onReset}>
            Reset
          </button>
        )}
      </div>

      {options.length > 0 && (
        <label className="filter-option-search">
          <span className="sr-only">Search {title.toLowerCase()}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m21 21-4.35-4.35m2.35-5.15a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z" />
          </svg>
          <input
            type="search"
            value={query}
            placeholder={`Search ${title.toLowerCase()}`}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}

      <div className={optionsClass} id={optionsId} ref={optionsRef}>
        {visibleOptions.map((option) => (
          <label className="check-row taxonomy-option" key={option.value}>
            <input
              type="checkbox"
              aria-label={option.value}
              checked={values.includes(option.value)}
              onChange={() => onToggle(option.value)}
            />
            <span className={badgeClass} title={option.value}>
              {option.value}
            </span>
            <small>{option.count.toLocaleString()}</small>
          </label>
        ))}
        {!matchingOptions.length && (
          <p className="filter-no-results">No matching options</p>
        )}
      </div>
      {!searching && (canExpand || expanded) && (
        <button
          className="show-options-button"
          type="button"
          aria-expanded={expanded}
          aria-controls={optionsId}
          onClick={(event) => {
            pendingToggle.current = event.currentTarget;
            if (optionsRef.current) optionsRef.current.scrollTop = 0;
            setExpanded((value) => !value);
          }}
        >
          {expanded
            ? 'Show fewer'
            : `Show all ${matchingOptions.length.toLocaleString()}`}
        </button>
      )}
    </section>
  );
}

export default function FilterSidebar({
  state,
  options,
  onChange,
  onClose,
}: Props) {
  const selectedFilterCount =
    (state.firstTime ? 1 : 0) +
    state.years.length +
    state.categories.length +
    state.technologies.length +
    state.topics.length;

  const clearFilters = () =>
    onChange({
      ...state,
      firstTime: false,
      years: [],
      categories: [],
      technologies: [],
      topics: [],
    });

  return (
    <div className="filters-panel">
      <div className="filter-panel-title">
        <h2>
          <FilterIcon name="filters" />
          Filters
        </h2>
        <div className="filter-panel-actions">
          {selectedFilterCount > 0 && (
            <button
              className="text-button"
              type="button"
              onClick={clearFilters}
            >
              Clear all
            </button>
          )}
          {onClose && (
            <button
              className="icon-button filter-close-button"
              type="button"
              aria-label="Close filters"
              onClick={onClose}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <section className="filter-group" aria-labelledby="filter-quick">
        <div className="filter-heading">
          <h3 id="filter-quick">
            <FilterIcon name="quick" />
            Quick filter
          </h3>
          {state.firstTime && (
            <button
              className="text-button"
              type="button"
              onClick={() => onChange({ ...state, firstTime: false })}
            >
              Reset
            </button>
          )}
        </div>
        <label className="check-row">
          <input
            type="checkbox"
            aria-label={`First listed in ${options.latestYear}`}
            checked={state.firstTime}
            onChange={() => onChange({ ...state, firstTime: !state.firstTime })}
          />
          <span>First listed in {options.latestYear}</span>
          <small>{options.firstTimeCount.toLocaleString()}</small>
        </label>
      </section>

      <section className="filter-group" aria-labelledby="filter-year">
        <div className="filter-heading">
          <h3 id="filter-year">
            <FilterIcon name="year" />
            Participation year
            {state.years.length > 0 && (
              <span className="filter-selected-count">
                {state.years.length}
              </span>
            )}
          </h3>
          {state.years.length > 0 && (
            <button
              className="text-button"
              type="button"
              onClick={() => onChange({ ...state, years: [] })}
            >
              Reset
            </button>
          )}
        </div>
        <div className="filter-options compact-options">
          {options.years.map((option) => (
            <label className="check-row" key={option.value}>
              <input
                type="checkbox"
                aria-label={`Participation year ${option.value}`}
                checked={state.years.includes(option.value)}
                onChange={() =>
                  onChange({
                    ...state,
                    years: toggle(state.years, option.value),
                  })
                }
              />
              <span>{option.value}</span>
              <small>{option.count.toLocaleString()}</small>
            </label>
          ))}
        </div>
      </section>

      <FilterGroup
        kind="category"
        values={state.categories}
        options={options.categories}
        sortBy="name"
        onToggle={(value) =>
          onChange({ ...state, categories: toggle(state.categories, value) })
        }
        onReset={() => onChange({ ...state, categories: [] })}
      />
      <FilterGroup
        kind="technology"
        values={state.technologies}
        options={options.technologies}
        onToggle={(value) =>
          onChange({
            ...state,
            technologies: toggle(state.technologies, value),
          })
        }
        onReset={() => onChange({ ...state, technologies: [] })}
      />
      <FilterGroup
        kind="topic"
        values={state.topics}
        options={options.topics}
        onToggle={(value) =>
          onChange({ ...state, topics: toggle(state.topics, value) })
        }
        onReset={() => onChange({ ...state, topics: [] })}
      />
    </div>
  );
}
