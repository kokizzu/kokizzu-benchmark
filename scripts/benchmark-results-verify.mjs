import { existsSync, readFileSync } from 'node:fs';
import { toolchainVersionMatches } from './benchmark-results-utils.mjs';

const columns = [
  'workload', 'group', 'status', 'implementation', 'source', 'reason', 'toolchain_id', 'toolchain', 'version',
  'compile_seconds', 'real_median_seconds', 'real_min_seconds', 'real_max_seconds',
  'cpu_median_seconds', 'cpu_min_seconds', 'cpu_max_seconds',
  'peak_ram_median_mib', 'peak_ram_min_mib', 'peak_ram_max_mib', 'binary_kib',
  'measured_on', 'host_cpu',
];
const workloads = [
  ['Associative map', 'assoc'],
  ['Associative map (small)', 'assoc-small'],
  ['Integer and floating-point conversion', 'parse'],
  ['JSON serialization and deserialization', 'json'],
  ['Big integer arithmetic', 'bigint'],
  ['Numeric comb sort', 'num-comb'],
  ['Prime generation', 'prime'],
  ['Sorting algorithms', 'sort'],
  ['String comb sort', 'str-comb'],
];
const workloadTitles = Object.fromEntries(workloads.map(([title, slug]) => [slug, title]));
const sampleLimitSeconds = 60;
const failures = [];
const check = (ok, message) => { if (!ok) failures.push(message); };
const tsvPath = 'benchmarks/results.tsv';
const readmePath = 'README.md';
const tsv = existsSync(tsvPath) ? readFileSync(tsvPath, 'utf8') : '';
const readme = existsSync(readmePath) ? readFileSync(readmePath, 'utf8') : '';
const lines = tsv.replace(/\r?\n$/, '').split(/\r?\n/);
const header = (lines.shift() ?? '').split('\t');
check(header.join('\t') === columns.join('\t'), `${tsvPath} has an unexpected header`);

const records = [];
const seen = new Set();
for (const [offset, line] of lines.entries()) {
  if (!line) continue;
  const cells = line.split('\t');
  if (cells.length !== columns.length) {
    failures.push(`${tsvPath} row ${offset + 2} has ${cells.length} cells; expected ${columns.length}`);
    continue;
  }
  const row = Object.fromEntries(columns.map((column, index) => [column, cells[index]]));
  const key = `${row.workload}\u0000${row.implementation}`;
  if (seen.has(key)) failures.push(`duplicate TSV record: ${row.workload} / ${row.implementation}`);
  seen.add(key);
  records.push(row);
}
const measured = records.filter((row) => row.status === 'measured');
const notMeasured = records.filter((row) => row.status === 'failed' || row.status === 'skipped');
check(records.length > 0, 'TSV has no source records');
check(records.every((row) => Object.hasOwn(workloadTitles, row.workload)), 'TSV contains an unknown workload');
check(records.every((row) => ['measured', 'failed', 'skipped'].includes(row.status)), 'TSV contains an unknown status');
for (const row of measured) {
  const numeric = [
    'compile_seconds', 'real_median_seconds', 'real_min_seconds', 'real_max_seconds',
    'cpu_median_seconds', 'cpu_min_seconds', 'cpu_max_seconds',
    'peak_ram_median_mib', 'peak_ram_min_mib', 'peak_ram_max_mib', 'binary_kib',
  ];
  for (const column of numeric) {
    if (row[column] !== '' && !Number.isFinite(Number(row[column]))) failures.push(`non-numeric ${column}: ${row.implementation}`);
  }
  for (const column of ['real_median_seconds', 'real_min_seconds', 'real_max_seconds', 'cpu_median_seconds', 'cpu_min_seconds', 'cpu_max_seconds', 'peak_ram_median_mib', 'peak_ram_min_mib', 'peak_ram_max_mib']) {
    if (row[column] === '') failures.push(`missing ${column}: ${row.implementation}`);
  }
  for (const metric of [
    ['real_min_seconds', 'real_median_seconds', 'real_max_seconds'],
    ['cpu_min_seconds', 'cpu_median_seconds', 'cpu_max_seconds'],
    ['peak_ram_min_mib', 'peak_ram_median_mib', 'peak_ram_max_mib'],
  ]) {
    if (!(Number(row[metric[0]]) <= Number(row[metric[1]]) && Number(row[metric[1]]) <= Number(row[metric[2]]))) {
      failures.push(`invalid ${metric[1]} range: ${row.implementation}`);
    }
  }
  if (Number(row.real_max_seconds) > sampleLimitSeconds) failures.push(`measured row exceeds the ${sampleLimitSeconds}-second sample cap: ${row.workload} / ${row.implementation}`);
  if (!row.version || !row.toolchain || !row.toolchain_id || !row.measured_on || !row.host_cpu) failures.push(`missing result metadata: ${row.implementation}`);
}
for (const row of notMeasured) {
  if (!row.reason || !row.implementation || !['failed', 'skipped'].includes(row.status)) failures.push(`incomplete failure note: ${row.implementation}`);
  if (['compile_seconds', 'real_median_seconds', 'real_min_seconds', 'real_max_seconds', 'cpu_median_seconds', 'cpu_min_seconds', 'cpu_max_seconds', 'peak_ram_median_mib', 'peak_ram_min_mib', 'peak_ram_max_mib', 'binary_kib'].some((column) => row[column] !== '')) {
    failures.push(`not-measured row contains metrics: ${row.implementation}`);
  }
}

