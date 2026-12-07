import { identityName, sourceUrl } from './official-records.mjs';

export function applyContributionGuides(organizations, guides = {}) {
  const known = new Set(organizations.map((org) => identityName(org.name)));
  const checked = new Map();
  for (const [name, guide] of Object.entries(guides)) {
    const key = identityName(name);
    if (
      !known.has(key) ||
      checked.has(key) ||
      !sourceUrl(guide.url) ||
      !guide.url.startsWith('https://') ||
      !sourceUrl(guide.evidenceUrl) ||
      !guide.evidenceUrl.startsWith('https://') ||
      !guide.startingPoint?.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(guide.lastChecked ?? '')
    )
      throw new Error(`Invalid contribution guide: ${name}`);
    checked.set(key, guide);
  }
  return organizations.map((org) => {
    const guide = checked.get(identityName(org.name));
    return guide
      ? {
          ...org,
          contributionGuide: guide.url,
          contributionHint: guide.startingPoint,
        }
      : org;
  });
}
