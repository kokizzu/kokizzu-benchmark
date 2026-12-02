import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';

const remoteURL = 'git@github.com:kokizzu/kokizzu-benchmark.git';
const allowed = [
  'Makefile',
  'README.md',
  'goose/assoc.goose',
  'goose/num-comb.goose',
  'goose/prime.goose',
  'goose/str-comb.goose',
  'scripts/goose.mjs',
  'scripts/repo.mjs',
];
const git = (args, allowFailure = false) => {
  try { return execFileSync('git', args, { encoding: 'utf8' }).trimEnd(); }
  catch (error) {
    if (allowFailure) return '';
    throw error;
  }
};
const operation = process.argv[2];
const worktreeFiles = ['go.sum', 'ser-deser/go.sum', 'wsbench/go.sum'];
const worktreeCheckpoint = '/tmp/kokizzu-benchmark-worktree.json.gz';
const applyPatchPath = '/tmp/kokizzu-benchmark-worktree.patch';
const rawGit = (args) => execFileSync('git', args, { encoding: 'utf8' });
const hash = (value) => createHash('sha256').update(value).digest('hex');

async function loadWorktreeCheckpoint() {
  const bytes = await readFile(worktreeCheckpoint);
  return JSON.parse(gunzipSync(bytes).toString('utf8'));
}

function verifyPrimary() {
  const branch = git(['branch', '--show-current']);
  const remote = git(['remote', 'get-url', 'origin']);
  const upstream = git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
  if (branch !== 'master' || upstream !== 'origin/master' || remote !== remoteURL) {
    throw new Error(`Refusing repository operation outside verified primary: branch=${branch}, upstream=${upstream}, origin=${remote}`);
  }
}

