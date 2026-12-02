import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const toolDir = path.join(root, 'parse', 'tools');
const action = process.argv[2] ?? 'generate';
if (action === 'tidy') {
  execFileSync('go', ['mod', 'tidy'], {
    cwd: toolDir,
    stdio: 'inherit',
    env: { ...process.env, GOPROXY: 'off', GOTOOLCHAIN: 'local' },
  });
  process.stdout.write('Tidied pinned generator modules in offline mode.\n');
} else if (action === 'generate') {
  execFileSync('go', ['run', '.'], {
    cwd: toolDir,
    stdio: 'inherit',
    env: { ...process.env, GOPROXY: 'off', GOTOOLCHAIN: 'local' },
  });
} else {
  throw new Error(`unknown action: ${action}`);
}
if (action !== 'generate') process.exit(0);
for (const name of ['conversions.tsv', 'bigint.tsv']) {
  const bytes = readFileSync(path.join(root, 'parse', 'data', name));
  process.stdout.write(`${name}: ${bytes.length} bytes; SHA-256 ${createHash('sha256').update(bytes).digest('hex')}\n`);
}
