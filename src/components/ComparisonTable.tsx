import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { ComparisonOrganization } from '../types';
import OrganizationLinkButton, {
  type OrganizationLinkKind,
} from './OrganizationLinkButton';
import { taxonomyPresentation } from './OrganizationTaxonomy';
import SaveOrganizationButton from './SaveOrganizationButton';

function ComparisonOrganizationHeader({
  slug,
  name,
  logo,
  saved,
  onToggleBookmark,
}: Pick<ComparisonOrganization, 'slug' | 'name' | 'logo'> & {
  saved: boolean;
  onToggleBookmark: () => void;
}) {
  const nameId = useId();
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <th scope="col" aria-labelledby={nameId}>
      <div className="comparison-profile-heading">
        <a className="comparison-profile-link" href={`/org/${slug}/`}>
          <span className="comparison-profile-logo" aria-hidden="true">
            {logo && !logoFailed ? (
              <img
                src={logo}
                alt=""
                width="76"
                height="48"
                loading="lazy"
                decoding="async"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              name
                .split(/\s+/)
                .slice(0, 2)
                .map((word) => word[0])
                .join('')
            )}
          </span>
          <span id={nameId} className="comparison-profile-name">
            {name}
          </span>
        </a>
        <SaveOrganizationButton
          saved={saved}
          onToggle={onToggleBookmark}
          organizationName={name}
        />
      </div>
    </th>
  );
}

function missingData() {
  return <span className="comparison-missing">Not recorded</span>;
}

function taxonomyBadges(
  values: string[],
  kind: keyof typeof taxonomyPresentation,
) {
  if (!values.length) return missingData();

  return (
    <div className="tag-row">
      {values.map((value) => (
        <span className={taxonomyPresentation[kind].badgeClass} key={value}>
          {value}
        </span>
      ))}
    </div>
  );
}

function externalLink(
  url: string | undefined,
  kind: OrganizationLinkKind,
  name: string,
) {
  return url ? (
    <OrganizationLinkButton href={url} kind={kind} organizationName={name} />
  ) : (
    missingData()
  );
}

const rows: {
  label: string;
  value: (organization: ComparisonOrganization) => ReactNode;
}[] = [
  {
    label: 'Description',
    value: ({ description }) => description || missingData(),
  },
  {
    label: 'Participation years',
    value: ({ years }) => (years.length ? years.join(', ') : missingData()),
  },
  { label: 'Most recent year', value: ({ latestYear }) => latestYear },
  {
    label: 'Categories',
    value: ({ categories, category }) =>
      taxonomyBadges(
        categories?.length ? categories : [category].filter(Boolean),
        'category',
      ),
  },
  {
    label: 'Topics',
    value: ({ topics }) => taxonomyBadges(topics, 'topic'),
  },
  {
    label: 'Technologies',
    value: ({ technologies }) => taxonomyBadges(technologies, 'technology'),
  },
  {
    label: 'Total projects',
    value: ({ totalProjects }) => totalProjects.toLocaleString(),
  },
  {
    label: 'Official website',
    value: ({ website, name }) => externalLink(website, 'website', name),
  },
  {
    label: 'Repository',
    value: ({ repository, name }) =>
      externalLink(
        repository.repositories[0]?.url ?? repository.organizationProfile,
        'repository',
        name,
      ),
  },
];

export default function ComparisonTable({
  organizations,
  bookmarks,
  onToggleBookmark,
}: {
  organizations: readonly ComparisonOrganization[];
  bookmarks: readonly string[];
  onToggleBookmark: (slug: string) => void;
}) {
  const scrollRegion = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const [isScrollable, setIsScrollable] = useState(false);

  useEffect(() => {
    const region = scrollRegion.current;
    const comparisonTable = table.current;
    if (!region || !comparisonTable) return;

    const observer = new ResizeObserver(() =>
      setIsScrollable(region.scrollWidth > region.clientWidth),
    );
    observer.observe(region);
    observer.observe(comparisonTable);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      {isScrollable && (
        <p className="comparison-scroll-hint" id="comparison-scroll-hint">
          Scroll horizontally to see all columns.
        </p>
      )}
      <div
        className="comparison-table-scroll"
        role="region"
        aria-label="Side-by-side organization comparison"
        aria-describedby={isScrollable ? 'comparison-scroll-hint' : undefined}
        ref={scrollRegion}
        tabIndex={0}
      >
        <table
          className="comparison-table"
          ref={table}
          style={{
            minWidth: `calc(var(--comparison-label-width) + ${organizations.length * 14}rem)`,
          }}
        >
          <caption className="sr-only">
            Selected organization profiles and project counts
          </caption>
          <thead>
            <tr>
              <th scope="col">Organization</th>
              {organizations.map(({ slug, name, logo }) => (
                <ComparisonOrganizationHeader
                  key={slug}
                  slug={slug}
                  name={name}
                  logo={logo}
                  saved={bookmarks.includes(slug)}
                  onToggleBookmark={() => onToggleBookmark(slug)}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, value }) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {organizations.map((organization) => (
                  <td key={organization.slug}>{value(organization)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
