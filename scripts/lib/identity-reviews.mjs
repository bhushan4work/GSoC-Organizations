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
      (review.canonicalSlug !== undefined &&
        (typeof review.canonicalSlug !== 'string' ||
          !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(review.canonicalSlug))) ||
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
    const memberRecords = members.map((key) => records.get(key));
    const participations = memberRecords
      .flatMap((record) => record.participations)
      .sort((a, b) => b.year - a.year);
    if (
      new Set(participations.map((p) => p.year)).size !== participations.length
    )
      throw new Error(
        `Identity review has overlapping years: ${review.canonicalName}`,
      );
    // An old-name contribution remains useful after a reviewed consolidation.
    // Preserve the current destination when present; otherwise inherit only an
    // existing manually verified record, without changing its review metadata.
    const repository = canonical.repository.repositories.length
      ? canonical.repository
      : ([...memberRecords]
          .sort((a, b) => b.latestYear - a.latestYear)
          .find(
            (record) =>
              record.repository.source === 'manual' &&
              record.repository.repositories.some((entry) => entry.verified),
          )?.repository ?? canonical.repository);
    const repositoryUrls = new Set();
    const repositoryEntries = [
      ...repository.repositories,
      ...(repository.source === 'manual'
        ? memberRecords.flatMap((record) =>
            record.repository.source === 'manual'
              ? record.repository.repositories.filter((entry) => entry.verified)
              : [],
          )
        : []),
    ].filter((entry) => {
      const key = entry.url.replace(/\/$/, '');
      if (repositoryUrls.has(key)) return false;
      repositoryUrls.add(key);
      return true;
    });
    const labels = (field) => [
      ...new Set(
        [canonical, ...memberRecords].flatMap((record) => record[field] ?? []),
      ),
    ];
    replacements.set(canonicalKey, {
      ...canonical,
      slug: review.canonicalSlug ?? canonical.slug,
      repository: { ...repository, repositories: repositoryEntries },
      technologies: labels('technologies'),
      topics: labels('topics'),
      categories: labels('categories'),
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
  const published = organizations
    .filter((org) => !removed.has(identityName(org.name)))
    .map((org) => replacements.get(identityName(org.name)) ?? org);
  if (new Set(published.map((org) => org.slug)).size !== published.length)
    throw new Error('Duplicate published organization slug');
  return published;
}
