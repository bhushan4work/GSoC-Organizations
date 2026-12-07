import fs from 'node:fs';
import { hash } from './lib/runtime-data.mjs';
const organizations = JSON.parse(
  fs.readFileSync('src/data/organizations.json', 'utf8'),
);
const logos = JSON.parse(fs.readFileSync('data/logo-assets.json', 'utf8'));
const names = new Set();
const slugs = new Set();
const errors = [];
for (const org of organizations) {
  const key = org.name.normalize('NFC').trim().toLowerCase();
  if (!org.name || !org.slug || !org.category)
    errors.push(`${org.name}: missing required field`);
  if (names.has(key) || slugs.has(org.slug))
    errors.push(`${org.name}: duplicate name or slug`);
  names.add(key);
  slugs.add(org.slug);
  if (org.logo) {
    const file = `public${org.logo}`;
    if (
      !/^\/organization-logos\/[a-z0-9-]+-[a-f0-9]{16}\.(png|jpg|webp|gif|svg)$/.test(
        org.logo,
      ) ||
      !fs.existsSync(file) ||
      hash(fs.readFileSync(file)) !== logos[org.slug]?.sha256
    )
      errors.push(`${org.name}: invalid cached image`);
  }
  if (
    org.years.length !== new Set(org.years).size ||
    org.totalProjects !==
      org.participations.reduce((sum, p) => sum + p.projects.length, 0) ||
    org.participationCount !== org.participations.length
  )
    errors.push(`${org.name}: incorrect participation totals`);
  for (const p of org.participations) {
    if (
      p.projectCount !== p.projects.length ||
      !p.archiveUrl?.startsWith('https://summerofcode.withgoogle.com/archive/')
    )
      errors.push(`${org.name}: invalid participation`);
    for (const project of p.projects)
      if (
        !project.title ||
        !project.projectUrl?.startsWith(
          'https://summerofcode.withgoogle.com/archive/',
        )
      )
        errors.push(`${org.name}: invalid project`);
  }
  for (const field of ['technologies', 'topics', 'categories']) {
    const tags = org[field];
    if (new Set(tags.map((t) => t.toLowerCase())).size !== tags.length)
      errors.push(`${org.name}: duplicate ${field}`);
  }
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(
  `Validated ${organizations.length} profiles; only explicitly reviewed identities are consolidated.`,
);
