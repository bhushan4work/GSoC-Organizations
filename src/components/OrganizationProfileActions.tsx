import { profileAliases } from '../data/published-routes.json';
import type { ComparisonSelection } from '../lib/comparison';
import { useSavedOrganizations } from '../lib/saved-organizations';
import { ComparisonLink, ComparisonToggle } from './ComparisonControls';
import { SavedOrganizationsLink } from './OrganizationListLinks';
import SaveOrganizationButton from './SaveOrganizationButton';
import { ShareLinkButton, ShareLinkNotice, useShareLink } from './ShareLink';

export function ProfileOrganizationHeading({
  organization,
}: {
  organization: ComparisonSelection;
}) {
  const { bookmarks, toggleBookmark } = useSavedOrganizations(profileAliases);
  const { copyShareLink, copyResult } = useShareLink(
    `/org/${organization.slug}/`,
  );

  return (
    <>
      <div className="profile-title-row">
        <h1>{organization.name}</h1>
        <div
          className="profile-action-buttons"
          role="group"
          aria-label="Organization actions"
        >
          <ShareLinkButton onCopy={copyShareLink} iconOnly />
          <ComparisonToggle organization={organization} />
          <SaveOrganizationButton
            saved={bookmarks.includes(organization.slug)}
            onToggle={() => toggleBookmark(organization.slug)}
          />
        </div>
      </div>
      <ShareLinkNotice result={copyResult} />
    </>
  );
}

export function ProfileOrganizationLinks() {
  const { bookmarks } = useSavedOrganizations(profileAliases);

  return (
    <nav className="toolbar-actions" aria-label="Organization lists">
      <ComparisonLink />
      <SavedOrganizationsLink count={bookmarks.length} />
    </nav>
  );
}
