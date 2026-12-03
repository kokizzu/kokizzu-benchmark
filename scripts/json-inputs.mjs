import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const toolDir = path.join(root, 'parse', 'tools');
execFileSync('go', ['run', '.', 'json'], {
  cwd: toolDir,
  stdio: 'inherit',
  env: { ...process.env, GOPROXY: 'off', GOTOOLCHAIN: 'local' },
});

const records = readFileSync(path.join(root, 'json', 'data', 'records.tsv'));
const manifest = readFileSync(path.join(root, 'json', 'data', 'manifest.txt'), 'utf8');
const sha256 = createHash('sha256').update(records).digest('hex');
const expected = manifest.match(/^sha256_records=([\da-f]{64})$/m)?.[1];
const count = records.toString('utf8').trimEnd().split(/\r?\n/).length;
if (sha256 !== expected || count !== 10_000 || !/^rounds=100$/m.test(manifest)) {
  throw new Error(`JSON fixture verification failed: rows=${count}, sha256=${sha256}, manifest=${expected ?? 'missing'}`);
}
process.stdout.write(`Verified ${count} shared JSON records; SHA-256 ${sha256}\n`);
