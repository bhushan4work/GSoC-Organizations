import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const { accepted, run } = require('../../.github/scripts/cla.cjs');
const phrase = 'I have read and agree to the Contributor License Agreement';

function fixture() {
  const pull = {
    number: 484,
    state: 'open',
    user: { login: 'contributor', type: 'User' },
    head: { sha: 'current-head' },
  };
  const records: any[] = [];
  const comments: any[] = [];
  const pulls = [pull];
  const rest = {
    pulls: {
      get: vi.fn(async ({ pull_number }) => ({
        data: pulls.find((item) => item.number === pull_number)!,
      })),
      list: vi.fn(),
    },
    repos: {
      getContent: vi.fn(async () => ({
        data: {
          sha: 'file-sha',
          content: Buffer.from(JSON.stringify(records)).toString('base64'),
        },
      })),
      createOrUpdateFileContents: vi.fn(async ({ content }) => {
        records.splice(
          0,
          records.length,
          ...JSON.parse(Buffer.from(content, 'base64').toString('utf8')),
        );
      }),
      createCommitStatus: vi.fn(async () => ({})),
    },
    issues: {
      listComments: vi.fn(),
      createComment: vi.fn(async () => ({})),
    },
  };
  const github = {
    rest,
    paginate: vi.fn(async (method: unknown) => {
      if (method === rest.pulls.list) return pulls;
      if (method === rest.issues.listComments) return comments;
      throw new Error('Unexpected pagination');
    }),
  };
  const core = { notice: vi.fn() };
  const context = {
    repo: { owner: 'maintainer', repo: 'repository' },
    eventName: 'pull_request_target',
    payload: { pull_request: { number: pull.number } } as any,
  };
  const acceptance = {
    user: pull.user,
    body: `${phrase}\r\n`,
    created_at: '2026-12-01T17:31:14Z',
    updated_at: '2026-12-01T17:31:14Z',
  };
  return { github, core, context, records, comments, pull, pulls, acceptance };
}

