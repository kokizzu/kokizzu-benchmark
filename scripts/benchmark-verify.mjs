import { existsSync, readFileSync } from 'node:fs';

const workloads = [
  ['Associative map', 'assoc'],
  ['Associative map (small)', 'assoc-small'],
  ['Numeric comb sort', 'num-comb'],
  ['Prime generation', 'prime'],
  ['Sorting', 'sort'],
  ['String comb sort', 'str-comb'],
];
const readme = readFileSync('README.md', 'utf8');
let rowTotal = 0;
let ok = true;

for (const [heading, slug] of workloads) {
  const marker = `### ${heading}`;
  const start = readme.indexOf(marker);
  if (start < 0) {
    console.error(`FAIL missing README section: ${heading}`);
    ok = false;
    continue;
  }
  const next = readme.indexOf('\n### ', start + marker.length);
  const section = readme.slice(start, next < 0 ? undefined : next);
  const header = section.match(/^\| Implementation \|.*$/m)?.[0];
  const chartPath = `benchmarks/charts/${slug}.svg`;
  if (!header || /\bWorkload\b/i.test(header)) {
    console.error(`FAIL ${heading}: expected a per-workload table without a Workload column`);
    ok = false;
    continue;
  }
  const table = section.slice(section.indexOf(header) + header.length).split('\n');
  const rows = table.filter(line => /^\|\s*[^|]+\|\s*[^|]+\|\s*\d+(?:\.\d+)?/.test(line));
  const times = rows.map(line => Number(line.split('|')[3]?.trim().match(/^(\d+(?:\.\d+)?)/)?.[1]));
  const sorted = times.every((time, index) => Number.isFinite(time) && (index === 0 || times[index - 1] <= time));
  const chartLinked = section.includes(`](${chartPath})`);
  const chartExists = existsSync(chartPath);
  const chart = chartExists ? readFileSync(chartPath, 'utf8') : '';
  const chartValid = chart.includes('<svg') && chart.includes('</svg>');
  const memoryChartPath = `benchmarks/charts/${slug}-memory.svg`;
  const memoryChartLinked = section.includes(`](${memoryChartPath})`);
  const memoryChartExists = existsSync(memoryChartPath);
  const memoryChart = memoryChartExists ? readFileSync(memoryChartPath, 'utf8') : '';
  const memoryChartValid = memoryChart.includes('<svg') && memoryChart.includes('</svg>') && memoryChart.includes('median peak RAM');
  rowTotal += rows.length;
  const sectionOk = rows.length > 0 && sorted && chartLinked && chartValid && memoryChartLinked && memoryChartValid;
  console.log(`${sectionOk ? 'PASS' : 'FAIL'} ${heading}: ${rows.length} rows, sorted by median time; runtime and memory charts ${chartLinked && chartValid && memoryChartLinked && memoryChartValid ? 'linked and present' : 'missing or invalid'}`);
  ok &&= sectionOk;
}

if (!readme.includes('Bun') || /JavaScript \/ Node\b/.test(readme)) {
  console.error('FAIL README does not consistently identify Bun for JavaScript benchmarks');
  ok = false;
}
if (!readme.includes('32 GiB')) {
  console.error('FAIL README does not document the 32 GiB process limit');
  ok = false;
}

console.log(`README benchmark rows: ${rowTotal}`);
if (!ok) process.exitCode = 1;
