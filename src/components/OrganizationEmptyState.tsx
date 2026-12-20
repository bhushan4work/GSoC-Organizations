import type { ReactNode } from 'react';
import OrganizationViewIcon, {
  type OrganizationViewIconName,
} from './OrganizationViewIcon';

export default function OrganizationEmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon: OrganizationViewIconName;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon" aria-hidden="true">
        <OrganizationViewIcon name={icon} />
      </div>
      <h2>{title}</h2>
      <p>{description}</p>
      {children}
    </div>
  );
}
