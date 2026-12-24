const shapes = {
  sparkles: (
    <>
      <path d="M10.5 3 12.8 9.2 19 11.5 12.8 13.8 10.5 20 8.2 13.8 2 11.5 8.2 9.2 10.5 3Z" />
      <path d="M19 3v4M17 5h4M20 16v4M18 18h4" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="12" height="13" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2" />
    </>
  ),
  compare: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M12 5v14" />
    </>
  ),
  browse: (
    <>
      <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1" />
      <rect x="14" y="3.5" width="6.5" height="6.5" rx="1" />
      <rect x="3.5" y="14" width="6.5" height="6.5" rx="1" />
      <rect x="14" y="14" width="6.5" height="6.5" rx="1" />
    </>
  ),
  bookmark: (
    <path d="M7.25 3.5h9.5c.97 0 1.75.78 1.75 1.75v15.1L12 16.4l-6.5 3.95V5.25c0-.97.78-1.75 1.75-1.75Z" />
  ),
  search: (
    <>
      <circle cx="10.75" cy="10.75" r="6.75" />
      <path d="m15.75 15.75 4.25 4.25" />
    </>
  ),
  share: (
    <>
      <path d="m8.25 10.7 7.5-4.4m-7.5 7 7.5 4.4" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
    </>
  ),
  website: (
    <>
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3 12h18" />
    </>
  ),
  repository: (
    <>
      <path d="M4.5 19V5a2 2 0 0 1 2-2h13v18h-13a2 2 0 0 1 0-4h13" />
      <path d="M9 7.5h6M9 11h4" />
    </>
  ),
};

export type OrganizationViewIconName = keyof typeof shapes;

export default function OrganizationViewIcon({
  name,
  className,
}: {
  name: OrganizationViewIconName;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {shapes[name]}
    </svg>
  );
}
