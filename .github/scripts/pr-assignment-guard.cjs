const MARKER = '<!-- gsoc-organizations-assignment-guard -->';

const isOpen = (pull) =>
  pull?.state === 'open' && !pull.merged && !pull.merged_at;

async function run({ github, context, core }) {
  const eventPull = context.payload.pull_request;
  if (!isOpen(eventPull)) return;

  const { owner, repo } = context.repo;
  const contributor = eventPull.user.login;
  if (
    contributor.toLowerCase() === owner.toLowerCase() ||
    contributor.endsWith('[bot]')
  )
    return;

  const params = { owner, repo, pull_number: eventPull.number };
  const result = await github.graphql(
    `query($owner: String!, $repo: String!, $number: Int!) {
      repository(owner: $owner, name: $repo) {
        pullRequest(number: $number) {
          state
          merged
          headRefOid
          body
          closingIssuesReferences(first: 25) {
            nodes {
              number
              state
              repository { nameWithOwner }
              assignees(first: 50) { nodes { login } }
            }
          }
        }
      }
    }`,
    { owner, repo, number: eventPull.number },
  );
  const checked = result.repository.pullRequest;
  if (!checked || checked.state !== 'OPEN' || checked.merged) return;

  const repository = `${owner}/${repo}`.toLowerCase();
  const linkedIssues = checked.closingIssuesReferences.nodes.filter(
    (issue) => issue.repository.nameWithOwner.toLowerCase() === repository,
  );
  const problems = [];
  if (linkedIssues.length === 0) {
    problems.push(
      'The pull-request description does not close an issue in this repository. Add `Closes #ISSUE_NUMBER` after claiming the issue.',
    );
  }
  for (const issue of linkedIssues) {
    if (issue.state !== 'OPEN') {
      problems.push(`Issue #${issue.number} is not open.`);
    } else if (
      !issue.assignees.nodes.some(
        ({ login }) => login.toLowerCase() === contributor.toLowerCase(),
      )
    ) {
      problems.push(
        `@${contributor} is not assigned to issue #${issue.number}.`,
      );
    }
  }
  if (problems.length === 0) return;

  // A queued run may outlive a merge, an edit, or another push.
  const { data: current } = await github.rest.pulls.get(params);
  if (
    !isOpen(current) ||
    current.head.sha !== checked.headRefOid ||
    (current.body || '') !== (checked.body || '')
  ) {
    core.notice('The pull request changed or is no longer open; skipping.');
    return;
  }

  // Close first so the comment describes an action that actually happened.
  try {
    const { data: closed } = await github.rest.pulls.update({
      ...params,
      state: 'closed',
    });
    if (closed.state !== 'closed' || closed.merged || closed.merged_at) return;
  } catch (error) {
    const { data: latest } = await github.rest.pulls.get(params);
    if (!isOpen(latest)) return;
    throw error;
  }

  const comments = await github.paginate(github.rest.issues.listComments, {
    owner,
    repo,
    issue_number: eventPull.number,
    per_page: 100,
  });
  if (comments.some(({ body }) => body?.includes(MARKER))) return;

  // Never post a rejection on a merged PR, even if it merged during this run.
  const { data: latest } = await github.rest.pulls.get(params);
  if (latest.state !== 'closed' || latest.merged || latest.merged_at) return;

  await github.rest.issues.createComment({
    owner,
    repo,
    issue_number: eventPull.number,
    body: `${MARKER}\nThanks for contributing, @${contributor}. This pull request has been closed because it does not follow the issue-assignment workflow:\n\n${problems.map((problem) => `- ${problem}`).join('\n')}\n\nComment \`/claim\` on an unassigned issue first. Then ensure the pull-request description contains \`Closes #ISSUE_NUMBER\` and reopen this pull request. The bot will check it again automatically.`,
  });
}

module.exports = { run };
