import type { TaxonomyHubKind } from '../lib/hubs';
import type { OrganizationSummary } from '../types';
import FilterIcon from './FilterIcon';

export const taxonomyPresentation = {
  category: {
    title: 'Categories',
    badgeClass: 'category-label',
  },
  technology: {
    title: 'Technologies',
    badgeClass: 'tag',
  },
  topic: {
    title: 'Topics',
    badgeClass: 'tag muted',
  },
};

export function TaxonomyLabel({
  kind,
  id,
}: {
  kind: TaxonomyHubKind;
  id?: string;
}) {
  const { title } = taxonomyPresentation[kind];
  return (
    <span className="taxonomy-label" id={id}>
      <FilterIcon className="taxonomy-icon" name={kind} />
      {title}
    </span>
  );
}

export default function OrganizationTaxonomy({
  organization,
  facetHref,
  cardProfileHref,
}: {
  organization: OrganizationSummary;
  facetHref?: (kind: TaxonomyHubKind, value: string) => string;
  cardProfileHref?: string;
}) {
  const groups = [
    {
      kind: 'category',
      values: organization.categories?.length
        ? organization.categories
        : [organization.category],
    },
    { kind: 'technology', values: organization.technologies },
    { kind: 'topic', values: organization.topics },
  ] as const;

  return (
    <div className="organization-taxonomy">
      {groups.map(({ kind, values }) => {
        if (!values.length) return null;
        const { badgeClass, title } = taxonomyPresentation[kind];
        const groupId = `${organization.slug}-${kind}`;
        const visibleValues =
          cardProfileHref && kind !== 'category' ? values.slice(0, 3) : values;
        const hiddenCount = values.length - visibleValues.length;

        return (
          <div
            className="taxonomy-group"
            id={groupId}
            role="group"
            aria-labelledby={`${groupId}-label`}
            key={kind}
          >
            <TaxonomyLabel kind={kind} id={`${groupId}-label`} />
            <div className="tag-row">
              {visibleValues.map((value) =>
                facetHref ? (
                  <a
                    className={badgeClass}
                    href={facetHref(kind, value)}
                    key={value}
                  >
                    {value}
                  </a>
                ) : (
                  <span className={badgeClass} key={value}>
                    {value}
                  </span>
                ),
              )}
              {cardProfileHref && hiddenCount > 0 && (
                <a
                  className="taxonomy-more"
                  href={`${cardProfileHref}#${groupId}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`See all ${title.toLowerCase()} for ${organization.name}`}
                >
                  +{hiddenCount} more
                </a>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
