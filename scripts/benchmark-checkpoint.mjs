import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const workload = process.argv[2];
const workloads = new Set(['assoc', 'assoc-small', 'num-comb', 'prime', 'sort', 'str-comb']);

if (!workloads.has(workload)) {
  throw new Error(`Expected one workload slug: ${[...workloads].join(', ')}`);
}

const modes = ['v', 'toolchains'];
if (workload === 'assoc' || workload === 'assoc-small') modes.push('goose-hat-trie');
if (workload === 'sort') modes.push('goose-sort');

console.log(`Checkpoint ${workload}: running only missing entries for ${modes.join(', ')}`);
for (const mode of modes) {
  const args = [path.join(root, 'scripts', 'benchmark-all.mjs'), mode];
  if (mode !== 'goose-sort') args.push(workload);
  const result = spawnSync('bun', args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw new Error(`${mode} benchmark failed to start: ${result.error.message}`);
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
    break;
  }
}
