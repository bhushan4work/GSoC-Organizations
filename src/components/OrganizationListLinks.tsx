import { SHORTLIST_PATH } from '../lib/saved-organizations';
import OrganizationViewIcon from './OrganizationViewIcon';

export function AllOrganizationsLink() {
  return (
    <a
      className="button secondary-button organization-list-link"
      href="/"
      data-organization-view="all"
    >
      <OrganizationViewIcon
        name="browse"
        className="save-icon all-organizations-icon"
      />
      All organizations
    </a>
  );
}

export function SavedOrganizationsLink({ count }: { count: number }) {
  return (
    <a
      className="button secondary-button organization-list-link"
      href={SHORTLIST_PATH}
      data-organization-view="saved"
    >
      <OrganizationViewIcon name="bookmark" className="save-icon" />
      Saved organizations
      {count > 0 && <span className="organization-count-badge">{count}</span>}
    </a>
  );
}
