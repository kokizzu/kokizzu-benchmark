import { readFileSync } from 'node:fs';

const rows = readFileSync('data/conversions.tsv', 'utf8').trim().split('\n');
const batches = 16;
if (rows.length !== 10000) throw new Error('wrong conversion input size');
const small = [], wide = [], scaled = [];
for (const line of rows) {
  const fields = line.split('\t');
  small.push(Number(fields[0])); wide.push(BigInt(fields[1])); scaled.push(Number(fields[2]));
}
const text32 = new Array(rows.length), text64 = new Array(rows.length);
const textf32 = new Array(rows.length), textf64 = new Array(rows.length);
let chars32 = 0, chars64 = 0, charsf32 = 0, charsf64 = 0;
let sum32 = 0, sum64 = 0n, sumf32 = 0, sumf64 = 0;
for (let batch = 0; batch < batches; batch++) {
chars32 = chars64 = charsf32 = charsf64 = 0;
sum32 = sumf32 = sumf64 = 0; sum64 = 0n;
for (let i = 0; i < rows.length; i++) {
  text32[i] = String(Math.trunc(small[i]));
  text64[i] = wide[i].toString();
  textf32[i] = Math.fround(scaled[i] / 100000).toFixed(5);
  textf64[i] = (scaled[i] / 100000).toFixed(5);
  chars32 += text32[i].length; chars64 += text64[i].length;
  charsf32 += textf32[i].length; charsf64 += textf64[i].length;
}
for (let i = 0; i < rows.length; i++) {
  const p32 = Number.parseInt(text32[i], 10);
  const p64 = BigInt(text64[i]);
  const pf32 = Math.fround(Number.parseFloat(textf32[i]));
  const pf64 = Number.parseFloat(textf64[i]);
  sum32 += p32; sum64 += p64;
  sumf32 += Math.floor(pf32 * 100000 + 0.5); sumf64 += Math.floor(pf64 * 100000 + 0.5);
}
}
process.stdout.write(`i32_chars=${chars32} i32_sum=${sum32} i64_chars=${chars64} i64_sum=${sum64} f32_chars=${charsf32} f32_scaled_sum=${sumf32} f64_chars=${charsf64} f64_scaled_sum=${sumf64}\n`);
