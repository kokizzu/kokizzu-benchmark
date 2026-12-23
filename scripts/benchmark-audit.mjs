import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const workloads = ['assoc', 'assoc-small', 'num-comb', 'prime', 'parse', 'json', 'bigint', 'sort', 'str-comb'];
const sourceExtensions = new Set(['.blood', '.c', '.cc', '.cpp', '.cr', '.cs', '.dart', '.go', '.goose', '.java', '.jl', '.js', '.lua', '.nim', '.php', '.py', '.rb', '.rs', '.v', '.vb', '.zig']);
const bloodBin = path.join(process.env.HOME ?? '', '.blood', 'bin');
if (process.env.HOME && !(process.env.PATH ?? '').split(path.delimiter).includes(bloodBin)) process.env.PATH = `${bloodBin}${path.delimiter}${process.env.PATH ?? ''}`;
const tools = [
  ['gcc', ['--version']], ['g++', ['--version']], ['go', ['version']], ['javac', ['-version']],
  ['java', ['--version']], ['bun', ['--version']], ['node', ['--version']], ['pypy', ['--version']], ['pypy3', ['--version']],
  ['python3', ['--version']], ['lua', ['-v']], ['luajit', ['-v']], ['ruby', ['--version']],
  ['php', ['--version']], ['julia', ['--version']], ['v', ['-version']], ['nim', ['--version']],
  ['crystal', ['--version']], ['dart', ['--version']], ['blood', ['--version']], ['tcc', ['--version']], ['rustc', ['--version']], ['zig', ['version']],
  ['dotnet', ['--list-sdks']],
  ['/usr/bin/prlimit', ['--version']],
];

function firstLine(command, args) {
  let result;
  try {
    result = spawnSync(command, args, { encoding: 'utf8', timeout: 5000 });
  } catch {
    return 'not installed';
  }
  if (result.error) return 'not installed';
  const text = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim();
  return text.split(/\r?\n/).find(Boolean) ?? `exit ${result.status}`;
}

process.stdout.write('Workload source inventory (source only; no commands or dependencies run):\n');
for (const workload of workloads) {
  const sourceDirectory = ['parse', 'bigint'].includes(workload) ? 'parse' : workload;
  const dir = path.join(root, sourceDirectory);
  if (!fs.existsSync(dir)) continue;
  const prefix = workload === 'parse' ? 'convert.' : workload === 'bigint' ? 'bigint.' : '';
  const files = fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== 'package.blood' && (!prefix || entry.name.startsWith(prefix)) && sourceExtensions.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
  process.stdout.write(`${workload}: ${files.length ? files.join(', ') : '(no sources)'}\n`);
}

process.stdout.write('\nAvailable local toolchains (version probes only; no downloads):\n');
for (const [command, args] of tools) process.stdout.write(`${command}: ${firstLine(command, args)}\n`);

process.stdout.write('\nPinned dependency manifests:\n');
for (const rel of ['go.mod', 'assoc/go.mod', 'ser-deser/go.mod', 'wsbench/go.mod']) {
  if (fs.existsSync(path.join(root, rel))) process.stdout.write(`${rel}\n`);
}

