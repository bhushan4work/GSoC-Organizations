import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const { run } = require('../../.github/scripts/pr-assignment-guard.cjs');

function fixture() {
  const eventPull = {
    number: 498,
    state: 'open',
    merged: false,
    merged_at: null as string | null,
    head: { sha: 'current-head' },
    body: 'Closes #339',
    user: { login: 'contributor' },
  };
  const current = { ...eventPull, head: { ...eventPull.head } };
  const issue = {
    number: 339,
    state: 'OPEN',
    repository: { nameWithOwner: 'owner/repository' },
    assignees: { nodes: [{ login: 'contributor' }] },
  };
  const checked = {
    state: 'OPEN',
    merged: false,
    headRefOid: current.head.sha,
    body: current.body,
    closingIssuesReferences: { nodes: [issue] },
  };
  const comments: { body: string }[] = [];
  const github = {
    graphql: vi.fn(async () => ({
      repository: { pullRequest: checked },
    })),
    rest: {
      pulls: {
        get: vi.fn(async () => ({ data: { ...current } })),
        update: vi.fn(async () => {
          current.state = 'closed';
          return { data: { ...current } };
        }),
      },
      issues: {
        listComments: vi.fn(),
        createComment: vi.fn(async () => ({})),
      },
    },
    paginate: vi.fn(async () => comments),
  };
  const context = {
    repo: { owner: 'owner', repo: 'repository' },
    payload: { pull_request: eventPull },
  };
  const core = { notice: vi.fn() };
  return {
    github,
    context,
    core,
    eventPull,
    current,
    checked,
    issue,
    comments,
  };
}

function expectNoWrites(f: ReturnType<typeof fixture>) {
  expect(f.github.rest.pulls.update).not.toHaveBeenCalled();
  expect(f.github.rest.issues.createComment).not.toHaveBeenCalled();
}

describe('PR assignment guard', () => {
  it.each([false, true])(
    'ignores edits on a closed PR (merged: %s)',
    async (merged) => {
      const f = fixture();
      f.eventPull.state = 'closed';
      f.eventPull.merged = merged;
      f.issue.state = 'CLOSED';
      await run(f);
      expectNoWrites(f);
      expect(f.github.graphql).not.toHaveBeenCalled();
    },
  );

  it('ignores a merged PR even when a queued event says it is open', async () => {
    const f = fixture();
    f.checked.state = 'MERGED';
    f.checked.merged = true;
    f.issue.state = 'CLOSED';
    await run(f);
    expectNoWrites(f);
  });

  it('rechecks a PR that merged while its issues were being checked', async () => {
    const f = fixture();
    f.issue.state = 'CLOSED';
    f.current.state = 'closed';
    f.current.merged = true;
    await run(f);
    expectNoWrites(f);
  });

  it('leaves a correctly claimed open PR alone', async () => {
    const f = fixture();
    f.issue.assignees.nodes[0].login = 'Contributor';
    await run(f);
    expectNoWrites(f);
  });

  it('closes an unassigned open PR before explaining the problem', async () => {
    const f = fixture();
    f.issue.assignees.nodes = [];
    await run(f);
    expect(f.github.rest.pulls.update).toHaveBeenCalledWith({
      owner: 'owner',
      repo: 'repository',
      pull_number: 498,
      state: 'closed',
    });
    expect(f.github.rest.issues.createComment).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.stringContaining(
          '@contributor is not assigned to issue #339.',
        ),
      }),
    );
    expect(f.github.rest.pulls.update.mock.invocationCallOrder[0]).toBeLessThan(
      f.github.rest.issues.createComment.mock.invocationCallOrder[0],
    );
  });

  it('still rejects a closed issue linked to an open, unmerged PR', async () => {
    const f = fixture();
    f.issue.state = 'CLOSED';
    await run(f);
    expect(f.github.rest.issues.createComment).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.stringContaining('Issue #339 is not open.'),
      }),
    );
  });

  it('requires a closing issue reference in this repository', async () => {
    const f = fixture();
    f.issue.repository.nameWithOwner = 'another/repository';
    await run(f);
    expect(f.github.rest.issues.createComment).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.stringContaining('does not close an issue'),
      }),
    );
  });

  it.each(['body', 'head'])('does not act on a stale %s', async (field) => {
    const f = fixture();
    f.issue.assignees.nodes = [];
    if (field === 'body') f.current.body = 'Closes #344';
    else f.current.head.sha = 'new-head';
    await run(f);
    expectNoWrites(f);
  });

  it('does not comment when a merge wins the race with closing', async () => {
    const f = fixture();
    f.issue.assignees.nodes = [];
    f.github.rest.pulls.update.mockImplementation(async () => {
      f.current.state = 'closed';
      f.current.merged = true;
      return { data: { ...f.current } };
    });
    await run(f);
    expect(f.github.rest.issues.createComment).not.toHaveBeenCalled();
  });

  it('handles a rejected close when the PR was just merged', async () => {
    const f = fixture();
    f.issue.assignees.nodes = [];
    f.github.rest.pulls.update.mockImplementation(async () => {
      f.current.state = 'closed';
      f.current.merged_at = '2026-12-06T21:49:30Z';
      throw new Error('Pull request already merged');
    });
    await run(f);
    expect(f.github.rest.issues.createComment).not.toHaveBeenCalled();
  });

  it('does not hide API errors while the PR remains open', async () => {
    const f = fixture();
    f.issue.assignees.nodes = [];
    f.github.rest.pulls.update.mockRejectedValue(new Error('Access denied'));
    await expect(run(f)).rejects.toThrow('Access denied');
    expect(f.github.rest.issues.createComment).not.toHaveBeenCalled();
  });

  it.each(['merged', 'reopened'])(
    'does not comment if the PR is %s while comments are loaded',
    async (state) => {
      const f = fixture();
      f.issue.assignees.nodes = [];
      f.github.paginate.mockImplementation(async () => {
        if (state === 'merged') f.current.merged = true;
        else f.current.state = 'open';
        return [];
      });
      await run(f);
      expect(f.github.rest.issues.createComment).not.toHaveBeenCalled();
    },
  );

  it('does not duplicate an earlier assignment comment', async () => {
    const f = fixture();
    f.issue.assignees.nodes = [];
    f.comments.push({ body: '<!-- gsoc-organizations-assignment-guard -->' });
    await run(f);
    expect(f.github.rest.pulls.update).toHaveBeenCalled();
    expect(f.github.rest.issues.createComment).not.toHaveBeenCalled();
  });

  it.each(['OWNER', 'dependabot[bot]'])(
    'preserves the exemption for %s',
    async (login) => {
      const f = fixture();
      f.eventPull.user.login = login;
      await run(f);
      expectNoWrites(f);
      expect(f.github.graphql).not.toHaveBeenCalled();
    },
  );
});
