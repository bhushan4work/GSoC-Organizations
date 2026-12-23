import { COMPARISON_LIMIT, comparisonPath } from './comparison';
import { pathWithOrganizationSlugs } from './organization-slugs';
import { SHORTLIST_PATH } from './saved-organizations';

const site = 'https://gsocorganizations.xyz';
export const ORGANIZATION_API_URL = `${site}/api/organizations.json`;

export const organizationPromptOptions = [
  {
    value: 'beginner',
    label: 'Absolute beginner',
    description:
      'I’m starting from scratch and want to discover what to learn.',
  },
  {
    value: 'intermediate',
    label: 'Intermediate',
    description: 'I know some languages or tools and want to find a good fit.',
  },
] as const;

export type OrganizationPromptLevel =
  (typeof organizationPromptOptions)[number]['value'];

const exampleSlugs = ['slug-one', 'slug-two'];
const comparisonExample = site + comparisonPath(exampleSlugs);
const shortlistExample =
  site + pathWithOrganizationSlugs(SHORTLIST_PATH, exampleSlugs);

const beginner = `Act as my Google Summer of Code (GSoC) preparation mentor. I am an absolute beginner, starting from scratch and open to learning my first technology.

My interests: [e.g. web, science, education, or unsure]
My learning goals: [what I would like to build or learn]
Time available each week: [hours, or unsure]

Treat unfilled brackets as unanswered. Ask up to three short questions about my interests, goals and available time, then wait for my answers. Help me discover a suitable learning path without requiring a current technology stack. For each recommended organization, explain what to learn first and suggest a realistic small contribution to explore.`;

const intermediate = `Act as my Google Summer of Code (GSoC) preparation mentor. I have some programming experience and want to find organizations that fit my skills.

Languages, frameworks and tools I know: [e.g. Python, JavaScript, Git]
Areas or projects I enjoy: [e.g. data science, web, dev tools]
Skills I want to learn and time available each week: [optional]

Treat unfilled brackets as unanswered. Ask up to three short questions about my current skills, interests and goals, then wait for my answers. Match my stack and interests against the directory, distinguish skills I can reuse from skills I need to learn, and suggest a practical contribution starting point.`;

export function organizationPrompt(level: OrganizationPromptLevel): string {
  return `${level === 'beginner' ? beginner : intermediate}

Use the GSoC Organizations directory as your data source:
${ORGANIZATION_API_URL}
API documentation: ${site}/api/

For an efficient search:
- If you have a code or data-analysis tool, fetch the JSON once and filter it in code. Use technologies, topics, categories, years, latestYear, totalProjects and available repository links. Keep the full dataset in the tool workspace and pass at most 12 relevant candidate summaries into the conversation.
- If you cannot access the API reliably, ask me to download and attach the JSON file or paste relevant records from it before recommending organizations.
- Prioritize relevant, recently participating organizations with accessible source links. Verify newcomer resources through the official project website or repository when needed. Treat participation and project counts as historical evidence and mark any unverified assumptions.

Return a concise ranked shortlist of 3–5 organizations, with the exact organization name, why it fits me, relevant technologies, recent participation, a repository or website link when available, and a concrete first step. When fewer matches are supported, explain the gap and ask for more context.

End with clickable Markdown links to the same shortlist and side-by-side comparison:
View shortlist: ${shortlistExample}
Compare organizations: ${comparisonExample}

Replace the example slugs with the exact slug values from the API, in recommendation order, separated by commas. Use 2–${COMPARISON_LIMIT} distinct valid slugs for a comparison. If only one match is supported, link its profile at ${site}/org/{slug}/ instead. Keep URLs and recommendations grounded in the retrieved records. Confirm current program participation at https://summerofcode.withgoogle.com/archive when current-year eligibility matters.`;
}
