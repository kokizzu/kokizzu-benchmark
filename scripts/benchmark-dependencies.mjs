import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assocDir = path.join(root, 'assoc');
const modPath = path.join(assocDir, 'go.mod');
const sumPath = path.join(assocDir, 'go.sum');
const mode = process.argv[2];
const pinned = new Map([
  ['github.com/alphadose/haxmap', 'v1.2.0'],
  ['github.com/cornelk/hashmap', 'v1.0.8'],
  ['github.com/dolthub/swiss', 'v0.1.0'],
  ['github.com/dolthub/maphash', 'v0.0.0-20221220182448-74e1e1ea1577'],
]);

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function gitFile(relativePath) {
  const result = spawnSync('git', ['show', `HEAD:${relativePath}`], { cwd: root, encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error(`cannot inspect committed ${relativePath}: ${result.stderr ?? result.error?.message ?? ''}`);
  return result.stdout ?? '';
}

function loadLockedModules() {
  const mod = readFileSync(modPath, 'utf8');
  const sum = readFileSync(sumPath, 'utf8').split(/\r?\n/);
  for (const [module, version] of pinned) {
    const requirement = new RegExp(`^\\s*${module.replaceAll('/', '\\/')}\\s+${version.replaceAll('.', '\\.')}([\\s]|$)`, 'm');
    if (!requirement.test(mod)) throw new Error(`${module}@${version} is not pinned in assoc/go.mod`);
    const moduleChecksum = `${module} ${version} h1:`;
    const goModChecksum = `${module} ${version}/go.mod h1:`;
    if (!sum.some((line) => line.startsWith(moduleChecksum)) || !sum.some((line) => line.startsWith(goModChecksum))) {
      throw new Error(`${module}@${version} is missing one of its locked checksums in assoc/go.sum`);
    }
  }
  return { mod, sum: readFileSync(sumPath, 'utf8') };
}

function validateResolvedSums() {
  const committedMod = gitFile('assoc/go.mod');
  if (hash(committedMod) !== hash(readFileSync(modPath, 'utf8'))) throw new Error('assoc/go.mod changed; refusing module-cache verification');
  const committedSums = new Set(gitFile('assoc/go.sum').split(/\r?\n/).filter(Boolean));
  const currentSums = readFileSync(sumPath, 'utf8').split(/\r?\n/).filter(Boolean);
  const currentSet = new Set(currentSums);
  const removed = [...committedSums].filter((line) => !currentSet.has(line));
  if (removed.length) throw new Error(`assoc/go.sum dropped committed checksums: ${removed.join(', ')}`);
  const additions = currentSums.filter((line) => !committedSums.has(line));
  for (const line of additions) {
    const [module, version, checksum] = line.split(' ');
    const goModVersion = version?.endsWith('/go.mod') ? version : `${version}/go.mod`;
    const pinnedModHash = [...committedSums].some((locked) => locked.startsWith(`${module} ${goModVersion} h1:`));
    if (!module || !checksum?.startsWith('h1:') || !pinnedModHash) {
      throw new Error(`new checksum is not anchored to a committed go.mod checksum: ${line}`);
    }
  }
  return additions;
}

loadLockedModules();
console.log('Pinned associative-map modules (exact versions; checksums present):');
for (const [module, version] of pinned) console.log(`- ${module}@${version}`);
console.log('Transitive modules will be resolved only from the assoc/go.mod dependency graph and verified with sum.golang.org and assoc/go.sum.');

if (mode === 'plan') {
  const base = spawnSync('git', ['show', 'HEAD:assoc/go.sum'], { cwd: root, encoding: 'utf8' });
  if (base.error || base.status !== 0) throw new Error(`cannot inspect committed assoc/go.sum: ${base.stderr ?? base.error?.message ?? ''}`);
  const prior = new Set((base.stdout ?? '').split(/\r?\n/).filter(Boolean));
  const additions = readFileSync(sumPath, 'utf8').split(/\r?\n/).filter((line) => line && !prior.has(line));
  console.log(`Checksums added locally after dependency resolution: ${additions.length}`);
  for (const line of additions) console.log(`+ ${line}`);
  process.exit(0);
}
if (mode === 'verify') {
  const verify = spawnSync('go', ['mod', 'verify'], {
    cwd: assocDir,
    env: { ...process.env, GOPROXY: 'off', GOSUMDB: 'sum.golang.org', GOTOOLCHAIN: 'local', GOWORK: 'off' },
    encoding: 'utf8',
    timeout: 60_000,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (verify.error || verify.status !== 0) throw new Error(`downloaded module cache failed go mod verify: ${verify.error?.message ?? verify.stderr ?? verify.stdout ?? `exit ${verify.status}`}`);
  const additions = validateResolvedSums();
  console.log((verify.stdout ?? '').trim() || 'all modules verified');
  console.log(`Verified offline; ${additions.length} module content checksum(s) are anchored by committed go.mod hashes.`);
  process.exit(0);
}
if (mode !== 'fetch') throw new Error('Usage: make benchmark-assoc-deps-plan | make benchmark-fetch-assoc-deps | make benchmark-verify-assoc-deps');

const fetchEnv = {
  ...process.env,
  GOPROXY: 'https://proxy.golang.org',
  GOSUMDB: 'sum.golang.org',
  GONOSUMDB: '',
  GONOPROXY: '',
  GOTOOLCHAIN: 'local',
  GOWORK: 'off',
};
const download = spawnSync('go', ['mod', 'download', 'all'], {
  cwd: assocDir,
  env: fetchEnv,
  encoding: 'utf8',
  timeout: 300_000,
  maxBuffer: 64 * 1024 * 1024,
});
if (download.error || download.status !== 0) {
  throw new Error(`pinned Go module download failed: ${download.error?.message ?? download.stderr ?? download.stdout ?? `exit ${download.status}`}`);
}

const verify = spawnSync('go', ['mod', 'verify'], {
  cwd: assocDir,
  env: { ...fetchEnv, GOPROXY: 'off' },
  encoding: 'utf8',
  timeout: 60_000,
  maxBuffer: 16 * 1024 * 1024,
});
if (verify.error || verify.status !== 0) {
  throw new Error(`downloaded module cache failed go mod verify: ${verify.error?.message ?? verify.stderr ?? verify.stdout ?? `exit ${verify.status}`}`);
}
loadLockedModules();
const additions = validateResolvedSums();
console.log((verify.stdout ?? '').trim() || 'all modules verified');
console.log(`Pinned associative-map module cache is ready; ${additions.length} verified checksum line(s) added to assoc/go.sum; go.mod is unchanged.`);