for (const row of records.filter((item) => ['prime', 'sort'].includes(item.workload))) {
  const expectedGroup = row.workload === 'prime'
    ? row.implementation.includes('(segmented sieve)') ? 'Segmented sieve (N=200,000,000)' : 'Trial division (N=25,000,000)'
    : `N=${row.implementation.match(/\(N=([^)]+)\)$/)?.[1] ?? ''}`;
  if (row.group !== expectedGroup) failures.push(`failure/result group does not match implementation target: ${row.workload} / ${row.implementation} is grouped under ${row.group}`);
}

function chartLabel(row) {
  let label = row.implementation;
  if (row.workload === 'sort') return label.replace(/\s*\(N=[^)]+\)$/, '');
  if (row.workload === 'assoc-small') label = label.replaceAll(' (small)', '');
  if (row.workload === 'assoc' || row.workload === 'assoc-small') return label.replace(/ · Associative map$/, '');
  const suffixes = {
    parse: [' · convert'],
    bigint: [' · bigint'],
    'num-comb': [' · comb sort'],
    'str-comb': [' · scomb'],
    prime: [' · Prime generation (segmented sieve)', ' · prime (segmented sieve)', ' · prime (trial division)', ' · prime'],
    json: [' · JSON dynamic map', ' · JSON typed record'],
  }[row.workload] ?? [];
  for (const suffix of suffixes) if (label.endsWith(suffix)) return label.slice(0, -suffix.length);
  return label;
}

function formatRange(median, min, max, digits) {
  return `${Number(median).toFixed(digits)} (${Number(min).toFixed(digits)}–${Number(max).toFixed(digits)})`;
}

function tableCells(row) {
  return [
    chartLabel(row),
    row.compile_seconds === '' ? '' : Number(row.compile_seconds).toFixed(3),
    formatRange(row.real_median_seconds, row.real_min_seconds, row.real_max_seconds, 3),
    formatRange(row.cpu_median_seconds, row.cpu_min_seconds, row.cpu_max_seconds, 3),
    formatRange(row.peak_ram_median_mib, row.peak_ram_min_mib, row.peak_ram_max_mib, 2),
    row.binary_kib === '' ? '' : String(Math.ceil(Number(row.binary_kib))),
  ];
}

function splitMarkdownRow(line) {
  const body = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = [];
  let current = '';
  let escaped = false;
  for (const character of body) {
    if (escaped) { current += character; escaped = false; }
    else if (character === '\\') escaped = true;
    else if (character === '|') { cells.push(current.trim()); current = ''; }
    else current += character;
  }
  if (escaped) current += '\\';
  cells.push(current.trim());
  return cells;
}

function groupForChart(row) {
  if (row.workload === 'json') return row.group === 'Typed record' ? 'json-record' : 'json-map';
  if (row.workload === 'prime') return row.group.startsWith('Segmented sieve') ? 'prime-segmented' : 'prime';
  if (row.workload === 'sort') return row.group === 'N=200,000' ? 'sort-200k' : 'sort';
  return row.workload;
}

