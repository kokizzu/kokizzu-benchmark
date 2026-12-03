import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expectedPrimeCheckpoints, PRIME_TARGET, SEGMENTED_PRIME_TARGET } from './prime-workload-config.mjs';

const root = path.resolve(import.meta.dirname, '..');
const compilerRoot = '/tmp/kokizzu-goose-v2026.4';
const sources = ['assoc/assoc-hat-trie.goose', 'assoc/assoc-cedar-trie.goose', 'assoc/assoc-swiss.goose', 'assoc/assoc-haxmap.goose', 'assoc/assoc-judy.goose', 'assoc-small/assoc.goose', 'prime/prime.goose', 'prime/prime-segmented.goose', 'sort/sort.goose'];
const primeCheckpoints = expectedPrimeCheckpoints(PRIME_TARGET);
const segmentedPrimeCheckpoints = expectedPrimeCheckpoints(SEGMENTED_PRIME_TARGET);
const addressSpaceLimitBytes = 32 * 1024 ** 3;

function findCompiler(directory) {
  if (!fs.existsSync(directory)) return null;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const candidate = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = findCompiler(candidate);
      if (nested) return nested;
    } else if (entry.name === 'goose') return candidate;
  }
  return null;
}

const compiler = findCompiler(compilerRoot);
if (!compiler) throw new Error(`verified local Goose v2026.4 compiler not found under ${compilerRoot}`);
const version = spawnSync(compiler, ['version'], { encoding: 'utf8', timeout: 5000 });
if (version.status !== 0 || !`${version.stdout ?? ''}\n${version.stderr ?? ''}`.includes('2026.4')) {
  throw new Error('the local Goose compiler did not report the expected v2026.4 version');
}
for (const source of sources) {
  const result = spawnSync(compiler, ['check', source], {
    cwd: root,
    encoding: 'utf8',
    timeout: 60_000,
    maxBuffer: 8 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${source} failed Goose typechecking: ${result.error?.message ?? result.stderr ?? result.stdout ?? `exit ${result.status}`}`);
  }
  console.log(`PASS ${source}: Goose check`);
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kokizzu-goose-prime-check-'));
try {
  const binary = path.join(tempDir, 'prime');
  const runLimited = (command, args) => spawnSync('/usr/bin/prlimit', [`--as=${addressSpaceLimitBytes}`, '--', command, ...args], {
    cwd: root,
    encoding: 'utf8',
    timeout: 60_000,
    maxBuffer: 8 * 1024 * 1024,
  });
  const build = runLimited(compiler, ['build', '-o', binary, 'prime/prime.goose']);
  if (build.error || build.status !== 0) {
    throw new Error(`prime/prime.goose failed to build: ${build.error?.message ?? build.stderr ?? build.stdout ?? `exit ${build.status}`}`);
  }
  const run = runLimited(binary, []);
  if (run.error || run.status !== 0) {
    throw new Error(`compiled Goose prime failed: ${run.error?.message ?? run.stderr ?? run.stdout ?? `exit ${run.status}`}`);
  }
  const checkpoints = (run.stdout ?? '').trim().split(/\r?\n/);
  if (checkpoints.length !== primeCheckpoints.length || checkpoints.some((value, index) => value !== primeCheckpoints[index])) {
    throw new Error(`prime checkpoint mismatch: expected ${primeCheckpoints.join(',')}; got ${checkpoints.join(',')}`);
  }
  console.log(`PASS prime/prime.goose: ${primeCheckpoints.length} exact prime checkpoints through ${PRIME_TARGET}`);

  const segmentedBinary = path.join(tempDir, 'prime-segmented');
  const segmentedBuild = runLimited(compiler, ['build', '-o', segmentedBinary, 'prime/prime-segmented.goose']);
  if (segmentedBuild.error || segmentedBuild.status !== 0) {
    throw new Error(`prime/prime-segmented.goose failed to build: ${segmentedBuild.error?.message ?? segmentedBuild.stderr ?? segmentedBuild.stdout ?? `exit ${segmentedBuild.status}`}`);
  }
  const verifySegmentedOutput = (label, result) => {
    if (result.error || result.status !== 0) {
      throw new Error(`${label} failed: ${result.error?.message ?? result.stderr ?? result.stdout ?? `exit ${result.status}`}`);
    }
    const checkpoints = (result.stdout ?? '').trim().split(/\r?\n/);
    if (checkpoints.length !== segmentedPrimeCheckpoints.length || checkpoints.some((value, index) => value !== segmentedPrimeCheckpoints[index])) {
      throw new Error(`${label} checkpoint mismatch: expected ${segmentedPrimeCheckpoints.join(',')}; got ${checkpoints.join(',')}`);
    }
    console.log(`PASS ${label}: ${segmentedPrimeCheckpoints.length} exact prime checkpoints through ${SEGMENTED_PRIME_TARGET}`);
  };
  verifySegmentedOutput('compiled prime/prime-segmented.goose', runLimited(segmentedBinary, []));
  verifySegmentedOutput('Goose JIT prime/prime-segmented.goose', runLimited(compiler, ['--jit', 'prime/prime-segmented.goose']));
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
