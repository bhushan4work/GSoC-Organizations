const VERSION = '1.0';
const PHRASE = 'I have read and agree to the Contributor License Agreement';
const PATH = 'signatures/cla-v1.json';
const BRANCH = 'cla-signatures';
const MARKER = '<!-- gsoc-organizations-cla-request -->';
const sameLogin = (a, b) =>
  typeof a === 'string' &&
  typeof b === 'string' &&
  a.toLowerCase() === b.toLowerCase();
const accepted = (body) => typeof body === 'string' && body.trim() === PHRASE;
const hasSignature = (records, login) =>
  records.some(
    (record) => sameLogin(record.login, login) && record.claVersion === VERSION,
  );

async function readSignatures(github, params) {
  try {
    const { data: file } = await github.rest.repos.getContent({
      ...params,
      path: PATH,
      ref: BRANCH,
    });
    const records = JSON.parse(
      Buffer.from(file.content.replace(/\n/g, ''), 'base64').toString('utf8'),
    );
    if (!Array.isArray(records)) throw new Error('Invalid CLA signature file');
    return { records, sha: file.sha };
  } catch (error) {
    if (error.status !== 404) throw error;
    return { records: [] };
  }
}

async function recordAcceptance(github, params, pull, comment) {
  // Re-read after a conflicting write rather than overwriting another signer.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { records, sha } = await readSignatures(github, params);
    if (hasSignature(records, pull.user.login)) return false;
    records.push({
      login: pull.user.login,
      signedAt: comment.updated_at || comment.created_at,
      claVersion: VERSION,
      pullRequest: pull.number,
    });
    records.sort((a, b) => a.login.localeCompare(b.login));
    try {
      await github.rest.repos.createOrUpdateFileContents({
        ...params,
        path: PATH,
        branch: BRANCH,
        message: `Record CLA signature for @${pull.user.login}`,
        content: Buffer.from(`${JSON.stringify(records, null, 2)}\n`).toString(
          'base64',
        ),
        ...(sha ? { sha } : {}),
      });
      return true;
    } catch (error) {
      if (error.status !== 409 || attempt === 4) throw error;
    }
  }
}

async function checkPull({ github, context, core }, pullNumber) {
  const params = context.repo;
  const pullParams = { ...params, pull_number: pullNumber };
  const { data: pull } = await github.rest.pulls.get(pullParams);
  if (pull.state !== 'open') return;
  const contributor = pull.user.login;
  const claUrl = `https://github.com/${params.owner}/${params.repo}/blob/HEAD/CLA.md`;
  let signed = sameLogin(contributor, params.owner) || pull.user.type === 'Bot';
  let comments;

  if (!signed) {
    const { records } = await readSignatures(github, params);
    signed = hasSignature(records, contributor);
  }
  if (!signed) {
    comments = await github.paginate(github.rest.issues.listComments, {
      ...params,
      issue_number: pull.number,
      per_page: 100,
    });
    // Read actual comments from GitHub, including acceptances missed by an old
    // skipped run. Neither a maintainer's comment nor a quoted phrase signs it.
    const acceptance = comments.find(
      (comment) =>
        comment.user?.type === 'User' &&
        sameLogin(comment.user.login, contributor) &&
        accepted(comment.body) &&
        !Number.isNaN(Date.parse(comment.updated_at || comment.created_at)),
    );
    if (acceptance) {
      const recorded = await recordAcceptance(github, params, pull, acceptance);
      signed = true;
      if (recorded) {
        await github.rest.issues.createComment({
          ...params,
          issue_number: pull.number,
          body: `✅ Thank you @${contributor}. Your CLA v${VERSION} signature has been recorded.`,
        });
      }
    }
  }

  // A synchronize event may arrive while signatures are being checked. Always
  // report on the current head, never the SHA from a stale webhook payload.
  const { data: current } = await github.rest.pulls.get(pullParams);
  if (current.state !== 'open' || !sameLogin(current.user.login, contributor))
    return;
  await github.rest.repos.createCommitStatus({
    ...params,
    sha: current.head.sha,
    state: signed ? 'success' : 'failure',
    context: 'CLA / signed',
    description: signed
      ? 'Contributor agreement signed'
      : 'CLA signature required',
    target_url: claUrl,
  });

  if (!signed) {
    const alreadyPrompted = comments.some(
      (comment) =>
        comment.user?.login === 'github-actions[bot]' &&
        comment.body?.startsWith(MARKER),
    );
    if (!alreadyPrompted) {
      await github.rest.issues.createComment({
        ...params,
        issue_number: pull.number,
        body: `${MARKER}\nThanks for contributing, @${contributor}!\n\nBefore this pull request can be merged, please read the [Contributor License Agreement](${claUrl}) and post this exact comment:\n\n> ${PHRASE}\n\nYou only need to sign CLA v${VERSION} once. The bot records your acceptance automatically and applies it to your other open and future pull requests.`,
      });
    }
  }
  core.notice(`PR #${pull.number}: CLA ${signed ? 'signed' : 'required'}`);
  return signed;
}

async function run({ github, context, core }) {
  const payload = context.payload;
  let number;
  let author;
  if (context.eventName === 'issue_comment') {
    if (
      !payload.issue?.pull_request ||
      payload.comment?.user?.type !== 'User' ||
      !accepted(payload.comment.body)
    )
      return;
    number = payload.issue.number;
    const { data: pull } = await github.rest.pulls.get({
      ...context.repo,
      pull_number: number,
    });
    if (!sameLogin(payload.comment.user.login, pull.user.login)) return;
    author = pull.user.login;
  } else if (context.eventName === 'pull_request_target') {
    number = payload.pull_request.number;
  } else if (context.eventName === 'workflow_dispatch') {
    const input = payload.inputs?.pull_number?.trim();
    if (input) {
      number = Number(input);
      if (!/^\d+$/.test(input) || !Number.isSafeInteger(number) || number < 1)
        throw new Error('pull_number must be a positive PR number');
    }
  } else {
    return;
  }

  const args = { github, context, core };
  if (number) await checkPull(args, number);
  // A signature is account-wide. Rechecking existing PRs also repairs checks
  // that were never reported while the event policy was blocking this bot.
  if (!number || author) {
    const pulls = await github.paginate(github.rest.pulls.list, {
      ...context.repo,
      state: 'open',
      per_page: 100,
    });
    for (const pull of pulls) {
      if (pull.number === number) continue;
      if (!author || sameLogin(pull.user.login, author))
        await checkPull(args, pull.number);
    }
  }
}

module.exports = { accepted, run };
