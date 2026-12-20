const DAY_MS = 24 * 60 * 60 * 1000;
const REMINDER_DAYS = 7;
const RELEASE_DAYS = 14;
const ISSUE_PROGRESS = new Set(['commented']);
const PULL_PROGRESS = new Set([
  'commented',
  'reopened',
  'ready_for_review',
  'head_ref_force_pushed',
  'reviewed',
]);

const matchesLogin = (user, login) => user?.login?.toLowerCase() === login;

function activityDates(timeline, login, progressEvents) {
  return timeline
    .filter((event) => {
      if (
        !progressEvents.has(event.event) ||
        !matchesLogin(event.user ?? event.actor, login)
      ) {
        return false;
      }

      if (event.event === 'commented') {
        const body = event.body?.trim();
        return body && !/^\/(?:claim|unclaim)$/i.test(body);
      }

      return true;
    })
    .map((event) => event.submitted_at ?? event.created_at);
}

async function lastClaimActivity({ github, timeline, assignee }) {
  const login = assignee.login.toLowerCase();
  const assignments = timeline
    .filter(
      (event) =>
        event.event === 'assigned' && matchesLogin(event.assignee, login),
    )
    .map((event) => event.created_at);
  const assignedAt = Math.max(
    ...assignments.map(Date.parse).filter(Number.isFinite),
  );

  // An issue's updated_at changes for reminders, labels, and other users.
  // Without a recorded assignment date we cannot safely release a claim.
  if (!Number.isFinite(assignedAt)) return null;

  const dates = activityDates(timeline, login, ISSUE_PROGRESS);
  const linkedPulls = new Map();

  for (const event of timeline) {
    const pull = event.source?.issue;
    if (
      event.event === 'cross-referenced' &&
      pull?.pull_request?.url &&
      matchesLogin(pull.user, login)
    ) {
      linkedPulls.set(pull.pull_request.url, pull);
    }
  }

  for (const [url, pull] of linkedPulls) {
    const match = url.match(
      /^https:\/\/api\.github\.com\/repos\/([^/]+)\/([^/]+)\/pulls\/(\d+)$/,
    );
    if (!match) throw new Error('Invalid linked pull request URL.');

    const [, owner, repo, number] = match;
    const [pullTimeline, commits] = await Promise.all([
      github.paginate(github.rest.issues.listEventsForTimeline, {
        owner,
        repo,
        issue_number: Number(number),
        per_page: 100,
      }),
      github.paginate(github.rest.pulls.listCommits, {
        owner,
        repo,
        pull_number: Number(number),
        per_page: 100,
      }),
    ]);

    dates.push(
      pull.created_at,
      ...activityDates(pullTimeline, login, PULL_PROGRESS),
    );
    for (const commit of commits) {
      if (matchesLogin(commit.author, login)) {
        dates.push(commit.commit.author.date);
      }
      if (matchesLogin(commit.committer, login)) {
        dates.push(commit.commit.committer.date);
      }
    }
  }

  return new Date(
    Math.max(assignedAt, ...dates.map(Date.parse).filter(Number.isFinite)),
  );
}

async function run({ github, context, core, now = new Date() }) {
  const { owner, repo } = context.repo;
  const issues = await github.paginate(github.rest.issues.listForRepo, {
    owner,
    repo,
    state: 'open',
    labels: 'in progress',
    per_page: 100,
  });

  for (const issue of issues.filter(({ pull_request }) => !pull_request)) {
    const params = { owner, repo, issue_number: issue.number };
    if (issue.assignees.length === 0) continue;

    for (const assignee of issue.assignees) {
      const login = assignee.login.toLowerCase();
      const { data: current } = await github.rest.issues.get(params);
      if (
        current.state !== 'open' ||
        !current.assignees.some((user) => matchesLogin(user, login))
      )
        continue;

      const timeline = await github.paginate(
        github.rest.issues.listEventsForTimeline,
        { ...params, per_page: 100 },
      );
      let lastActivity;
      try {
        lastActivity = await lastClaimActivity({ github, timeline, assignee });
      } catch (error) {
        core.warning(
          `Issue #${issue.number}: could not verify activity for @${assignee.login}: ${error.message}`,
        );
        continue;
      }

      if (!lastActivity) {
        core.warning(
          `Issue #${issue.number}: no assignment date for @${assignee.login}.`,
        );
        continue;
      }

      const inactiveDays = Math.floor(
        (now.getTime() - lastActivity.getTime()) / DAY_MS,
      );
      const activityKey = lastActivity.toISOString();
      if (inactiveDays < REMINDER_DAYS) continue;

      const marker = `<!-- gsoc-organizations-claim-reminder:${assignee.login}:${activityKey} -->`;
      if (
        inactiveDays < RELEASE_DAYS &&
        timeline.some(
          (event) =>
            matchesLogin(event.user ?? event.actor, 'github-actions[bot]') &&
            event.body?.includes(marker),
        )
      )
        continue;

      // Do not act on an issue that changed while its activity was being read.
      const { data: latest } = await github.rest.issues.get(params);
      if (
        latest.state !== 'open' ||
        latest.updated_at !== current.updated_at ||
        !latest.assignees.some((user) => matchesLogin(user, login))
      ) {
        core.notice(
          `Issue #${issue.number} changed during the inactivity check. It will be checked again on the next run.`,
        );
        continue;
      }

      if (inactiveDays >= RELEASE_DAYS) {
        const { data: updated } = await github.rest.issues.removeAssignees({
          ...params,
          assignees: [assignee.login],
        });

        if (updated.assignees.length === 0) {
          try {
            await github.rest.issues.removeLabel({
              ...params,
              name: 'in progress',
            });
          } catch (error) {
            if (error.status !== 404) throw error;
          }
        }

        await github.rest.issues.createComment({
          ...params,
          body: `<!-- gsoc-organizations-claim-release:${assignee.login}:${activityKey} -->\n♻️ @${assignee.login}, this issue has been released automatically after ${inactiveDays} days without an update. You are welcome to comment \`/claim\` again if it is still available and you are ready to continue.`,
        });
        continue;
      }

      await github.rest.issues.createComment({
        ...params,
        body: `${marker}\n⏳ Hi @${assignee.login}, this is a friendly check-in after ${inactiveDays} days without an update. Please comment with your progress or update a pull request linked to this issue. Claims with no activity for ${RELEASE_DAYS} days are released automatically.`,
      });
    }
  }
}

module.exports = { run, lastClaimActivity };
