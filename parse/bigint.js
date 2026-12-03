import { readFileSync } from 'node:fs';
const COUNT = 496;
const REPETITIONS = 1000;
const WIDTHS = [128, 256, 512, 1024, 2048];
const PAIR_COUNTS = [256, 128, 64, 32, 16];
const MOD = 1000000007n;
const rows = readFileSync('data/bigint.tsv', 'utf8').trim().split(/\r?\n/);
if (rows.length !== COUNT) throw new Error('wrong bigint input size');
const pairs = rows.map((line) => {
  const fields = line.split('\t');
  if (fields.length !== 2) throw new Error('bad bigint row');
  return [BigInt(fields[0]), BigInt(fields[1])];
});
const sums = Array.from({ length: 5 }, () => [0n, 0n, 0n, 0n]);
let offset = 0;
for (let group = 0; group < WIDTHS.length; group += 1) {
  for (let repetition = 0; repetition < REPETITIONS; repetition += 1) {
    for (let index = offset; index < offset + PAIR_COUNTS[group]; index += 1) {
      const [a, b] = pairs[index];
      const values = [a + b, a * b, a / b, a % b];
      for (let i = 0; i < values.length; i += 1) sums[group][i] = (sums[group][i] + values[i] % MOD) % MOD;
    }
  }
  offset += PAIR_COUNTS[group];
}
for (let group = 0; group < WIDTHS.length; group += 1) {
  console.log('bits=' + WIDTHS[group] + ' add=' + sums[group][0] + ' mul=' + sums[group][1] + ' div=' + sums[group][2] + ' rem=' + sums[group][3]);
}
