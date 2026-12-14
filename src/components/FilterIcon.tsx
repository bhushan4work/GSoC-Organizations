const accent = 'var(--icon-accent, #e87935)';
const topicAccent = 'var(--icon-accent, #c96f42)';

const icons = {
  filters: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
      <circle cx="9" cy="6" r="2" fill={accent} />
      <circle cx="15" cy="12" r="2" fill={accent} />
      <circle cx="10" cy="18" r="2" fill={accent} />
    </>
  ),
  quick: (
    <>
      <path d="M4 5h16l-6.2 7.1v5.2l-3.6 1.9v-7.1L4 5Z" />
      <path
        d="m17.4 14.5 1.1 2.2 2.4.3-1.8 1.7.5 2.4-2.2-1.2-2.1 1.2.4-2.4-1.7-1.7 2.4-.3 1-2.2Z"
        fill={accent}
        strokeWidth="1.4"
      />
    </>
  ),
  year: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
      <path d="M7.5 3v4M16.5 3v4M3.5 9.5h17" />
      <path d="M7.5 13h3v3h-3z" fill={accent} strokeWidth="1.4" />
      <path d="M13.5 13h3M13.5 16h3" />
    </>
  ),
  category: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" fill={accent} />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  technology: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m7 9 3 3-3 3" />
      <path d="M13 15h4" stroke={accent} />
    </>
  ),
  topic: (
    <>
      <path d="M4 3h6a2 2 0 0 1 1.4.6l8.5 8.5a2 2 0 0 1 0 2.8l-5 5a2 2 0 0 1-2.8 0l-8.5-8.5A2 2 0 0 1 3 10V4a1 1 0 0 1 1-1Z" />
      <circle cx="7.5" cy="7.5" r="1.3" fill={topicAccent} stroke="none" />
    </>
  ),
};

export default function FilterIcon({
  name,
  className = 'filter-section-icon',
}: {
  name: keyof typeof icons;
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
      {icons[name]}
    </svg>
  );
}
