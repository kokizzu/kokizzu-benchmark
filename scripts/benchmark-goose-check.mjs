import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const compilerRoot = '/tmp/kokizzu-goose-v2026.4';
const sources = ['goose/assoc-hat-trie.goose', 'goose/sort.goose'];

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
