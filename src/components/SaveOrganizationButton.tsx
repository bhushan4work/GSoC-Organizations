import OrganizationViewIcon from './OrganizationViewIcon';

export default function SaveOrganizationButton({
  saved,
  onToggle,
  organizationName,
}: {
  saved: boolean;
  onToggle: () => void;
  organizationName?: string;
}) {
  return (
    <button
      className="icon-button save-organization-button"
      type="button"
      aria-label={`Save ${organizationName ?? 'organization'}`}
      aria-pressed={saved}
      title={saved ? 'Remove saved organization' : 'Save organization'}
      onClick={onToggle}
    >
      <OrganizationViewIcon name="bookmark" className="save-icon" />
    </button>
  );
}
