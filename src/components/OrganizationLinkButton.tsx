import OrganizationViewIcon from './OrganizationViewIcon';

const links = {
  website: { label: 'Official website', buttonClass: 'secondary-button' },
  repository: { label: 'Repository', buttonClass: 'primary-button' },
};

export type OrganizationLinkKind = keyof typeof links;

export default function OrganizationLinkButton({
  kind,
  href,
  organizationName,
}: {
  kind: OrganizationLinkKind;
  href: string;
  organizationName?: string;
}) {
  const { label, buttonClass } = links[kind];

  return (
    <a
      className={`button ${buttonClass} organization-link-button`}
      href={href}
      target="_blank"
      rel="noreferrer"
    >
      <OrganizationViewIcon name={kind} className="view-action-icon" />
      {label}
      {organizationName && (
        <span className="sr-only">
          {' '}
          for {organizationName} (opens in a new tab)
        </span>
      )}
    </a>
  );
}
