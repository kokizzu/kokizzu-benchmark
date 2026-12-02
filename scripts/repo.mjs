import { execFileSync } from 'node:child_process';

const remoteURL = 'git@github.com:kokizzu/kokizzu-benchmark.git';
const allowed = ['Makefile', 'scripts/repo.mjs'];
const git = (args, allowFailure = false) => {
  try { return execFileSync('git', args, { encoding: 'utf8' }).trimEnd(); }
  catch (error) {
    if (allowFailure) return '';
    throw error;
  }
};
const operation = process.argv[2];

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
  const ahead = git(['rev-list', '--count', '@{u}..HEAD']);
  const status = git(['status', '--short', '--untracked-files=all']);
  console.log(`branch: ${branch}`);
  console.log(`origin: ${remote}`);
  console.log(`upstream: ${upstream}`);
  console.log(`unpushed commits: ${ahead}`);
  console.log(`status:\n${status || '(clean)'}`);
} else if (operation === 'stage') {
  verifyPrimary();
  git(['add', '--', ...allowed]);
  console.log(`Staged ${stagedPaths().length} explicit project paths.`);
} else if (operation === 'review') {
  const names = stagedPaths();
  git(['diff', '--cached', '--check']);
  const unstaged = git(['diff', '--name-only', '--', ...names]);
  if (unstaged) throw new Error(`Staged paths still have unstaged edits: ${unstaged}`);
  console.log(git(['diff', '--cached', '--stat']));
  console.log(`staged paths (${names.length}):\n${names.join('\n')}`);
} else if (operation === 'commit') {
  verifyPrimary();
  const names = stagedPaths();
  if (!names.length) throw new Error('No staged changes to commit');
  git(['diff', '--cached', '--check']);
  if (git(['diff', '--name-only', '--', ...names])) throw new Error('Staged paths still have unstaged edits');
  git(['commit', '-m', 'Add repository command workflow']);
  console.log(`Committed ${names.length} validated project paths.`);
} else if (operation === 'push') {
  verifyPrimary();
  const ahead = Number(git(['rev-list', '--count', '@{u}..HEAD']));
  if (ahead !== 1) throw new Error(`Expected exactly one new commit to push, found ${ahead}`);
  git(['push']);
  console.log('Pushed master to origin/master.');
} else {
  throw new Error('usage: make repo-state | repo-stage | repo-review | repo-commit | repo-push');
}