process.stdout.write('\nExisting C++ sort input and algorithm headers:\n');
for (const name of fs.readdirSync(path.join(root, 'sort')).filter((entry) => entry.endsWith('.cpp')).sort()) {
  const lines = fs.readFileSync(path.join(root, 'sort', name), 'utf8').split(/\r?\n/);
  const details = lines.filter((line) => /\b(?:const|constexpr|#define)\b.*\bN\b|\bN\s*=/.test(line));
  process.stdout.write(`sort/${name}: ${details.join(' | ') || '(input size not declared as N)'}\n`);
}
for (const workload of workloads) {
  const sourceDirectory = ['parse', 'bigint'].includes(workload) ? 'parse' : workload;
  const dir = path.join(root, sourceDirectory);
  if (!fs.existsSync(dir)) continue;
  const prefix = workload === 'parse' ? 'convert.' : workload === 'bigint' ? 'bigint.' : '';
  for (const name of fs.readdirSync(dir).filter((entry) => entry.endsWith('.goose') && (!prefix || entry.startsWith(prefix))).sort()) {
    process.stdout.write(`Goose implementation: ${sourceDirectory}/${name}${workload === 'bigint' ? ' (bigint)' : ''}\n`);
  }
}

process.stdout.write('\nJava entry-point declarations:\n');
for (const workload of ['assoc', 'assoc-small', 'num-comb', 'prime', 'str-comb', 'json']) {
  const directory = path.join(root, workload);
  for (const name of fs.readdirSync(directory).filter((entry) => entry.endsWith('.java')).sort()) {
    const rel = `${workload}/${name}`;
    const lines = fs.readFileSync(path.join(root, rel), 'utf8').split(/\r?\n/);
    const declarations = lines.filter((line) => /\bpackage\s|\bclass\s|\bstatic\s+void\s+main\s*\(/.test(line));
    process.stdout.write(`${rel}: ${declarations.join(' | ')}\n`);
  }
}

process.stdout.write('\nPrime workload loop/output lines:\n');
for (const name of fs.readdirSync(path.join(root, 'prime')).filter((entry) => /\.(cpp|cr|cs|dart|go|goose|java|jl|js|lua|nim|php|py|rb|rs|v|vb|zig)$/i.test(entry)).sort()) {
  const lines = fs.readFileSync(path.join(root, 'prime', name), 'utf8').split(/\r?\n/);
  const details = lines.filter((line) => /\b(for|while|range|limit|MAX|N\s*=|echo|print|puts|printf|println)\b/.test(line)).slice(0, 8);
  process.stdout.write(`prime/${name}: ${details.join(' | ')}\n`);
}

const syntax = spawnSync(process.execPath, ['--check', path.join(root, 'scripts', 'benchmark-all.mjs')], { encoding: 'utf8' });
if (syntax.status !== 0) throw new Error(`benchmark runner syntax check failed: ${syntax.stderr ?? syntax.stdout ?? ''}`);
const checkpointSyntax = spawnSync(process.execPath, ['--check', path.join(root, 'scripts', 'benchmark-checkpoint.mjs')], { encoding: 'utf8' });
if (checkpointSyntax.status !== 0) throw new Error(`benchmark checkpoint syntax check failed: ${checkpointSyntax.stderr ?? checkpointSyntax.stdout ?? ''}`);
process.stdout.write('\nBenchmark runner and workload checkpoint syntax: ok\n');
if (firstLine('bun', ['--version']) !== 'not installed') {
  const bunSmoke = spawnSync('bun', ['-e', 'globalThis.print ??= function() {}; require("node:path");'], { encoding: 'utf8' });
  if (bunSmoke.status !== 0) throw new Error('Bun eval/require shim check failed: ' + (bunSmoke.stderr ?? bunSmoke.stdout ?? ''));
  process.stdout.write('Bun eval/require shim: ok\n');
}

process.stdout.write('\nPinned assoc Go module requirements:\n');
for (const line of fs.readFileSync(path.join(root, 'assoc', 'go.mod'), 'utf8').split(/\r?\n/).filter((item) => /^\s+github\.com\//.test(item))) {
  process.stdout.write(`${line.trim()}\n`);
}
process.stdout.write('\nGo association package imports:\n');
for (const line of fs.readFileSync(path.join(root, 'assoc', 'map.go'), 'utf8').split(/\r?\n/).filter((item) => /github\.com\//.test(item))) {
  process.stdout.write(`${line.trim()}\n`);
}
process.stdout.write('\nGo association benchmark plans:\n');
for (const [index, line] of fs.readFileSync(path.join(root, 'scripts', 'benchmark-all.mjs'), 'utf8').split(/\r?\n/).entries()) {
  if (/mainPlans|haxmap|swiss|hashmap|isAssocModulePackage|sampleTimeoutMs|tmpRoot|const root|const mode|const planned|readPreviousResults|goosePath|allPlans|selectedGoose|prior\.notMeasured/.test(line)) process.stdout.write(`${index + 1}: ${line.trim()}\n`);
}
for (const entry of fs.readdirSync(path.join(root, 'assoc'), { withFileTypes: true }).filter((item) => item.isDirectory() && item.name.startsWith('go-'))) {
  const directory = path.join(root, 'assoc', entry.name);
  for (const name of fs.readdirSync(directory).filter((item) => item.endsWith('.go'))) {
    const imports = fs.readFileSync(path.join(directory, name), 'utf8').split(/\r?\n/).filter((line) => /github\.com\//.test(line));
    process.stdout.write(`${entry.name}/${name}: ${imports.map((line) => line.trim()).join(' | ')}\n`);
  }
}
if (!fs.existsSync('/usr/bin/timeout')) throw new Error('required timeout tool /usr/bin/timeout is not installed');
process.stdout.write('/usr/bin/timeout: available\n');
const vExecutable = (process.env.PATH ?? '').split(path.delimiter)
  .map((directory) => path.join(directory, 'v'))
  .find((candidate) => fs.existsSync(candidate));
process.stdout.write(`V executable path: ${vExecutable ? fs.realpathSync(vExecutable) : 'not installed'}\n`);
const disk = spawnSync('df', ['-Pk', root], { encoding: 'utf8' });
const availableKiB = Number((disk.stdout ?? '').trim().split(/\r?\n/).at(-1)?.trim().split(/\s+/)[3]);
process.stdout.write(`Free space at repository: ${Number.isFinite(availableKiB) ? `${(availableKiB / 1024 ** 2).toFixed(1)} GiB` : 'unknown'}\n`);
if (vExecutable) {
  const vRoot = path.dirname(fs.realpathSync(vExecutable));
  const remote = spawnSync('git', ['-C', vRoot, 'remote', 'get-url', 'origin'], { encoding: 'utf8' });
  const branch = spawnSync('git', ['-C', vRoot, 'branch', '--show-current'], { encoding: 'utf8' });
  const dirty = spawnSync('git', ['-C', vRoot, 'status', '--porcelain'], { encoding: 'utf8' });
  process.stdout.write(`V checkout: ${vRoot}; remote: ${(remote.stdout ?? '').trim() || 'unknown'}; branch: ${(branch.stdout ?? '').trim() || 'unknown'}; ${dirty.status === 0 && !(dirty.stdout ?? '').trim() ? 'clean' : 'has changes or status is unavailable'}\n`);
}
const gooseCheckScript = spawnSync('bun', ['--check', 'scripts/benchmark-goose-check.mjs'], { cwd: root, encoding: 'utf8' });
if (gooseCheckScript.status !== 0) throw new Error(`Goose check script syntax failed: ${gooseCheckScript.stderr ?? gooseCheckScript.stdout ?? ''}`);
const toolchainScriptCheck = spawnSync('bun', ['--check', 'scripts/benchmark-toolchains.mjs'], { cwd: root, encoding: 'utf8' });
if (toolchainScriptCheck.status !== 0) throw new Error(`toolchain installer syntax check failed: ${toolchainScriptCheck.stderr ?? toolchainScriptCheck.stdout ?? ''}`);
const makeDirectory = path.join(root, 'make');
const makefileSources = [path.join(root, 'Makefile'), ...fs.readdirSync(makeDirectory)
  .filter((name) => name.endsWith('.mk'))
  .map((name) => path.join(makeDirectory, name))];
const makefile = makefileSources.map((source) => fs.readFileSync(source, 'utf8')).join('\n');
for (const target of ['benchmark-v', 'benchmark-toolchains', 'benchmark-toolchains-plan', 'benchmark-update-v', 'benchmark-install-toolchains', 'benchmark-toolchains-verify', 'benchmark-goose-check', 'benchmark-goose-hat-trie', 'benchmark-goose-sort', 'benchmark-blood-num-comb']) {
  if (!new RegExp(`^${target}:`, 'm').test(makefile)) throw new Error(`missing Makefile target ${target}`);
}
process.stdout.write('Toolchain installer syntax and benchmark targets: ok\n');
const toolchainPlan = spawnSync('bun', ['scripts/benchmark-toolchains.mjs', 'plan'], { cwd: root, encoding: 'utf8', timeout: 30_000 });
if (toolchainPlan.error || toolchainPlan.status !== 0) throw new Error(`toolchain install plan failed: ${toolchainPlan.stderr ?? toolchainPlan.error?.message ?? ''}`);
process.stdout.write(toolchainPlan.stdout ?? '');
