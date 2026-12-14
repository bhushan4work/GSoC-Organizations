// Published records are collected directly from Google; uncertain names stay separate.
export const DIRECTORY_AVAILABLE = true;

export function isDirectoryPath(pathname) {
  return (
    pathname === '/' ||
    pathname.startsWith('/data/organizations-') ||
    /^\/(?:org|organization-logos|organizations|year|technology|topic|category)(?:\/|$)/.test(
      pathname,
    ) ||
    /^\/(?:years|technologies|topics|categories|shortlist|compare)\/?$/.test(
      pathname,
    ) ||
    /^\/new-in-\d+\/?$/.test(pathname)
  );
}