describe('CLA acceptance and recovery', () => {
  it.each([phrase, `${phrase}\r\n`, `  ${phrase}\n`])(
    'accepts the complete statement with surrounding whitespace: %s',
    (body) => expect(accepted(body)).toBe(true),
  );

  it.each([`> ${phrase}`, `I disagree. ${phrase}`, `\`${phrase}\``, '', null])(
    'does not treat quoted, partial, or other text as consent: %s',
    (body) => expect(accepted(body)).toBe(false),
  );

  it('recovers a skipped CRLF acceptance with its original timestamp', async () => {
    const f = fixture();
    f.comments.push(f.acceptance);
    await run(f);
    expect(f.records).toEqual([
      {
        login: 'contributor',
        signedAt: '2026-12-01T17:31:14Z',
        claVersion: '1.0',
        pullRequest: 484,
      },
    ]);
    expect(f.github.rest.repos.createCommitStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        sha: 'current-head',
        context: 'CLA / signed',
        state: 'success',
      }),
    );
  });

  it('recognizes an existing signature across username capitalization', async () => {
    const f = fixture();
    f.records.push({ login: 'Contributor', claVersion: '1.0' });
    await run(f);
    expect(
      f.github.rest.repos.createOrUpdateFileContents,
    ).not.toHaveBeenCalled();
    expect(f.github.rest.issues.createComment).not.toHaveBeenCalled();
    expect(f.github.rest.repos.createCommitStatus).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'success' }),
    );
  });

  it('requires the current agreement version and ignores another user signing', async () => {
    const f = fixture();
    f.records.push({ login: 'contributor', claVersion: '0.9' });
    f.comments.push({
      ...f.acceptance,
      user: { login: 'maintainer', type: 'User' },
    });
    await run(f);
    expect(
      f.github.rest.repos.createOrUpdateFileContents,
    ).not.toHaveBeenCalled();
    expect(f.github.rest.repos.createCommitStatus).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'failure' }),
    );
  });

  it('ignores comments by non-authors and bots without performing any writes', async () => {
    const f = fixture();
    f.context.eventName = 'issue_comment';
    f.context.payload = {
      issue: { number: 484, pull_request: {} },
      comment: { ...f.acceptance, user: { login: 'stranger', type: 'User' } },
    };
    await run(f);
    f.context.payload.comment.user = { login: 'contributor', type: 'Bot' };
    await run(f);
    expect(f.github.rest.repos.createCommitStatus).not.toHaveBeenCalled();
    expect(
      f.github.rest.repos.createOrUpdateFileContents,
    ).not.toHaveBeenCalled();
  });

  it('handles an edited acceptance and refreshes the authors other open PRs', async () => {
    const f = fixture();
    f.context.eventName = 'issue_comment';
    f.context.payload = {
      action: 'edited',
      issue: { number: 484, pull_request: {} },
      comment: f.acceptance,
    };
    f.acceptance.updated_at = '2026-12-05T12:00:00Z';
    f.comments.push(f.acceptance);
    f.pulls.push({ ...f.pull, number: 485, head: { sha: 'other-head' } });
    f.pulls.push({
      ...f.pull,
      number: 486,
      user: { login: 'someone-else', type: 'User' },
    });
    await run(f);
    expect(f.records[0].signedAt).toBe('2026-12-05T12:00:00Z');
    expect(f.github.rest.repos.createCommitStatus).toHaveBeenCalledTimes(2);
    expect(f.github.rest.repos.createCommitStatus).toHaveBeenCalledWith(
      expect.objectContaining({ sha: 'other-head', state: 'success' }),
    );
    expect(
      f.github.rest.repos.createOrUpdateFileContents,
    ).toHaveBeenCalledTimes(1);
  });

  it('preserves another contributors record after a simultaneous write', async () => {
    const f = fixture();
    f.comments.push(f.acceptance);
    f.github.rest.repos.createOrUpdateFileContents.mockImplementationOnce(
      async () => {
        f.records.push({ login: 'another-contributor', claVersion: '1.0' });
        throw Object.assign(new Error('Stale file SHA'), { status: 409 });
      },
    );
    await run(f);
    expect(f.records.map((record) => record.login)).toEqual([
      'another-contributor',
      'contributor',
    ]);
    expect(
      f.github.rest.repos.createOrUpdateFileContents,
    ).toHaveBeenCalledTimes(2);
  });

  it('fails closed when signature storage is inaccessible', async () => {
    const f = fixture();
    f.github.rest.repos.getContent.mockRejectedValue(
      Object.assign(new Error('Forbidden'), { status: 403 }),
    );
    await expect(run(f)).rejects.toThrow('Forbidden');
    expect(f.github.rest.repos.createCommitStatus).not.toHaveBeenCalled();
  });

  it('reports a new head when the PR is updated during the check', async () => {
    const f = fixture();
    f.records.push({ login: 'contributor', claVersion: '1.0' });
    f.github.rest.pulls.get
      .mockResolvedValueOnce({ data: f.pull })
      .mockResolvedValueOnce({
        data: { ...f.pull, head: { sha: 'new-head' } },
      });
    await run(f);
    expect(f.github.rest.repos.createCommitStatus).toHaveBeenCalledWith(
      expect.objectContaining({ sha: 'new-head' }),
    );
  });

  it('does not write checks or prompts on a closed PR', async () => {
    const f = fixture();
    f.pull.state = 'closed';
    await run(f);
    expect(f.github.rest.repos.createCommitStatus).not.toHaveBeenCalled();
    expect(f.github.rest.issues.createComment).not.toHaveBeenCalled();
  });

  it('does not let a forged prompt suppress signing instructions', async () => {
    const f = fixture();
    const marker = '<!-- gsoc-organizations-cla-request -->';
    f.comments.push({
      body: marker,
      user: { login: 'stranger', type: 'User' },
    });
    await run(f);
    expect(f.github.rest.issues.createComment).toHaveBeenCalledTimes(1);
    f.github.rest.issues.createComment.mockClear();
    f.comments.push({ body: marker, user: { login: 'github-actions[bot]' } });
    await run(f);
    expect(f.github.rest.issues.createComment).not.toHaveBeenCalled();
  });

  it('supports a maintainer recheck of all open PRs without inventing signatures', async () => {
    const f = fixture();
    f.context.eventName = 'workflow_dispatch';
    f.context.payload = { inputs: { pull_number: '' } };
    f.records.push({ login: 'contributor', claVersion: '1.0' });
    f.pulls.push({
      ...f.pull,
      number: 490,
      user: { login: 'unsigned-contributor', type: 'User' },
      head: { sha: 'unsigned-head' },
    });
    await run(f);
    expect(f.github.rest.repos.createCommitStatus).toHaveBeenCalledTimes(2);
    expect(f.github.rest.repos.createCommitStatus).toHaveBeenCalledWith(
      expect.objectContaining({ sha: 'unsigned-head', state: 'failure' }),
    );
    expect(
      f.github.rest.repos.createOrUpdateFileContents,
    ).not.toHaveBeenCalled();
  });

  it('rejects invalid manual input before accessing GitHub', async () => {
    const f = fixture();
    f.context.eventName = 'workflow_dispatch';
    f.context.payload = { inputs: { pull_number: '484;echo unsafe' } };
    await expect(run(f)).rejects.toThrow('positive PR number');
    expect(f.github.rest.pulls.get).not.toHaveBeenCalled();
  });
});
