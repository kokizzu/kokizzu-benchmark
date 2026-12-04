import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { rename, readFile, unlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';

const remoteURL = 'git@github.com:kokizzu/kokizzu-benchmark.git';
const allowed = [
  'Makefile',
  'README.md',
  'benchmarks/results.tsv',
  'make/benchmark-parse.mk',
  'make/benchmark-json.mk',
  'make/benchmark.mk',
  'make/benchmark-utilities.mk',
  'make/goose.mk',
  'make/repo.mk',
  'make/wsbench.mk',
  'parse/convert.c',
  'parse/convert.cs',
  'parse/convert.cpp',
  'parse/convert.cr',
  'parse/convert.dart',
  'parse/convert.go',
  'parse/convert.zig',
  'parse/convert.goose',
  'parse/convert.java',
  'parse/convert.jl',
  'parse/convert.js',
  'parse/convert.lua',
  'parse/convert.nim',
  'parse/convert.php',
  'parse/convert.py',
  'parse/convert.rb',
  'parse/convert.rs',
  'parse/convert.v',
  'parse/convert.vb',
  'parse/bigint.cs',
  'parse/bigint.c',
  'parse/bigint.cpp',
  'parse/bigint.cr',
  'parse/bigint.dart',
  'parse/bigint.go',
  'parse/bigint.zig',
  'parse/bigint.goose',
  'parse/bigint.java',
  'parse/bigint.jl',
  'parse/bigint.js',
  'parse/bigint.lua',
  'parse/deps/lua-bigint/BigInt.cpp',
  'parse/deps/lua-bigint/BigInt.h',
  'parse/deps/lua-bigint/README.txt',
  'parse/deps/lua-bigint/UPSTREAM.md',
  'parse/deps/lua-bigint/bigint-glue.cpp',
  'parse/deps/lua-bigint/bigint-glue.h',
  'parse/deps/lua-bigint/common.h',
  'parse/deps/lua-bigint/mainlib.c',
  'parse/deps/dandclark-bigint/BigInt.c',
  'parse/deps/dandclark-bigint/BigInt.h',
  'parse/deps/dandclark-bigint/BigInt_tcc.c',
  'parse/deps/dandclark-bigint/LICENSE.txt',
  'parse/deps/dandclark-bigint/UPSTREAM.md',
  'parse/deps/dandclark-bigint/safe_math_impl.h',
  'parse/bigint.nim',
  'parse/bigint.php',
  'parse/bigint.py',
  'parse/bigint.rb',
  'parse/bigint.rs',
  'parse/bigint.v',
  'parse/bigint.vb',
  'parse/data/bigint.tsv',
  'parse/data/conversions.tsv',
  'parse/data/manifest.txt',
  'json/data/manifest.txt',
  'json/data/records.tsv',
  'json/json.js',
  'json/json.go',
  'json/json.cs',
  'json/json.vb',
  'json/json.cpp',
  'json/json.dart',
  'json/json.rb',
  'json/serialize.py',
  'json/json.cr',
  'json/json.php',
  'json/json.nim',
  'json/json.v',
  'json/json.zig',
  'json/json.rs',
  'json/Cargo.toml',
  'json/Cargo.lock',
  'json/json.c',
  'json/json.java',
  'json/json.jl',
  'json/json.lua',
  'json/benchmark.goose',
  'parse/tools/go.mod',
  'parse/tools/go.sum',
  'parse/tools/main.go',
  'parse/tools/json_inputs.go',
  'scripts/json-inputs.mjs',
  'assoc/assoc.goose',
  'assoc/assoc-hat-trie.goose',
  'assoc/assoc-cedar-trie.goose',
  'assoc/assoc-swiss.goose',
  'assoc/assoc-haxmap.goose',
  'assoc/assoc-judy.goose',
  'assoc/hash_map.zig',
  'assoc/go-cornelkhashmap/hashmap.go',
  'assoc/go.mod',
  'assoc/object.js',
  'assoc/judy.cpp',
  'assoc/map.v',
  'assoc-small/map.v',
  'assoc/go.sum',
  'benchmarks/charts/assoc-small.svg',
  'benchmarks/charts/assoc-small-memory.svg',
  'benchmarks/charts/assoc.svg',
  'benchmarks/charts/assoc-memory.svg',
  'benchmarks/charts/num-comb.svg',
  'benchmarks/charts/num-comb-memory.svg',
  'benchmarks/charts/prime.svg',
  'benchmarks/charts/prime-memory.svg',
  'benchmarks/charts/prime-segmented.svg',
  'benchmarks/charts/prime-segmented-memory.svg',
  'benchmarks/charts/sort.svg',
  'benchmarks/charts/sort-memory.svg',
  'benchmarks/charts/sort-200k.svg',
  'benchmarks/charts/sort-200k-memory.svg',
  'benchmarks/charts/str-comb.svg',
  'benchmarks/charts/str-comb-memory.svg',
  'benchmarks/charts/parse.svg',
  'benchmarks/charts/parse-memory.svg',
  'benchmarks/charts/bigint.svg',
  'benchmarks/charts/bigint-memory.svg',
  'benchmarks/charts/json-map.svg',
  'benchmarks/charts/json-map-memory.svg',
  'benchmarks/charts/json-record.svg',
  'benchmarks/charts/json-record-memory.svg',
  'assoc-small/map.dart',
  'assoc-small/assoc.goose',
  'assoc-small/hash_map.zig',
  'assoc-small/object.js',
  'go.sum',
  'num-comb/Program.cs',
  'num-comb/comb.c',
  'num-comb/comb.cpp',
  'num-comb/comb.cr',
  'num-comb/comb.dart',
  'num-comb/comb.go',
  'num-comb/comb.java',
  'num-comb/comb.jl',
  'num-comb/comb.js',
  'num-comb/comb.lua',
  'num-comb/comb.nim',
  'num-comb/comb.php',
  'num-comb/comb.py',
  'num-comb/comb.rb',
  'num-comb/comb.rs',
  'num-comb/comb.v',
  'num-comb/comb.zig',
  'num-comb/num-comb.goose',
  'num-comb/comb.zig',
  'prime/prime.goose',
  'prime/prime-division.goose',
  'prime/prime-segmented.goose',
  'prime/prime-segmented.cpp',
  'prime/prime-division.zig',
  'prime/prime-segmented.zig',
  'prime/prime.cs',
  'prime/prime.vb',
  'prime/prime-segmented.cs',
  'prime/prime-segmented.vb',
  'prime/prime-segmented.cr',
  'prime/prime-segmented.dart',
  'prime/prime-segmented.go',
  'prime/prime-segmented.java',
  'prime/prime-segmented.jl',
  'prime/prime-segmented.js',
  'prime/prime-segmented.lua',
  'prime/prime_segmented.nim',
  'prime/prime-segmented.php',
  'prime/prime-segmented.py',
  'prime/prime-segmented.rb',
  'prime/prime-segmented.rs',
  'prime/prime-segmented.v',
  'prime/prime.js',
  'prime/prime.php',
  'prime/prime.v',
  'prime/prime.cr',
  'prime/prime.cpp',
  'prime/prime.dart',
  'prime/prime.go',
  'prime/prime.java',
  'prime/prime.jl',
  'prime/prime.lua',
  'prime/prime.nim',
  'prime/prime.py',
  'prime/prime.rb',
  'prime/prime.rs',
  'ser-deser/README.md',
  'ser-deser/go.sum',
  'scripts/benchmark-all.mjs',
  'scripts/benchmark-results-utils.mjs',
  'scripts/benchmark-results-verify.mjs',
  'scripts/benchmark-dotnet.mjs',
  'scripts/parse-inputs.mjs',
  'scripts/benchmark-colors.mjs',
  'scripts/benchmark-audit.mjs',
  'scripts/prime-workload-config.mjs',
  'scripts/resize-prime-workload.mjs',
  'scripts/benchmark-dependencies.mjs',
  'scripts/benchmark-checkpoint.mjs',
  'scripts/benchmark-goose-check.mjs',
  'scripts/benchmark-status.mjs',
  'scripts/benchmark-toolchains.mjs',
  'scripts/benchmark-v-verify.mjs',
  'scripts/benchmark-verify.mjs',
  'scripts/goose.mjs',
  'scripts/repo.mjs',
  'sort/sort.goose',
  'sort/sort.zig',
  'sort/sort.v',
  'sort/timsort.cpp',
  'sort/timsort.go',
  'sort/timsort.rs',
  'sort/bin-ins.cs',
  'sort/bub.cs',
  'sort/comb.cs',
  'sort/heap.cs',
  'sort/ins.cs',
  'sort/intro.cs',
  'sort/merge.cs',
  'sort/sel.cs',
  'sort/shell.cs',
  'sort/timsort.cs',
  'str-comb/str-comb.goose',
  'str-comb/scomb.zig',
  'scripts/wsbench-goose.mjs',
  'wsbench/README.md',
  'wsbench/goose-ws-server.goose',
  'wsbench/go.sum',
];
const gooseMoves = [
  { from: 'goose/assoc.goose', to: 'assoc/assoc.goose' },
  { from: 'goose/assoc-hat-trie.goose', to: 'assoc/assoc-hat-trie.goose' },
  { from: 'goose/num-comb.goose', to: 'num-comb/num-comb.goose' },
  { from: 'goose/prime.goose', to: 'prime/prime.goose' },
  { from: 'goose/sort.goose', to: 'sort/sort.goose' },
  { from: 'goose/str-comb.goose', to: 'str-comb/str-comb.goose' },
];
const gooseMovePlanPath = '/tmp/kokizzu-benchmark-goose-move-plan.json';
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
const sumMergePlanPath = '/tmp/kokizzu-benchmark-sum-merge.json.gz';
const rawGit = (args) => execFileSync('git', args, { encoding: 'utf8' });
const hash = (value) => createHash('sha256').update(value).digest('hex');

async function loadWorktreeCheckpoint() {
  const bytes = await readFile(worktreeCheckpoint);
  return JSON.parse(gunzipSync(bytes).toString('utf8'));
}

async function loadSumMergePlan() {
  const bytes = await readFile(sumMergePlanPath);
  return JSON.parse(gunzipSync(bytes).toString('utf8'));
}

function addedLinesByPath(patch, paths) {
  const additions = new Map(paths.map((path) => [path, []]));
  let current = '';
  for (const line of patch.split('\n')) {
    if (line.startsWith('+++ b/')) current = line.slice(6);
    else if (line.startsWith('+') && !line.startsWith('+++')) {
      if (!additions.has(current)) throw new Error(`Unexpected added path in checkpoint: ${current}`);
      additions.get(current).push(line.slice(1));
    } else if (line.startsWith('-') && !line.startsWith('---')) {
      throw new Error(`Checkpoint contains a removal; refusing checksum union at ${current}`);
    }
  }
  return additions;
}

function lexical(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function semverParts(version) {
  const clean = version.replace(/\/go\.mod$/, '').split('+', 1)[0];
  const match = /^v(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(clean);
  if (!match) return null;
  return {
    core: match.slice(1, 4).map(BigInt),
    prerelease: match[4] ? match[4].split('.') : null,
  };
}

function compareVersions(a, b) {
  const left = semverParts(a);
  const right = semverParts(b);
  if (!left || !right) return lexical(a, b);
  for (let i = 0; i < 3; i++) {
    if (left.core[i] !== right.core[i]) return left.core[i] < right.core[i] ? -1 : 1;
  }
  if (!left.prerelease || !right.prerelease) {
    if (left.prerelease !== right.prerelease) return left.prerelease ? -1 : 1;
    return lexical(a, b);
  }
  const length = Math.max(left.prerelease.length, right.prerelease.length);
  for (let i = 0; i < length; i++) {
    const x = left.prerelease[i];
    const y = right.prerelease[i];
    if (x === undefined || y === undefined) return x === undefined ? -1 : 1;
    if (x === y) continue;
    const xn = /^\d+$/.test(x);
    const yn = /^\d+$/.test(y);
    if (xn && yn) return BigInt(x) < BigInt(y) ? -1 : 1;
    if (xn !== yn) return xn ? -1 : 1;
    return lexical(x, y);
  }
  return lexical(a, b);
}

function compareSumEntries(a, b) {
  const left = a.split(' ');
  const right = b.split(' ');
  const moduleOrder = lexical(left[0], right[0]);
  if (moduleOrder) return moduleOrder;
  const versionOrder = compareVersions(left[1], right[1]);
  if (versionOrder) return versionOrder;
  const leftGoMod = left[1].endsWith('/go.mod');
  const rightGoMod = right[1].endsWith('/go.mod');
  if (leftGoMod !== rightGoMod) return leftGoMod ? 1 : -1;
  return lexical(left[2], right[2]);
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
  const moveFromPaths = gooseMoves.map((item) => item.from);
  const unexpected = names.filter((name) => !allowed.includes(name) && !moveFromPaths.includes(name));
  if (unexpected.length) throw new Error(`Unexpected staged paths: ${unexpected.join(', ')}`);
  return names;
}

function pathsToStage() {
  const tracked = new Set(git(['ls-files']).split('\n').filter(Boolean));
  const trackedMoves = gooseMoves
    .map((item) => item.from)
    .filter((name) => tracked.has(name) && !existsSync(name));
  return [...allowed, ...trackedMoves];
}

const javascriptWorkloads = {
  assoc: { heading: 'Associative map', charts: ['benchmarks/charts/assoc.svg', 'benchmarks/charts/assoc-memory.svg'] },
  'assoc-small': { heading: 'Associative map (small)', charts: ['benchmarks/charts/assoc-small.svg', 'benchmarks/charts/assoc-small-memory.svg'] },
  bigint: { heading: 'Big integer arithmetic', charts: ['benchmarks/charts/bigint.svg', 'benchmarks/charts/bigint-memory.svg'] },
  json: { heading: 'JSON serialization and deserialization', charts: ['benchmarks/charts/json-map.svg', 'benchmarks/charts/json-map-memory.svg', 'benchmarks/charts/json-record.svg', 'benchmarks/charts/json-record-memory.svg'] },
  'num-comb': { heading: 'Numeric comb sort', charts: ['benchmarks/charts/num-comb.svg', 'benchmarks/charts/num-comb-memory.svg'] },
  parse: { heading: 'Integer and floating-point conversion', charts: ['benchmarks/charts/parse.svg', 'benchmarks/charts/parse-memory.svg'] },
  prime: { heading: 'Prime generation', charts: ['benchmarks/charts/prime.svg', 'benchmarks/charts/prime-memory.svg', 'benchmarks/charts/prime-segmented.svg', 'benchmarks/charts/prime-segmented-memory.svg'] },
  'str-comb': { heading: 'String comb sort', charts: ['benchmarks/charts/str-comb.svg', 'benchmarks/charts/str-comb-memory.svg'] },
};
const javascriptSupportPaths = [
  'make/benchmark-utilities.mk', 'make/repo.mk', 'scripts/benchmark-all.mjs', 'scripts/repo.mjs',
  'parse/convert.js', 'parse/bigint.js', 'prime/prime.js', 'prime/prime-segmented.js', 'json/json.js',
];
const workloadStagePaths = {
  assoc: ['README.md', 'benchmarks/charts/assoc.svg', 'benchmarks/charts/assoc-memory.svg'],
  'num-comb': [
    'README.md',
    'benchmarks/charts/num-comb.svg',
    'benchmarks/charts/num-comb-memory.svg',
    'make/benchmark.mk',
    'make/repo.mk',
    'num-comb/Program.cs',
    'num-comb/comb.c',
    'num-comb/comb.cpp',
    'num-comb/comb.cr',
    'num-comb/comb.dart',
    'num-comb/comb.go',
    'num-comb/comb.java',
    'num-comb/comb.jl',
    'num-comb/comb.js',
    'num-comb/comb.lua',
    'num-comb/comb.nim',
    'num-comb/comb.php',
    'num-comb/comb.py',
    'num-comb/comb.rb',
    'num-comb/comb.rs',
    'num-comb/comb.v',
    'num-comb/comb.zig',
    'num-comb/num-comb.goose',
    'scripts/benchmark-all.mjs',
    'scripts/repo.mjs',
  ],
  parse: ['README.md', 'benchmarks/charts/parse.svg', 'benchmarks/charts/parse-memory.svg', 'parse/convert.cs', 'parse/convert.vb', 'scripts/repo.mjs'],
  bigint: ['README.md', 'benchmarks/charts/bigint.svg', 'benchmarks/charts/bigint-memory.svg', 'parse/bigint.cs', 'parse/bigint.vb'],
};

function sectionContent(markdown, heading) {
  const marker = `### ${heading}`;
  const start = markdown.indexOf(marker);
  if (start < 0) return '';
  const next = markdown.indexOf('\n### ', start + marker.length);
  return markdown.slice(start, next < 0 ? markdown.length : next).trimEnd();
}

function changedJavascriptWorkload(before, after) {
  const changed = Object.entries(javascriptWorkloads)
    .filter(([, workload]) => sectionContent(before, workload.heading) !== sectionContent(after, workload.heading))
    .map(([name]) => name);
  if (changed.length !== 1) throw new Error(`Expected exactly one changed JavaScript benchmark section, found ${changed.join(', ') || 'none'}`);
  return changed[0];
}

async function planGooseMoves() {
  verifyPrimary();
  if (git(['diff', '--cached', '--name-only'])) throw new Error('Refusing to plan Goose moves with staged changes');
  const head = git(['rev-parse', 'HEAD']);
  const moves = [];
  for (const { from, to } of gooseMoves) {
    if (!existsSync(from)) throw new Error(`Missing Goose source: ${from}`);
    if (existsSync(to)) throw new Error(`Refusing to overwrite destination: ${to}`);
    moves.push({ from, to, sha256: hash(await readFile(from)) });
  }
  await writeFile(gooseMovePlanPath, JSON.stringify({ head, moves }, null, 2), { mode: 0o600 });
  console.log(`Goose move plan: ${gooseMovePlanPath}`);
  console.log(`Base commit: ${head}`);
  for (const item of moves) console.log(`${item.from} -> ${item.to} (sha256 ${item.sha256})`);
}

async function applyGooseMoves() {
  verifyPrimary();
  const plan = JSON.parse(await readFile(gooseMovePlanPath, 'utf8'));
  if (plan.head !== git(['rev-parse', 'HEAD'])) throw new Error('Goose move plan was created on a different commit');
  if (plan.moves.length !== gooseMoves.length || plan.moves.some((item, index) => item.from !== gooseMoves[index].from || item.to !== gooseMoves[index].to)) {
    throw new Error('Goose move plan does not match the reviewed source/destination list');
  }
  for (const item of plan.moves) {
    if (!existsSync(item.from) || existsSync(item.to) || hash(await readFile(item.from)) !== item.sha256) {
      throw new Error(`Goose move source changed or destination appeared: ${item.from} -> ${item.to}`);
    }
  }
  const moved = [];
  try {
    for (const item of plan.moves) {
      await rename(item.from, item.to);
      moved.push(item);
      if (hash(await readFile(item.to)) !== item.sha256) throw new Error(`Moved source hash changed: ${item.to}`);
    }
  } catch (error) {
    for (const item of moved.reverse()) await rename(item.to, item.from);
    throw error;
  }
  await unlink(gooseMovePlanPath);
  console.log(`Moved and hash-verified ${moved.length} Goose source files into their workload directories.`);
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
  const scope = process.argv[3] ?? '';
  if (!scope) {
    git(['add', '-A', '--', ...pathsToStage()]);
    console.log(`Staged ${stagedPaths().length} explicit project paths.`);
  } else {
    const names = workloadStagePaths[scope];
    if (!names) throw new Error(`Unsupported workload staging scope: ${scope}`);
    const stagedBefore = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
    const unexpectedStaged = stagedBefore.filter((name) => !names.includes(name));
    if (unexpectedStaged.length) throw new Error(`Refusing scoped stage with unrelated staged changes: ${unexpectedStaged.join(', ')}`);
    const unexpected = names.filter((name) => !allowed.includes(name));
    if (unexpected.length) throw new Error(`Workload stage paths are not allowed: ${unexpected.join(', ')}`);
    git(['add', '-A', '--', ...names]);
    const staged = stagedPaths();
    const outside = staged.filter((name) => !names.includes(name));
    if (outside.length) throw new Error(`Workload stage included unexpected paths: ${outside.join(', ')}`);
    console.log(`Staged ${scope} paths: ${staged.join(', ')}`);
  }
} else if (operation === 'stage-json-fixtures') {
  verifyPrimary();
  const names = ['Makefile', 'make/benchmark-json.mk', 'make/repo.mk', 'parse/tools/main.go', 'parse/tools/json_inputs.go', 'scripts/json-inputs.mjs', 'json/data/manifest.txt', 'json/data/records.tsv', 'scripts/repo.mjs'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage JSON fixtures with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`JSON fixture stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged JSON fixture paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-json') {
  verifyPrimary();
  const names = allowed.filter((name) => name.startsWith('json/') || name.startsWith('benchmarks/charts/json-') || ['Makefile', 'README.md', 'make/benchmark-json.mk', 'make/repo.mk', 'parse/tools/main.go', 'parse/tools/json_inputs.go', 'scripts/benchmark-all.mjs', 'scripts/benchmark-verify.mjs', 'scripts/json-inputs.mjs', 'scripts/repo.mjs'].includes(name));
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage JSON benchmark with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged JSON benchmark paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-parse') {
  verifyPrimary();
  if (git(['diff', '--cached', '--name-only'])) throw new Error('Refusing to stage parse benchmarks with pre-existing staged changes');
  const names = [
    'Makefile',
    'README.md',
    'make/benchmark-parse.mk',
    'make/benchmark.mk',
    'make/benchmark-utilities.mk',
    'make/goose.mk',
    'make/repo.mk',
    'make/wsbench.mk',
    'parse/convert.c', 'parse/convert.cpp', 'parse/convert.cr', 'parse/convert.dart',
    'parse/convert.go', 'parse/convert.goose', 'parse/convert.java', 'parse/convert.jl',
    'parse/convert.js', 'parse/convert.lua', 'parse/convert.nim', 'parse/convert.php',
    'parse/convert.py', 'parse/convert.rb', 'parse/convert.rs', 'parse/convert.v',
    'parse/data/bigint.tsv', 'parse/data/conversions.tsv', 'parse/data/manifest.txt',
    'parse/tools/go.mod', 'parse/tools/go.sum', 'parse/tools/main.go',
    'benchmarks/charts/parse.svg', 'benchmarks/charts/parse-memory.svg',
    'scripts/benchmark-all.mjs', 'scripts/parse-inputs.mjs', 'scripts/repo.mjs',
  ];
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Parse stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged parse benchmark paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-bigint') {
  verifyPrimary();
  const names = [
    'README.md',
    'make/repo.mk',
    'make/benchmark-parse.mk',
    'make/benchmark-utilities.mk',
    'scripts/benchmark-verify.mjs',
    'parse/bigint.c', 'parse/bigint.cpp', 'parse/bigint.cr', 'parse/bigint.cs', 'parse/bigint.dart',
    'parse/bigint.go', 'parse/bigint.goose', 'parse/bigint.java', 'parse/bigint.jl',
    'parse/bigint.js', 'parse/bigint.lua', 'parse/bigint.nim', 'parse/bigint.php',
    'parse/deps/lua-bigint/BigInt.cpp', 'parse/deps/lua-bigint/BigInt.h', 'parse/deps/lua-bigint/README.txt',
    'parse/deps/lua-bigint/UPSTREAM.md', 'parse/deps/lua-bigint/bigint-glue.cpp', 'parse/deps/lua-bigint/bigint-glue.h',
    'parse/deps/lua-bigint/common.h', 'parse/deps/lua-bigint/mainlib.c',
    'parse/deps/dandclark-bigint/BigInt.c', 'parse/deps/dandclark-bigint/BigInt.h',
    'parse/deps/dandclark-bigint/BigInt_tcc.c',
    'parse/deps/dandclark-bigint/LICENSE.txt', 'parse/deps/dandclark-bigint/UPSTREAM.md',
    'parse/deps/dandclark-bigint/safe_math_impl.h',
    'parse/bigint.py', 'parse/bigint.rb', 'parse/bigint.rs', 'parse/bigint.v',
    'parse/bigint.vb', 'parse/bigint.zig', 'parse/data/bigint.tsv', 'parse/data/manifest.txt',
    'parse/tools/main.go',
    'benchmarks/charts/bigint.svg', 'benchmarks/charts/bigint-memory.svg',
    'scripts/benchmark-all.mjs', 'scripts/repo.mjs',
  ];
  const stagedBefore = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = stagedBefore.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage BigInt benchmarks with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`BigInt stage paths are not allowed: ${unexpected.join(', ')}`);
  const tracked = new Set(git(['ls-files']).split('\n').filter(Boolean));
  const present = names.filter((name) => existsSync(name) || tracked.has(name));
  git(['add', '-A', '--', ...present]);
  console.log(`Staged BigInt benchmark paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-judy') {
  verifyPrimary();
  if (git(['diff', '--cached', '--name-only'])) throw new Error('Refusing to stage Judy fix with pre-existing staged changes');
  const names = ['Makefile', 'assoc/judy.cpp', 'scripts/repo.mjs'];
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Judy stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Judy fix paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-report') {
  verifyPrimary();
  const names = [
    'Makefile',
    'make/repo.mk',
    'README.md',
    'assoc/object.js',
    'benchmarks/charts/assoc.svg',
    'benchmarks/charts/assoc-memory.svg',
    'benchmarks/charts/assoc-small.svg',
    'benchmarks/charts/assoc-small-memory.svg',
    'benchmarks/charts/num-comb-memory.svg',
    'benchmarks/charts/sort.svg',
    'benchmarks/charts/sort-memory.svg',
    'benchmarks/charts/sort-200k.svg',
    'benchmarks/charts/sort-200k-memory.svg',
    'scripts/benchmark-all.mjs',
    'scripts/benchmark-verify.mjs',
    'scripts/benchmark-v-verify.mjs',
    'scripts/repo.mjs',
  ];
  const stagedBefore = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = stagedBefore.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage benchmark report with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Report stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged report paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-results-source') {
  verifyPrimary();
  const names = [
    'README.md',
    'benchmarks/results.tsv',
    'make/benchmark.mk',
    'benchmarks/charts/assoc-small.svg',
    'benchmarks/charts/assoc-small-memory.svg',
    'benchmarks/charts/assoc.svg',
    'benchmarks/charts/assoc-memory.svg',
    'benchmarks/charts/bigint.svg',
    'benchmarks/charts/bigint-memory.svg',
    'benchmarks/charts/json-map.svg',
    'benchmarks/charts/json-map-memory.svg',
    'benchmarks/charts/json-record.svg',
    'benchmarks/charts/json-record-memory.svg',
    'benchmarks/charts/num-comb.svg',
    'benchmarks/charts/num-comb-memory.svg',
    'benchmarks/charts/parse.svg',
    'benchmarks/charts/parse-memory.svg',
    'benchmarks/charts/prime.svg',
    'benchmarks/charts/prime-memory.svg',
    'benchmarks/charts/prime-segmented.svg',
    'benchmarks/charts/prime-segmented-memory.svg',
    'benchmarks/charts/sort-200k.svg',
    'benchmarks/charts/sort-200k-memory.svg',
    'benchmarks/charts/sort.svg',
    'benchmarks/charts/sort-memory.svg',
    'benchmarks/charts/str-comb.svg',
    'benchmarks/charts/str-comb-memory.svg',
    'make/benchmark-utilities.mk',
    'make/repo.mk',
    'scripts/benchmark-all.mjs',
    'scripts/benchmark-goose-check.mjs',
    'scripts/benchmark-results-utils.mjs',
    'scripts/benchmark-results-verify.mjs',
    'scripts/benchmark-verify.mjs',
    'scripts/benchmark-v-verify.mjs',
    'scripts/prime-workload-config.mjs',
    'prime/prime-segmented.goose',
    'scripts/repo.mjs',
  ];
  const stagedBefore = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = stagedBefore.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage benchmark results source changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Benchmark results source paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged benchmark results source paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-benchmark-routing') {
  verifyPrimary();
  const names = ['make/benchmark.mk', 'make/repo.mk', 'scripts/benchmark-all.mjs', 'scripts/benchmark-audit.mjs', 'scripts/repo.mjs'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage benchmark routing changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Benchmark routing stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged benchmark routing paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-cornelk-removal') {
  verifyPrimary();
  if (git(['diff', '--cached', '--name-only'])) throw new Error('Refusing to stage Cornelk removal with pre-existing staged changes');
  const names = [
    'Makefile',
    'README.md',
    'assoc/go-cornelkhashmap/hashmap.go',
    'assoc/go.mod',
    'scripts/benchmark-dependencies.mjs',
    'scripts/repo.mjs',
  ];
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Cornelk stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Cornelk removal paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-repair-assoc-small') {
  verifyPrimary();
  if (git(['diff', '--cached', '--name-only'])) throw new Error('Refusing to stage small associative-map fixes with pre-existing staged changes');
  const names = [
    'Makefile',
    'README.md',
    'assoc-small/map.dart',
    'assoc-small/object.js',
    'benchmarks/charts/assoc-small.svg',
    'benchmarks/charts/assoc-small-memory.svg',
    'scripts/repo.mjs',
  ];
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Small associative-map stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged small associative-map paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-prime-check') {
  verifyPrimary();
  if (git(['diff', '--cached', '--name-only'])) throw new Error('Refusing to stage Goose prime checks with pre-existing staged changes');
  const names = ['Makefile', 'scripts/benchmark-goose-check.mjs', 'scripts/repo.mjs'];
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Goose prime stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Goose prime verification paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-prime-split') {
  verifyPrimary();
  if (git(['diff', '--cached', '--name-only'])) throw new Error('Refusing to stage prime algorithm changes with pre-existing staged changes');
  const names = [
    'Makefile',
    'make/benchmark-utilities.mk',
    'make/repo.mk',
    'README.md',
    'prime/prime-division.goose',
    'prime/prime-segmented.cpp', 'prime/prime-segmented.cr', 'prime/prime-segmented.dart',
    'prime/prime.cs', 'prime/prime.vb', 'prime/prime-segmented.cs', 'prime/prime-segmented.vb',
    'prime/prime-segmented.go', 'prime/prime-segmented.java', 'prime/prime-segmented.jl',
    'prime/prime-segmented.js', 'prime/prime-segmented.lua', 'prime/prime_segmented.nim',
    'prime/prime-segmented.php', 'prime/prime-segmented.py', 'prime/prime-segmented.rb',
    'prime/prime-segmented.rs', 'prime/prime-segmented.v',
    'benchmarks/charts/prime.svg', 'benchmarks/charts/prime-memory.svg',
    'benchmarks/charts/prime-segmented.svg', 'benchmarks/charts/prime-segmented-memory.svg',
    'scripts/benchmark-all.mjs', 'scripts/benchmark-dotnet.mjs', 'scripts/benchmark-verify.mjs', 'scripts/benchmark-colors.mjs', 'scripts/repo.mjs',
  ];
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Prime algorithm stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged prime algorithm paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-prime-size') {
  verifyPrimary();
  const names = [
    'make/benchmark-utilities.mk', 'make/repo.mk', 'README.md',
    'prime/prime-division.goose', 'prime/prime-division.zig',
    'prime/prime-segmented.cpp', 'prime/prime-segmented.cr', 'prime/prime-segmented.cs',
    'prime/prime-segmented.dart', 'prime/prime-segmented.go', 'prime/prime-segmented.java',
    'prime/prime-segmented.jl', 'prime/prime-segmented.js', 'prime/prime-segmented.lua',
    'prime/prime-segmented.php', 'prime/prime-segmented.py', 'prime/prime-segmented.rb',
    'prime/prime-segmented.rs', 'prime/prime-segmented.v', 'prime/prime-segmented.vb',
    'prime/prime-segmented.zig', 'prime/prime.cpp', 'prime/prime.cr', 'prime/prime.cs',
    'prime/prime.dart', 'prime/prime.go', 'prime/prime.goose', 'prime/prime.java',
    'prime/prime.jl', 'prime/prime.js', 'prime/prime.lua', 'prime/prime.nim',
    'prime/prime.php', 'prime/prime.py', 'prime/prime.rb', 'prime/prime.rs',
    'prime/prime.v', 'prime/prime.vb', 'prime/prime_segmented.nim',
    'benchmarks/charts/prime.svg', 'benchmarks/charts/prime-memory.svg',
    'benchmarks/charts/prime-segmented.svg', 'benchmarks/charts/prime-segmented-memory.svg',
    'scripts/benchmark-all.mjs', 'scripts/prime-workload-config.mjs',
    'scripts/resize-prime-workload.mjs', 'scripts/benchmark-verify.mjs', 'scripts/repo.mjs',
  ];
  const stagedBefore = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = stagedBefore.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage prime size changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Prime size stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged prime size paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-v-prime') {
  verifyPrimary();
  const names = [
    'Makefile',
    'README.md',
    'benchmarks/charts/prime.svg',
    'benchmarks/charts/prime-memory.svg',
    'prime/prime.v',
    'scripts/repo.mjs',
  ];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage V prime changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`V prime stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged V prime paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-v-sort') {
  verifyPrimary();
  const names = [
    'Makefile',
    'README.md',
    'benchmarks/charts/sort-200k.svg',
    'benchmarks/charts/sort-200k-memory.svg',
    'benchmarks/charts/sort.svg',
    'benchmarks/charts/sort-memory.svg',
    'scripts/benchmark-all.mjs',
    'scripts/repo.mjs',
    'sort/sort.v',
  ];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage V sorting changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`V sorting stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged V sorting paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-goose-jit') {
  verifyPrimary();
  const names = [
    'Makefile',
    'README.md',
    'make/benchmark.mk',
    'make/repo.mk',
    'benchmarks/charts/assoc.svg', 'benchmarks/charts/assoc-memory.svg',
    'benchmarks/charts/assoc-small.svg', 'benchmarks/charts/assoc-small-memory.svg',
    'benchmarks/charts/num-comb.svg', 'benchmarks/charts/num-comb-memory.svg',
    'benchmarks/charts/prime.svg', 'benchmarks/charts/prime-memory.svg',
    'benchmarks/charts/prime-segmented.svg', 'benchmarks/charts/prime-segmented-memory.svg',
    'benchmarks/charts/parse.svg', 'benchmarks/charts/parse-memory.svg',
    'benchmarks/charts/bigint.svg', 'benchmarks/charts/bigint-memory.svg',
    'benchmarks/charts/sort.svg', 'benchmarks/charts/sort-memory.svg',
    'benchmarks/charts/sort-200k.svg', 'benchmarks/charts/sort-200k-memory.svg',
    'benchmarks/charts/str-comb.svg', 'benchmarks/charts/str-comb-memory.svg',
    'scripts/benchmark-all.mjs', 'scripts/benchmark-colors.mjs', 'scripts/benchmark-verify.mjs', 'scripts/repo.mjs',
  ];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Goose JIT changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Goose JIT stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Goose JIT paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-zig-bootstrap') {
  verifyPrimary();
  const names = ['make/benchmark-utilities.mk', 'make/repo.mk', 'scripts/benchmark-toolchains.mjs', 'scripts/repo.mjs'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Zig installer changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Zig installer stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Zig installer paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-zig-num-comb') {
  verifyPrimary();
  const names = ['README.md', 'make/benchmark.mk', 'make/repo.mk', 'num-comb/comb.zig', 'benchmarks/charts/num-comb.svg', 'benchmarks/charts/num-comb-memory.svg', 'scripts/benchmark-all.mjs', 'scripts/benchmark-verify.mjs', 'scripts/repo.mjs'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Zig numeric comb-sort changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Zig numeric comb-sort stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Zig numeric comb-sort paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-zig-assoc') {
  verifyPrimary();
  const names = ['README.md', 'assoc/hash_map.zig', 'benchmarks/charts/assoc.svg', 'benchmarks/charts/assoc-memory.svg', 'make/repo.mk', 'scripts/repo.mjs'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Zig associative-map changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Zig associative-map stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Zig associative-map paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-zig-assoc-small') {
  verifyPrimary();
  const names = ['README.md', 'assoc-small/hash_map.zig', 'benchmarks/charts/assoc-small.svg', 'benchmarks/charts/assoc-small-memory.svg', 'make/repo.mk', 'scripts/repo.mjs'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Zig small associative-map changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Zig small associative-map stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Zig small associative-map paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-zig-prime') {
  verifyPrimary();
  const names = ['README.md', 'make/repo.mk', 'prime/prime-division.zig', 'prime/prime-segmented.zig', 'scripts/benchmark-all.mjs', 'scripts/repo.mjs', 'benchmarks/charts/prime.svg', 'benchmarks/charts/prime-memory.svg', 'benchmarks/charts/prime-segmented.svg', 'benchmarks/charts/prime-segmented-memory.svg'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Zig prime changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Zig prime stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Zig prime paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-zig-parse') {
  verifyPrimary();
  const names = ['README.md', 'make/repo.mk', 'parse/convert.zig', 'scripts/repo.mjs', 'benchmarks/charts/parse.svg', 'benchmarks/charts/parse-memory.svg'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Zig parse changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Zig parse stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Zig parse paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-zig-bigint') {
  verifyPrimary();
  const names = ['README.md', 'make/repo.mk', 'parse/bigint.zig', 'scripts/repo.mjs', 'benchmarks/charts/bigint.svg', 'benchmarks/charts/bigint-memory.svg'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Zig BigInt changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Zig BigInt stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Zig BigInt paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-zig-sort') {
  verifyPrimary();
  const names = ['README.md', 'make/repo.mk', 'scripts/benchmark-all.mjs', 'scripts/repo.mjs', 'sort/sort.zig', 'benchmarks/charts/sort.svg', 'benchmarks/charts/sort-memory.svg', 'benchmarks/charts/sort-200k.svg', 'benchmarks/charts/sort-200k-memory.svg'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Zig sorting changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Zig sorting stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Zig sorting paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-zig-str-comb') {
  verifyPrimary();
  const names = ['README.md', 'make/repo.mk', 'scripts/benchmark-all.mjs', 'scripts/repo.mjs', 'str-comb/scomb.zig', 'benchmarks/charts/str-comb.svg', 'benchmarks/charts/str-comb-memory.svg'];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Zig string comb changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Zig string comb stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Zig string comb paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-goose-cedar') {
  verifyPrimary();
  const names = [
    'Makefile',
    'README.md',
    'assoc/assoc-cedar-trie.goose',
    'benchmarks/charts/assoc.svg',
    'benchmarks/charts/assoc-memory.svg',
    'benchmarks/charts/assoc-small.svg',
    'benchmarks/charts/assoc-small-memory.svg',
    'scripts/benchmark-all.mjs',
    'scripts/benchmark-goose-check.mjs',
    'scripts/benchmark-verify.mjs',
    'scripts/repo.mjs',
  ];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Goose Cedar trie changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Goose Cedar stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Goose Cedar paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-goose-swiss') {
  verifyPrimary();
  const names = [
    'Makefile',
    'README.md',
    'assoc/assoc-swiss.goose',
    'benchmarks/charts/assoc.svg',
    'benchmarks/charts/assoc-memory.svg',
    'benchmarks/charts/assoc-small.svg',
    'benchmarks/charts/assoc-small-memory.svg',
    'scripts/benchmark-all.mjs',
    'scripts/benchmark-goose-check.mjs',
    'scripts/benchmark-verify.mjs',
    'scripts/repo.mjs',
  ];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Goose Swiss changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Goose Swiss stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Goose Swiss paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-goose-haxmap') {
  verifyPrimary();
  const names = [
    'Makefile',
    'README.md',
    'assoc/assoc-haxmap.goose',
    'benchmarks/charts/assoc.svg',
    'benchmarks/charts/assoc-memory.svg',
    'benchmarks/charts/assoc-small.svg',
    'benchmarks/charts/assoc-small-memory.svg',
    'scripts/benchmark-all.mjs',
    'scripts/benchmark-goose-check.mjs',
    'scripts/benchmark-verify.mjs',
    'scripts/repo.mjs',
  ];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Goose haxmap changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Goose haxmap stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Goose haxmap paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-goose-judy') {
  verifyPrimary();
  const names = [
    'Makefile',
    'README.md',
    'assoc/assoc-judy.goose',
    'benchmarks/charts/assoc.svg',
    'benchmarks/charts/assoc-memory.svg',
    'benchmarks/charts/assoc-small.svg',
    'benchmarks/charts/assoc-small-memory.svg',
    'scripts/benchmark-all.mjs',
    'scripts/benchmark-goose-check.mjs',
    'scripts/benchmark-verify.mjs',
    'scripts/repo.mjs',
  ];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Goose Judy changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Goose Judy stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Goose Judy paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-goose-assoc-small') {
  verifyPrimary();
  const names = [
    'Makefile',
    'README.md',
    'assoc-small/assoc.goose',
    'benchmarks/charts/assoc-small.svg',
    'benchmarks/charts/assoc-small-memory.svg',
    'scripts/benchmark-all.mjs',
    'scripts/benchmark-goose-check.mjs',
    'scripts/repo.mjs',
  ];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage Goose small associative-map changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Goose small associative-map stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged Goose small associative-map paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-timsort') {
  verifyPrimary();
  const names = [
    'Makefile',
    'README.md',
    'benchmarks/charts/sort.svg',
    'benchmarks/charts/sort-memory.svg',
    'scripts/benchmark-all.mjs',
    'scripts/repo.mjs',
    'sort/sort.goose',
    'sort/timsort.cpp',
    'sort/timsort.go',
    'sort/timsort.rs',
  ];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage TimSort changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`TimSort stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged TimSort paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-sort-csharp') {
  verifyPrimary();
  const names = [
    'README.md', 'make/benchmark.mk', 'make/repo.mk',
    'sort/bin-ins.cs', 'sort/bub.cs', 'sort/comb.cs', 'sort/heap.cs', 'sort/ins.cs',
    'sort/intro.cs', 'sort/merge.cs', 'sort/sel.cs', 'sort/shell.cs', 'sort/timsort.cs',
    'benchmarks/charts/assoc-memory.svg', 'benchmarks/charts/assoc-small-memory.svg',
    'benchmarks/charts/assoc-small.svg', 'benchmarks/charts/assoc.svg',
    'benchmarks/charts/bigint-memory.svg', 'benchmarks/charts/bigint.svg',
    'benchmarks/charts/json-map-memory.svg', 'benchmarks/charts/json-map.svg',
    'benchmarks/charts/json-record-memory.svg', 'benchmarks/charts/json-record.svg',
    'benchmarks/charts/num-comb-memory.svg', 'benchmarks/charts/num-comb.svg',
    'benchmarks/charts/parse-memory.svg', 'benchmarks/charts/parse.svg',
    'benchmarks/charts/prime-memory.svg', 'benchmarks/charts/prime-segmented-memory.svg',
    'benchmarks/charts/prime-segmented.svg', 'benchmarks/charts/prime.svg',
    'benchmarks/charts/sort-200k-memory.svg', 'benchmarks/charts/sort-200k.svg',
    'benchmarks/charts/sort-memory.svg', 'benchmarks/charts/sort.svg',
    'benchmarks/charts/str-comb-memory.svg', 'benchmarks/charts/str-comb.svg',
    'scripts/benchmark-all.mjs', 'scripts/repo.mjs',
  ];
  const stagedBefore = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = stagedBefore.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage C# sort changes with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`C# sort stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged C# sort paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-chart-colors') {
  verifyPrimary();
  const names = [
    'Makefile',
    'make/benchmark-utilities.mk',
    'benchmarks/charts/assoc.svg',
    'benchmarks/charts/assoc-memory.svg',
    'benchmarks/charts/assoc-small.svg',
    'benchmarks/charts/assoc-small-memory.svg',
    'benchmarks/charts/num-comb.svg',
    'benchmarks/charts/num-comb-memory.svg',
    'benchmarks/charts/prime.svg',
    'benchmarks/charts/prime-memory.svg',
    'benchmarks/charts/prime-segmented.svg',
    'benchmarks/charts/prime-segmented-memory.svg',
    'benchmarks/charts/sort.svg',
    'benchmarks/charts/sort-memory.svg',
    'benchmarks/charts/sort-200k.svg',
    'benchmarks/charts/sort-200k-memory.svg',
    'benchmarks/charts/str-comb.svg',
    'benchmarks/charts/str-comb-memory.svg',
    'scripts/benchmark-all.mjs',
    'scripts/benchmark-colors.mjs',
    'scripts/repo.mjs',
  ];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage chart colors with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Chart color stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged chart color paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-chart-labels') {
  verifyPrimary();
  const chartFiles = [
    'assoc.svg', 'assoc-memory.svg', 'assoc-small.svg', 'assoc-small-memory.svg',
    'bigint.svg', 'bigint-memory.svg', 'json-map.svg', 'json-map-memory.svg',
    'json-record.svg', 'json-record-memory.svg', 'num-comb.svg', 'num-comb-memory.svg',
    'parse.svg', 'parse-memory.svg', 'prime.svg', 'prime-memory.svg',
    'prime-segmented.svg', 'prime-segmented-memory.svg', 'sort.svg', 'sort-memory.svg',
    'sort-200k.svg', 'sort-200k-memory.svg', 'str-comb.svg', 'str-comb-memory.svg',
  ].map((name) => `benchmarks/charts/${name}`);
  const names = ['README.md', 'make/repo.mk', 'scripts/benchmark-all.mjs', 'scripts/repo.mjs', ...chartFiles];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage chart labels with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`Chart label stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged chart label paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'stage-javascript-support') {
  verifyPrimary();
  const workload = changedJavascriptWorkload(git(['show', 'HEAD:README.md']), await readFile('README.md', 'utf8'));
  const names = [...javascriptSupportPaths, 'README.md', ...javascriptWorkloads[workload].charts];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const unexpectedStaged = staged.filter((name) => !names.includes(name));
  if (unexpectedStaged.length) throw new Error(`Refusing to stage JavaScript runtime support with unrelated staged paths: ${unexpectedStaged.join(', ')}`);
  if (staged.length) git(['restore', '--staged', '--', ...staged]);
  const unexpected = names.filter((name) => !allowed.includes(name));
  if (unexpected.length) throw new Error(`JavaScript runtime stage paths are not allowed: ${unexpected.join(', ')}`);
  git(['add', '-A', '--', ...names]);
  console.log(`Staged JavaScript ${workload} paths: ${stagedPaths().join(', ')}`);
} else if (operation === 'plan-goose-moves') {
  await planGooseMoves();
} else if (operation === 'move-goose') {
  await applyGooseMoves();
} else if (operation === 'review') {
  const names = stagedPaths();
  if (!names.length) throw new Error('No staged changes to review');
  git(['diff', '--cached', '--check']);
  const unstaged = git(['diff', '--name-only', '--', ...names]);
  if (unstaged) throw new Error(`Staged paths still have unstaged edits: ${unstaged}`);
  console.log(git(['diff', '--cached', '--stat']));
  const reviewPaths = names.filter((name) => name !== 'json/data/records.tsv');
  if (reviewPaths.length) console.log(git(['diff', '--cached', '--', ...reviewPaths]));
  if (names.includes('json/data/records.tsv')) {
    console.log('Omitted json/data/records.tsv from the printed diff; make json-inputs verifies its 10,000 rows and SHA-256.');
  }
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
} else if (operation === 'plan-sum-merge') {
  verifyPrimary();
  const payload = await loadWorktreeCheckpoint();
  if (hash(payload.patch) !== payload.patchSha256) throw new Error('Checkpoint patch hash does not match');
  const additions = addedLinesByPath(payload.patch, payload.paths);
  const head = git(['rev-parse', 'HEAD']);
  if (head === payload.head) throw new Error('The branch has not advanced beyond the checkpoint base');
  const files = {};
  for (const path of payload.paths) {
    const incoming = additions.get(path);
    if (!incoming.length || incoming.some((line) => line.trim().split(/\s+/).length !== 3 || !line.includes(' h1:'))) {
      throw new Error(`Unexpected go.sum entry format in ${path}`);
    }
    const current = rawGit(['show', `HEAD:${path}`]).split('\n').filter(Boolean);
    const entries = new Set(current);
    const before = entries.size;
    for (const line of incoming) entries.add(line);
    const content = `${[...entries].sort(compareSumEntries).join('\n')}\n`;
    files[path] = {
      content,
      sha256: hash(content),
      incomingCount: incoming.length,
      alreadyPresent: incoming.length - (entries.size - before),
      newEntries: entries.size - before,
    };
  }
  const plan = { head, patchSha256: payload.patchSha256, files };
  await writeFile(sumMergePlanPath, gzipSync(Buffer.from(JSON.stringify(plan))), { mode: 0o600, flag: 'wx' });
  console.log(`Planned checksum union at ${sumMergePlanPath} (base ${head}):`);
  for (const [path, item] of Object.entries(files)) {
    console.log(`${path}: ${item.incomingCount} local additions, ${item.alreadyPresent} already upstream, ${item.newEntries} to add; result SHA-256 ${item.sha256}`);
  }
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
  const plan = await loadSumMergePlan();
  if (plan.patchSha256 !== payload.patchSha256 || plan.head !== git(['rev-parse', 'HEAD'])) {
    throw new Error('The reviewed checksum plan no longer matches HEAD or the saved local edits');
  }
  if (git(['rev-parse', '-q', '--verify', 'MERGE_HEAD'], true)) throw new Error('Commit the merge before restoring the local edits');
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  if (staged.some((path) => !payload.paths.includes(path))) throw new Error(`Unexpected staged paths: ${staged.join(', ')}`);
  const unmerged = git(['diff', '--name-only', '--diff-filter=U']).split('\n').filter(Boolean);
  if (unmerged.some((path) => !payload.paths.includes(path))) throw new Error(`Unexpected unmerged paths: ${unmerged.join(', ')}`);
  for (const [path, item] of Object.entries(plan.files)) {
    if (hash(item.content) !== item.sha256) throw new Error(`Planned checksum content hash mismatch: ${path}`);
    await writeFile(path, item.content);
  }
  git(['restore', '--staged', '--', ...payload.paths]);
  if (git(['diff', '--name-only', '--diff-filter=U'])) throw new Error('A checksum path remains unresolved');
  if (git(['diff', '--cached', '--name-only', '--', ...payload.paths])) throw new Error('Checksum edits remain staged');
  git(['diff', '--check', '--', ...payload.paths]);
  await unlink(sumMergePlanPath);
  payload.restored = true;
  await writeFile(worktreeCheckpoint, gzipSync(Buffer.from(JSON.stringify(payload))), { mode: 0o600 });
  console.log(`Reapplied the checksum additions as sorted, unstaged working-tree edits. Review with make repo-review-worktree. Checkpoint retained at ${worktreeCheckpoint}.`);
} else if (operation === 'clean-worktree-checkpoint') {
  verifyPrimary();
  const payload = await loadWorktreeCheckpoint();
  if (!payload.restored) throw new Error('Reapply the checkpoint and review the worktree before removing it');
  await unlink(worktreeCheckpoint);
  console.log(`Removed the exact temporary checkpoint ${worktreeCheckpoint}.`);
} else if (operation === 'commit-javascript-support') {
  verifyPrimary();
  const names = stagedPaths();
  if (!names.includes('README.md')) throw new Error('Refusing JavaScript benchmark commit without a staged README section');
  const workload = changedJavascriptWorkload(git(['show', 'HEAD:README.md']), git(['show', ':README.md']));
  const allowedNames = new Set([...javascriptSupportPaths, 'README.md', ...javascriptWorkloads[workload].charts]);
  const unexpected = names.filter((name) => !allowedNames.has(name));
  if (unexpected.length) throw new Error(`Refusing JavaScript benchmark commit with unrelated staged paths: ${unexpected.join(', ')}`);
  git(['diff', '--cached', '--check']);
  if (git(['diff', '--name-only', '--', ...names])) throw new Error('Staged JavaScript benchmark paths still have unstaged edits');
  git(['commit', '-m', `Add Node.js and Deno ${workload} benchmark results`]);
  console.log(`Committed ${names.length} Node.js and Deno ${workload} result paths.`);
} else if (operation === 'commit') {
  verifyPrimary();
  const names = stagedPaths();
  if (!names.length) throw new Error('No staged changes to commit');
  git(['diff', '--cached', '--check']);
  if (git(['diff', '--name-only', '--', ...names])) throw new Error('Staged paths still have unstaged edits');
  const inferredMessage = names.includes('prime/prime-segmented.goose')
    ? 'Add Goose segmented-sieve benchmark'
    : names.includes('benchmarks/results.tsv') && names.includes('benchmarks/charts/prime-segmented.svg') && names.includes('make/benchmark.mk')
      ? 'Refresh Goose segmented-sieve benchmarks'
    : names.includes('scripts/prime-workload-config.mjs') && names.includes('scripts/benchmark-goose-check.mjs')
    ? 'Repair benchmark migration and verification'
    : names.includes('parse/convert.cs') || names.includes('parse/convert.vb')
    ? 'Add C# and Visual Basic conversion benchmarks'
    : names.includes('parse/bigint.cs') || names.includes('parse/bigint.vb')
      ? 'Add C# and Visual Basic bigint benchmarks'
      : names.includes('benchmarks/charts/assoc.svg')
        ? 'Record C# associative-map benchmark results'
        : names.includes('benchmarks/charts/num-comb.svg')
          ? 'Record C# numeric comb-sort benchmark results'
          : 'Refresh comparative language benchmarks';
  git(['commit', '-m', process.argv[3] || inferredMessage]);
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
  throw new Error('usage: make repo-state | repo-stage | repo-stage-benchmark-routing | repo-review | repo-review-worktree | repo-plan-worktree | repo-preserve-worktree | repo-plan-sum-merge | repo-restore-worktree | repo-clean-worktree-checkpoint | repo-commit | repo-commit-benchmark-routing | repo-fetch | repo-merge | repo-push');
}
