import { readFileSync } from 'node:fs';
const COUNT = 1000;
const BATCHES = 16;
const MOD = 1000000007n;
const rows = readFileSync('data/bigint.tsv', 'utf8').trim().split(/\r?\n/);
if (rows.length !== COUNT) throw new Error('wrong bigint input size');
const pairs = rows.map((line) => {
  const fields = line.split('\t');
  if (fields.length !== 2) throw new Error('bad bigint row');
  return [BigInt(fields[0]), BigInt(fields[1])];
});
let sums = [0n, 0n, 0n, 0n];
for (let batch = 0; batch < BATCHES; batch += 1) {
  sums = [0n, 0n, 0n, 0n];
  for (const [a, b] of pairs) {
    const values = [a + b, a * b, a / b, a % b];
    for (let i = 0; i < values.length; i += 1) sums[i] = (sums[i] + values[i] % MOD) % MOD;
  }
}
console.log('add=' + sums[0] + ' mul=' + sums[1] + ' div=' + sums[2] + ' rem=' + sums[3]);