function stagedPaths() {
  const names = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Unexpected staged paths: ${unexpected.join(', ')}`);
  return names;
}

if (operation === 'state') {
  const branch = git(['branch', '--show-current']);
  const remote = git(['remote', 'get-url', 'origin']);
  const upstream = git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
  const [behind, ahead] = git(['rev-list', '--left-right', '--count', '@{u}...HEAD']).split(/\s+/);
  const remoteCommits = git(['log', '--oneline', 'HEAD..@{u}']);
  const remotePaths = git(['diff', '--name-status', 'HEAD..@{u}']);
  const status = git(['status', '--short', '--untracked-files=all']);
  console.log(`branch: ${branch}`);
  console.log(`origin: ${remote}`);
  console.log(`upstream: ${upstream}`);
  console.log(`behind/ahead: ${behind}/${ahead}`);
  console.log(`upstream commits:\n${remoteCommits || '(none)'}`);
  console.log(`upstream changed paths:\n${remotePaths || '(none)'}`);
  console.log(`status:\n${status || '(clean)'}`);
} else if (operation === 'stage') {
  verifyPrimary();
  git(['add', '--', ...allowed]);
  console.log(`Staged ${stagedPaths().length} explicit project paths.`);
} else if (operation === 'review') {
  const names = stagedPaths();
  if (!names.length) throw new Error('No staged changes to review');
  git(['diff', '--cached', '--check']);
  const unstaged = git(['diff', '--name-only', '--', ...names]);
  if (unstaged) throw new Error(`Staged paths still have unstaged edits: ${unstaged}`);
  console.log(git(['diff', '--cached', '--stat']));
  console.log(git(['diff', '--cached', '--']));
  console.log(`staged paths (${names.length}):\n${names.join('\n')}`);
} else if (operation === 'review-worktree') {
  verifyPrimary();
  const names = git(['diff', '--name-only']).split('\n').filter(Boolean);
  const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean);
  console.log(git(['diff', '--stat']));
  console.log(`modified paths (${names.length}):\n${names.join('\n') || '(none)'}`);
  console.log(`untracked paths (${untracked.length}):\n${untracked.join('\n') || '(none)'}`);
  if (names.length) console.log(git(['diff', '--', ...names]));
} else if (operation === 'plan-worktree') {
  verifyPrimary();
  const staged = git(['diff', '--cached', '--name-only']);
  if (staged) throw new Error(`Refusing to checkpoint while paths are staged: ${staged}`);
  const changed = git(['diff', '--name-only', '--', ...worktreeFiles]).split('\n').filter(Boolean);
  if (changed.length !== worktreeFiles.length || worktreeFiles.some((name) => !changed.includes(name))) {
    throw new Error(`Expected local edits in exactly these paths: ${worktreeFiles.join(', ')}`);
  }
  const patch = rawGit(['diff', '--binary', '--', ...worktreeFiles]);
  const payload = { head: git(['rev-parse', 'HEAD']), paths: worktreeFiles, patch, patchSha256: hash(patch) };
  await writeFile(worktreeCheckpoint, gzipSync(Buffer.from(JSON.stringify(payload))), { mode: 0o600, flag: 'wx' });
  console.log(`Checkpoint: ${worktreeCheckpoint}`);
  console.log(`Base commit: ${payload.head}`);
  console.log(`Patch SHA-256: ${payload.patchSha256}`);
  console.log(`Temporarily affected paths (${worktreeFiles.length}):\n${worktreeFiles.join('\n')}`);
} else if (operation === 'preserve-worktree') {
  verifyPrimary();
  const payload = await loadWorktreeCheckpoint();
  if (git(['rev-parse', 'HEAD']) !== payload.head) throw new Error('HEAD changed since the checkpoint was prepared');
  if (hash(rawGit(['diff', '--binary', '--', ...payload.paths])) !== payload.patchSha256) {
    throw new Error('The reviewed local changes differ from the checkpoint; no files restored');
  }
  if (git(['diff', '--cached', '--name-only'])) throw new Error('Refusing to restore paths while staged changes exist');
  git(['restore', '--', ...payload.paths]);
  console.log(`Preserved the exact local edits in ${worktreeCheckpoint}; restored only these paths to HEAD:\n${payload.paths.join('\n')}`);
} else if (operation === 'restore-worktree') {
  verifyPrimary();
  const payload = await loadWorktreeCheckpoint();
  if (git(['rev-parse', 'HEAD']) === payload.head) throw new Error('The branch has not advanced beyond the checkpoint base');
  if (git(['diff', '--name-only', '--diff-filter=U'])) throw new Error('Resolve merge conflicts before restoring the local edits');
  if (git(['rev-parse', '--verify', 'MERGE_HEAD'], true)) throw new Error('Commit the merge before restoring the local edits');
  await writeFile(applyPatchPath, payload.patch, { mode: 0o600, flag: 'w' });
  try {
    git(['apply', '--3way', applyPatchPath]);
  } catch (error) {
    if (error.stderr) process.stderr.write(error.stderr.toString());
    throw new Error(`Could not reapply the checkpoint cleanly; it remains at ${worktreeCheckpoint}`);
  } finally {
    try { await unlink(applyPatchPath); } catch {}
  }
  payload.restored = true;
  await writeFile(worktreeCheckpoint, gzipSync(Buffer.from(JSON.stringify(payload))), { mode: 0o600 });
  console.log(`Reapplied the preserved local edits without staging them. Review with make repo-review-worktree. Checkpoint retained at ${worktreeCheckpoint}.`);
} else if (operation === 'clean-worktree-checkpoint') {
  verifyPrimary();
  const payload = await loadWorktreeCheckpoint();
  if (!payload.restored) throw new Error('Reapply the checkpoint and review the worktree before removing it');
  await unlink(worktreeCheckpoint);
  console.log(`Removed the exact temporary checkpoint ${worktreeCheckpoint}.`);
} else if (operation === 'commit') {
  verifyPrimary();
  const names = stagedPaths();
  if (!names.length) throw new Error('No staged changes to commit');
  git(['diff', '--cached', '--check']);
  if (git(['diff', '--name-only', '--', ...names])) throw new Error('Staged paths still have unstaged edits');
  git(['commit', '-m', process.argv[3] || 'Add Goose association benchmarks and measurements']);
  console.log(`Committed ${names.length} validated project paths.`);
} else if (operation === 'fetch') {
  verifyPrimary();
  git(['fetch', 'origin', 'master']);
  console.log('Fetched origin/master without changing the working branch.');
} else if (operation === 'merge') {
  verifyPrimary();
  git(['merge', '--no-edit', 'origin/master']);
  console.log('Merged origin/master into master.');
} else if (operation === 'push') {
  verifyPrimary();
  const [behind, ahead] = git(['rev-list', '--left-right', '--count', '@{u}...HEAD']).split(/\s+/).map(Number);
  if (behind !== 0) throw new Error(`Refusing push while master is ${behind} commits behind origin/master`);
  if (ahead === 0) throw new Error('No local commits to push');
  git(['push']);
  console.log('Pushed master to origin/master.');
} else {
  throw new Error('usage: make repo-state | repo-stage | repo-review | repo-review-worktree | repo-plan-worktree | repo-preserve-worktree | repo-restore-worktree | repo-clean-worktree-checkpoint | repo-commit | repo-fetch | repo-merge | repo-push');
}