const measuredVariantKeys = new Set(measured.map((row) => `${row.workload}\u0000${row.group}\u0000${chartLabel(row)}`));
for (const row of notMeasured) {
  const key = `${row.workload}\u0000${row.group}\u0000${chartLabel(row)}`;
  if (measuredVariantKeys.has(key)) failures.push(`implementation is both measured and failed in the same group: ${row.workload} / ${row.group} / ${row.implementation}`);
}

const comparativeStart = readme.indexOf('## Comparative language benchmarks');
check(comparativeStart >= 0, 'README is missing the comparative benchmark report');
const report = comparativeStart >= 0 ? readme.slice(comparativeStart) : '';
check(!report.includes('| Interpreter / compiler |'), 'benchmark tables repeat the interpreter/compiler column');
const latestDate = measured.map((row) => row.measured_on).sort().at(-1) ?? '';
if (latestDate) check(report.includes(`Measurements were last refreshed ${latestDate}`), 'README report date does not match TSV');

const actualTables = new Map();
const actualFailures = new Map();
const reportSections = new Map();
for (const [title, slug] of workloads) {
  const start = report.indexOf(`### ${title}`);
  if (start < 0) { failures.push(`README is missing workload section: ${title}`); continue; }
  const nextHeading = report.indexOf('\n### ', start + title.length + 4);
  const section = report.slice(start, nextHeading < 0 ? undefined : nextHeading);
  reportSections.set(slug, section);
  let group = '';
  let inDetails = false;
  for (const line of section.split(/\r?\n/)) {
    if (line.startsWith('#### ')) { group = line.slice('#### '.length).trim(); continue; }
    if (line === '<details>') { inDetails = true; continue; }
    if (line === '</details>') { inDetails = false; continue; }
    if (line.startsWith('| Implementation |')) {
      const expectedHeader = '| Implementation | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |';
      check(line === expectedHeader, `${title} uses an unexpected table header`);
      continue;
    }
    if (line.startsWith('| --- |')) continue;
    if (line.startsWith('| ') && line.endsWith(' |')) {
      const cells = splitMarkdownRow(line);
      if (cells.length !== 6) { failures.push(`${title} row has ${cells.length} columns`); continue; }
      const key = `${slug}\u0000${group}`;
      const rows = actualTables.get(key) ?? [];
      rows.push(cells);
      actualTables.set(key, rows);
      continue;
    }
    if (inDetails && line.startsWith('- ')) {
      const splitAt = line.indexOf(': ');
      if (splitAt < 0) { failures.push(`${title} has a malformed failure note`); continue; }
      const key = `${slug}\u0000${group}`;
      const notes = actualFailures.get(key) ?? [];
      notes.push([line.slice(2, splitAt), line.slice(splitAt + 2)]);
      actualFailures.set(key, notes);
    }
  }
}

const groupedMeasured = new Map();
for (const row of measured) {
  const key = `${row.workload}\u0000${row.group}`;
  const list = groupedMeasured.get(key) ?? [];
  list.push(row);
  groupedMeasured.set(key, list);
}
for (const [key, rows] of groupedMeasured) {
  const [slug, group] = key.split('\u0000');
  rows.sort((left, right) => Number(left.real_median_seconds) - Number(right.real_median_seconds));
  const expected = rows.map(tableCells);
  const actual = actualTables.get(key) ?? [];
  check(JSON.stringify(actual) === JSON.stringify(expected), `${slug}${group ? ` / ${group}` : ''} README table differs from TSV (${actual.length}/${expected.length} rows or cell values)`);
}
for (const [key, rows] of actualTables) {
  if (!groupedMeasured.has(key)) failures.push(`README has a result table absent from TSV: ${key.replace('\u0000', ' / ')}`);
}

const expectedFailures = new Map();
for (const row of notMeasured) {
  const key = `${row.workload}\u0000${row.group}`;
  const list = expectedFailures.get(key) ?? [];
  const reason = row.reason.replace(/;\s*not measured$/i, '').trimEnd();
  list.push([row.implementation, reason]);
  expectedFailures.set(key, list);
}
const failureKeys = new Set([...expectedFailures.keys(), ...actualFailures.keys()]);
for (const key of failureKeys) {
  const expected = expectedFailures.get(key) ?? [];
  const actual = actualFailures.get(key) ?? [];
  const sortPairs = (items) => items.map((pair) => pair.join('\u0000')).sort();
  check(JSON.stringify(sortPairs(actual)) === JSON.stringify(sortPairs(expected)), `README failure notes differ from TSV for ${key.replace('\u0000', ' / ')}`);
}

