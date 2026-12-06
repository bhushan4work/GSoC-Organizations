import { useEffect, useRef, useState } from 'react';
import type { OrganizationSummary } from '../types';

const prefetchedProfiles = new Set<string>();

type Props = {
  organization: OrganizationSummary;
  bookmarked: boolean;
  priority?: boolean;
  onBookmark: (slug: string) => void;
};

export default function OrganizationCard({
  organization,
  bookmarked,
  priority = false,
  onBookmark,
}: Props) {
  const logoRef = useRef<HTMLImageElement>(null);
  const [logoStatus, setLogoStatus] = useState<
    'loading' | 'loaded' | 'fallback'
  >(organization.logo ? 'loading' : 'fallback');
  const profileUrl = `/org/${organization.slug}/`;
  const initials = organization.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('');

  useEffect(() => {
    const image = logoRef.current;
    if (!image?.complete) return;
    setLogoStatus(image.naturalWidth > 0 ? 'loaded' : 'fallback');
  }, []);

  function openProfile() {
    window.open(profileUrl, '_blank', 'noopener,noreferrer');
  }

  function prefetchProfile() {
    if (prefetchedProfiles.has(profileUrl)) return;

    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.as = 'document';
    link.href = profileUrl;
    link.dataset.organizationProfilePrefetch = organization.slug;
    document.head.append(link);
    prefetchedProfiles.add(profileUrl);
  }

  return (
    <article
      className="org-card"
      onPointerEnter={prefetchProfile}
      onPointerDown={prefetchProfile}
      onFocusCapture={prefetchProfile}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('a, button')) return;
        openProfile();
      }}
    >
      <div className="org-card-topline">
        <div className={`org-logo is-${logoStatus}`} aria-hidden="true">
          {organization.logo && (
            <img
              ref={logoRef}
              src={organization.logo}
              alt=""
              width="132"
              height="132"
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
              decoding="async"
              onLoad={() => setLogoStatus('loaded')}
              onError={(event) => {
                event.currentTarget.hidden = true;
                setLogoStatus('fallback');
              }}
            />
          )}
          <span>{initials}</span>
        </div>
        <button
          className={`bookmark-button ${bookmarked ? 'is-bookmarked' : ''}`}
          type="button"
          aria-label={
            bookmarked
              ? `Remove ${organization.name} from saved organizations`
              : `Save ${organization.name}`
          }
          title={bookmarked ? 'Remove saved organization' : 'Save organization'}
          aria-pressed={bookmarked}
          onClick={() => onBookmark(organization.slug)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7.25 3.5h9.5c.97 0 1.75.78 1.75 1.75v15.1L12 16.4l-6.5 3.95V5.25c0-.97.78-1.75 1.75-1.75Z" />
          </svg>
        </button>
      </div>
      <div className="org-card-body">
        <div className="tag-row">
          {(organization.categories?.length
            ? organization.categories
            : [organization.category]
          ).map((category) => (
            <span className="category-label" key={category}>
              {category}
            </span>
          ))}
        </div>
        <h2>
          <a href={profileUrl} target="_blank" rel="noreferrer">
            {organization.name}
          </a>
        </h2>
        <p>
          {organization.description ||
            'No description is available in the source archive.'}
        </p>
        <div className="year-row" aria-label="Participation years">
          {organization.years.map((year) => (
            <span key={year}>{year}</span>
          ))}
        </div>
        <div className="tag-row" aria-label="Technologies">
          {organization.technologies.map((technology) => (
            <span className="tag" key={technology}>
              {technology}
            </span>
          ))}
        </div>
      </div>
      <dl className="card-metrics">
        <div>
          <dt>Projects</dt>
          <dd>{organization.totalProjects}</dd>
        </div>
        <div>
          <dt>Participations</dt>
          <dd>{organization.participationCount}</dd>
        </div>
      </dl>
    </article>
  );
}
