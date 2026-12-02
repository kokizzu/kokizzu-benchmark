import { execFileSync } from 'node:child_process';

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
  throw new Error('usage: make repo-state | repo-stage | repo-review | repo-review-worktree | repo-commit | repo-fetch | repo-merge | repo-push');
}