const toolchains = new Map();
for (const row of records) {
  if (!row.version) continue;
  const key = `${row.toolchain_id}\u0000${row.version}`;
  const item = toolchains.get(key) ?? { toolchain: row.toolchain, version: row.version, workloads: new Set() };
  item.workloads.add(workloadTitles[row.workload] ?? row.workload);
  toolchains.set(key, item);
}
const versionHeading = report.indexOf('### Toolchain versions');
const firstWorkloadHeading = report.indexOf('\n### Associative map', versionHeading);
const versionSection = versionHeading < 0 ? '' : report.slice(versionHeading, firstWorkloadHeading < 0 ? undefined : firstWorkloadHeading);
check(versionHeading >= 0, 'README is missing the consolidated toolchain version table');
const actualVersions = versionSection.split(/\r?\n/).filter((line) => line.startsWith('| ') && !line.startsWith('| Toolchain') && !line.startsWith('| ---'))
  .map(splitMarkdownRow);
const expectedVersions = [...toolchains.values()]
  .sort((left, right) => left.toolchain.localeCompare(right.toolchain) || left.version.localeCompare(right.version))
  .map((item) => [item.toolchain, item.version, [...item.workloads].sort().join(', ')]);
check(JSON.stringify(actualVersions) === JSON.stringify(expectedVersions), 'README toolchain version table differs from TSV');

const charts = new Map();
for (const row of measured) {
  const name = groupForChart(row);
  const list = charts.get(name) ?? [];
  list.push(row);
  charts.set(name, list);
}
function svgEntries(svg) {
  const entries = [];
  const pattern = /<text x="[^\"]+" y="[^\"]+" text-anchor="end" fill="[^\"]+" font-size="[^\"]+">([^<]*)<\/text><rect[^>]*><text x="[^\"]+" y="[^\"]+" fill="[^\"]+" font-size="[^\"]+">([^<]*)<\/text>/g;
  for (const match of svg.matchAll(pattern)) entries.push([match[1], match[2]]);
  return entries;
}
const escapeXml = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
for (const [name, rows] of charts) {
  const section = reportSections.get(rows[0].workload) ?? '';
  const runtimePath = `benchmarks/charts/${name}.svg`;
  const memoryPath = `benchmarks/charts/${name}-memory.svg`;
  check(section.includes(`](${runtimePath})`) && section.includes(`](${memoryPath})`), `README does not link both ${name} charts`);
  for (const [file, metric, unit, digits] of [[runtimePath, 'real_median_seconds', 's', 3], [memoryPath, 'peak_ram_median_mib', 'MiB', 2]]) {
    if (!existsSync(file)) { failures.push(`missing chart: ${file}`); continue; }
    const svg = readFileSync(file, 'utf8');
    const entries = svgEntries(svg);
    const expectedRows = [...rows].sort((left, right) => Number(left[metric]) - Number(right[metric]));
    const expectedEntries = expectedRows.map((row) => [escapeXml(chartLabel(row)), `${Number(row[metric]).toFixed(digits)} ${unit}`]);
    check(svg.includes('<svg') && svg.includes('</svg>') && JSON.stringify(entries) === JSON.stringify(expectedEntries), `${file} bars/values differ from TSV (${entries.length}/${expectedEntries.length})`);
    if (latestDate) check(svg.includes(`Measured ${latestDate}.`), `${file} date does not match the latest TSV measurement`);
  }
}

const matchingVersion = toolchainVersionMatches({ toolchainId: 'bun', version: 'bun 1.0.6' }, 'bun', 'bun 1.0.6');
const updatedVersionMatches = toolchainVersionMatches({ toolchainId: 'bun', version: 'bun 1.0.6' }, 'bun', 'bun 1.0.7');
const changedToolchainMatches = toolchainVersionMatches({ toolchainId: 'bun', version: 'bun 1.0.6' }, 'node', 'bun 1.0.6');
check(matchingVersion && !updatedVersionMatches && !changedToolchainMatches, 'toolchain-version freshness check does not invalidate changed runtimes/compilers');

if (failures.length) {
  for (const failure of failures) console.error(`FAIL ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`PASS TSV source of truth: ${records.length} rows (${measured.length} measured, ${notMeasured.length} failures), README tables/notes/toolchain versions match, ${charts.size * 2} charts match every plotted row, version refresh rule verified`);
}
