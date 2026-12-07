import { identityName, sourceUrl } from './official-records.mjs';

export function applyIdentityReviews(organizations, reviews = []) {
  const records = new Map(
    organizations.map((org) => [identityName(org.name), org]),
  );
  const reviewed = new Set();
  const replacements = new Map();
  const removed = new Set();
  for (const review of reviews) {
    const members = review.members?.map(identityName);
    const canonicalKey = identityName(review.canonicalName ?? '');
    if (
      !members ||
      members.length < 2 ||
      new Set(members).size !== members.length ||
      !members.includes(canonicalKey) ||
      members.some((key) => !records.has(key) || reviewed.has(key)) ||
      !review.reason?.trim() ||
      !Array.isArray(review.evidenceUrls) ||
      !review.evidenceUrls.length ||
      review.evidenceUrls.some(
        (url) => !sourceUrl(url) || !url.startsWith('https://'),
      ) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(review.lastChecked ?? '')
    )
      throw new Error(`Invalid identity review: ${review.canonicalName}`);
    const canonical = records.get(canonicalKey);
    const participations = members
      .flatMap((key) => records.get(key).participations)
      .sort((a, b) => b.year - a.year);
    if (
      new Set(participations.map((p) => p.year)).size !== participations.length
    )
      throw new Error(
        `Identity review has overlapping years: ${review.canonicalName}`,
      );
    replacements.set(canonicalKey, {
      ...canonical,
      historicalNames: members.map((key) => records.get(key).name),
      identityEvidence: review.evidenceUrls,
      participations,
      years: participations.map((p) => p.year),
      latestYear: participations[0].year,
      participationCount: participations.length,
      totalProjects: participations.reduce((sum, p) => sum + p.projectCount, 0),
    });
    for (const key of members) {
      reviewed.add(key);
      if (key !== canonicalKey) removed.add(key);
    }
  }
  return organizations
    .filter((org) => !removed.has(identityName(org.name)))
    .map((org) => replacements.get(identityName(org.name)) ?? org);
}
