import { readFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';

const recordCount = 10_000;
const rounds = 100;
const mode = globalThis.Deno?.args?.[0] ?? process.argv[2];
if (mode !== 'map' && mode !== 'record') throw new Error('expected map or record mode');

class NestedRecord {
  constructor(enabled, label, ratio, values) {
    this.enabled = enabled;
    this.label = label;
    this.ratio = ratio;
    this.values = values;
  }
}

class RecordValue {
  constructor(active, count, fraction32, fraction64, id, label, nested, nullable, samples, tags) {
    this.active = active;
    this.count = count;
    this.fraction32 = fraction32;
    this.fraction64 = fraction64;
    this.id = id;
    this.label = label;
    this.nested = nested;
    this.nullable = nullable;
    this.samples = samples;
    this.tags = tags;
  }

  static empty() {
    return new RecordValue(false, 0, 0, 0, 0, '', new NestedRecord(false, '', 0, []), null, [], []);
  }
}

function valuesFor(seedText, index) {
  const seed = BigInt(seedText);
  const fraction = Number(2n * (seed % 8n) + 1n);
  const nested = {
    enabled: (seed & 2n) !== 0n,
    label: `nest-${String(seed % 9973n).padStart(4, '0')}-${String(index % 31).padStart(2, '0')}`,
    ratio: fraction / 64,
    values: [Number(seed % 997n), Number((seed / 7n) % 997n), Number((seed / 73n) % 997n)],
  };
  return {
    active: (seed & 1n) !== 0n,
    count: Number(seed % 2_000_001n) - 1_000_000,
    fraction32: fraction / 16,
    fraction64: fraction / 32,
    id: Number(seed % 9_000_000_000_000_000n),
    label: `rec-${String(index).padStart(5, '0')}-${String(seed % 97n).padStart(2, '0')}`,
    nested,
    nullable: seed % 4n === 0n ? null : Number(seed % 65_536n),
    samples: [Number(seed % 100_000n), Number((seed / 11n) % 100_000n), Number((seed / 113n) % 100_000n), Number((seed / 997n) % 100_000n)],
    tags: [`tag-${String(seed % 97n).padStart(2, '0')}`, `tag-${String(index % 31).padStart(2, '0')}`, `tag-${String((seed / 17n) % 89n).padStart(2, '0')}`],
  };
}

function toRecord(values) {
  const nested = new NestedRecord(values.nested.enabled, values.nested.label, values.nested.ratio, values.nested.values);
  return new RecordValue(values.active, values.count, values.fraction32, values.fraction64, values.id, values.label,
    nested, values.nullable, values.samples, values.tags);
}

function sameValues(left, right) {
  return left.active === right.active && left.count === right.count &&
    left.fraction32 === right.fraction32 && left.fraction64 === right.fraction64 &&
    left.id === right.id && left.label === right.label && left.nullable === right.nullable &&
    left.nested.enabled === right.nested.enabled && left.nested.label === right.nested.label &&
    left.nested.ratio === right.nested.ratio && left.nested.values.every((value, i) => value === right.nested.values[i]) &&
    left.samples.every((value, i) => value === right.samples[i]) && left.tags.every((value, i) => value === right.tags[i]);
}

const records = readFileSync(new URL('./data/records.tsv', import.meta.url), 'utf8').trimEnd().split(/\r?\n/).map((line, index) => {
  const tab = line.indexOf('\t');
  const seed = line.slice(0, tab);
  const values = valuesFor(seed, index);
  return { seed, expected: line.slice(tab + 1), values, record: toRecord(values) };
});
if (records.length !== recordCount) throw new Error(`expected ${recordCount} records, got ${records.length}`);

let serializedBytes = 0;
let verified = 0;
for (let round = 0; round < rounds; round += 1) {
  for (let index = 0; index < records.length; index += 1) {
    const item = records[index];
    const sourceValues = item.values;
    if (mode === 'map') {
      const source = sourceValues;
      let jsonText = '';
      jsonText = JSON.stringify(source);
      if (jsonText !== item.expected) throw new Error(`map serialization mismatch at row ${index}`);
      serializedBytes += Buffer.byteLength(jsonText);
      verified += 1;
      jsonText = '';
      const target = {};
      Object.assign(target, JSON.parse(item.expected));
      if (!sameValues(source, target)) throw new Error(`map deserialization mismatch at row ${index}`);
      verified += 1;
    } else {
      const source = item.record;
      let jsonText = '';
      jsonText = JSON.stringify(source);
      if (jsonText !== item.expected) throw new Error(`record serialization mismatch at row ${index}`);
      serializedBytes += Buffer.byteLength(jsonText);
      verified += 1;
      jsonText = '';
      const target = RecordValue.empty();
      Object.assign(target, JSON.parse(item.expected));
      target.nested = Object.assign(new NestedRecord(false, '', 0, []), target.nested);
      if (!sameValues(source, target)) throw new Error(`record deserialization mismatch at row ${index}`);
      verified += 1;
    }
  }
}

const operations = records.length * rounds;
if (operations !== recordCount * rounds || verified !== operations * 2) throw new Error('JSON benchmark verification count mismatch');
process.stdout.write(`kind=${mode} records=${recordCount} rounds=${rounds} operations=${operations} json_bytes=${serializedBytes} verified=${verified}\n`);
