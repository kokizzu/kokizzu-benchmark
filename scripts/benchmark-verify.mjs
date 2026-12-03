import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const workloads = [
  ['Associative map', 'assoc'],
  ['Associative map (small)', 'assoc-small'],
  ['Numeric comb sort', 'num-comb'],
  ['Prime generation', 'prime'],
  ['Integer and floating-point conversion', 'parse'],
  ['JSON serialization and deserialization', 'json'],
  ['Big integer arithmetic', 'bigint'],
  ['Sorting', 'sort'],
  ['String comb sort', 'str-comb'],
];
const readme = readFileSync('README.md', 'utf8');
const requestedWorkload = process.argv[2] ?? '';
function validateGooseJit(rows, section = '') {
  const aheadOfTime = rows.filter(row => row[0] === 'Goose' ||
    (row[0].startsWith('Goose · ') && row[0] !== 'Goose · JIT' && !row[0].startsWith('Goose · JIT · ')));
  const jit = rows.filter(row => row[0] === 'Goose · JIT' || row[0].startsWith('Goose · JIT · '));
  const jitLabelFor = label => label === 'Goose' ? 'Goose · JIT' : `Goose · JIT · ${label.slice('Goose · '.length)}`;
  const aheadLabels = new Set(aheadOfTime.map(row => row[0]));
  const jitLabels = new Set(jit.map(row => row[0]));
  const expectedJitLabels = new Set(aheadOfTime.map(row => jitLabelFor(row[0])));
  const skippedJitLabels = new Set([...section.matchAll(/^- (Goose · JIT(?: · .+)?): exceeded the 60-second sample limit(?:; not measured)?$/gm)]
    .map(match => match[1])
    .filter(label => expectedJitLabels.has(label)));
  const complete = aheadOfTime.every(row => {
    const jitLabel = jitLabelFor(row[0]);
    return jitLabels.has(jitLabel) || skippedJitLabels.has(jitLabel);
  }) &&
    jit.every(row => aheadLabels.has(row[0] === 'Goose · JIT' ? 'Goose' : `Goose · ${row[0].slice('Goose · JIT · '.length)}`) &&
      row[1].includes('--jit') && row[2] === '' && row[6] === '') &&
    [...skippedJitLabels].every(label => !jitLabels.has(label));
  return { aheadCount: aheadOfTime.length, jitCount: jit.length, skippedCount: skippedJitLabels.size, complete };
}
function zigChartBarsAreGreen(svg, rows) {
  const lines = svg.split('\n');
  return rows.filter(row => /^Zig(?: ·|$)/.test(row[0])).every(row =>
    lines.some(line => line.includes(`>${row[0]}</text><rect`) && line.includes('fill="#2e8b57"')));
}
function restoreReportLabel(workload, label, group) {
  const append = suffix => label.endsWith(suffix) ? label : `${label}${suffix}`;
  if (workload === 'assoc' || workload === 'assoc-small') {
    const small = workload === 'assoc-small' ? ' (small)' : '';
    if (label === 'Goose') return `Goose · Associative map${small}`;
    if (label === 'Goose · JIT') return `Goose · JIT · Associative map${small}`;
    return workload === 'assoc-small' && label.startsWith('Goose · ') ? append(' (small)') : label;
  }
  if (workload === 'sort') {
    const count = group.match(/^N=(.+)$/)?.[1];
    return count ? append(` (N=${count})`) : label;
  }
  if (workload === 'json') {
    const suffix = group === 'Dynamic map' ? ' · JSON dynamic map' : group === 'Typed record' ? ' · JSON typed record' : '';
    return suffix ? append(suffix) : label;
  }
  if (workload === 'prime') {
    const suffix = group.startsWith('Segmented sieve') ? ' · prime (segmented sieve)' : group.startsWith('Trial division') ? ' · prime' : '';
    return suffix ? append(suffix) : label;
  }
  const suffix = { parse: ' · convert', bigint: ' · bigint', 'num-comb': ' · comb sort', 'str-comb': ' · scomb' }[workload];
  return suffix ? append(suffix) : label;
}
function canonicalReportLabel(workload, label) {
  if (workload === 'prime') {
    if (label.endsWith(' · prime (trial division)')) return `${label.slice(0, -' (trial division)'.length)}`;
    if (label.endsWith(' · Prime generation (segmented sieve)')) {
      return `${label.slice(0, -'Prime generation (segmented sieve)'.length)}prime (segmented sieve)`;
    }
  }
  if (label.startsWith('Goose')) {
    const replacements = {
      parse: ['Integer and floating-point conversion', 'convert'],
      bigint: ['Big integer arithmetic', 'bigint'],
      'num-comb': ['Numeric comb sort', 'comb sort'],
      'str-comb': ['String comb sort', 'scomb'],
      prime: ['Prime generation (segmented sieve)', 'prime (segmented sieve)'],
    };
    const [source, replacement] = replacements[workload] ?? [];
    if (source && label.endsWith(` · ${source}`)) return `${label.slice(0, -source.length)}${replacement}`;
  }
  return label;
}
function reportMeasurementNoteOverlaps(readmeText) {
  const overlaps = [];
  let notesChecked = 0;
  for (const [heading, slug] of workloads) {
    const start = readmeText.indexOf(`### ${heading}`);
    if (start < 0) continue;
    const next = readmeText.indexOf('\n### ', start + heading.length + 4);
    const section = readmeText.slice(start, next < 0 ? undefined : next);
    const measured = new Set();
    let group = '';
    for (const line of section.split(/\r?\n/)) {
      if (line.startsWith('#### ')) {
        group = line.slice('#### '.length).trim();
        continue;
      }
      if (!line.startsWith('| ') || line.startsWith('| Implementation') || line.startsWith('| ---')) continue;
      const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
      const realTime = cells.length === 7 ? cells[3] : cells.length === 6 ? cells[2] : '';
      if (!/^\d+(?:\.\d+)? \(/.test(realTime)) continue;
      measured.add(canonicalReportLabel(slug, restoreReportLabel(slug, cells[0], group)));
    }
    for (const details of section.matchAll(/<details>([\s\S]*?)<\/details>/g)) {
      for (const line of details[1].split(/\r?\n/).filter(item => item.startsWith('- '))) {
        const separator = line.indexOf(': ');
        if (separator < 0) continue;
        notesChecked += 1;
        const implementation = canonicalReportLabel(slug, line.slice(2, separator));
        if (measured.has(implementation)) overlaps.push(`${heading}: ${implementation}`);
      }
    }
  }
  return { overlaps, notesChecked };
}
if (requestedWorkload && !workloads.some(([, slug]) => slug === requestedWorkload)) {
  throw new Error(`unknown workload: ${requestedWorkload}`);
}
let rowTotal = 0;
let ok = true;

for (const [heading, slug] of workloads.filter(([, itemSlug]) => !requestedWorkload || itemSlug === requestedWorkload)) {
  const marker = `### ${heading}`;
  const start = readme.indexOf(marker);
  if (start < 0) {
    console.error(`FAIL missing README section: ${heading}`);
    ok = false;
    continue;
  }
  const next = readme.indexOf('\n### ', start + marker.length);
  const section = readme.slice(start, next < 0 ? undefined : next);
  if (slug === 'sort') {
    let sortRows = 0;
    let sortOk = true;
    const groups = [
      { heading: '#### N=200,000', token: 'N=200,000', chart: 'sort-200k' },
      { heading: '#### N=10,000,000', token: 'N=10,000,000', chart: 'sort' },
    ];
    for (const group of groups) {
      const groupStart = section.indexOf(group.heading);
      const nextGroup = groupStart < 0 ? -1 : section.indexOf('\n#### ', groupStart + group.heading.length);
      const groupSection = groupStart < 0 ? '' : section.slice(groupStart, nextGroup < 0 ? undefined : nextGroup);
      const groupHeader = groupSection.match(/^\| Implementation \|.*$/m)?.[0];
      const rows = groupHeader
        ? groupSection.slice(groupSection.indexOf(groupHeader) + groupHeader.length).split('\n')
          .filter(line => line.startsWith('| '))
          .map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
          .filter(row => row.length === 7 && /^\d+(?:\.\d+)? \(/.test(row[3]))
        : [];
      const gooseJit = validateGooseJit(rows, section);
      const times = rows.map(row => Number(row[3].match(/^(\d+(?:\.\d+)?)/)?.[1]));
      const sorted = times.every((time, index) => Number.isFinite(time) && (index === 0 || times[index - 1] <= time));
      const columnsValid = rows.every(row => row[0].includes(group.token) &&
        (row[2] === '' || /^\d+\.\d{3}$/.test(row[2])) &&
        (row[6] === '' || /^\d+$/.test(row[6])) &&
        (row[6] !== '' || row[2] === ''));
      const labelsUnique = new Set(rows.map(row => row[0])).size === rows.length;
      const runtimePath = `benchmarks/charts/${group.chart}.svg`;
      const memoryPath = `benchmarks/charts/${group.chart}-memory.svg`;
      const runtimeChart = existsSync(runtimePath) ? readFileSync(runtimePath, 'utf8') : '';
      const memoryChart = existsSync(memoryPath) ? readFileSync(memoryPath, 'utf8') : '';
      const chartsValid = groupSection.includes(`](${runtimePath})`) && groupSection.includes(`](${memoryPath})`) &&
        runtimeChart.includes('<svg') && runtimeChart.includes('</svg>') &&
        memoryChart.includes('<svg') && memoryChart.includes('</svg>') && memoryChart.includes('median peak RAM');
      const zigColorValid = zigChartBarsAreGreen(runtimeChart, rows) && zigChartBarsAreGreen(memoryChart, rows);
      const groupOk = rows.length > 0 && sorted && columnsValid && labelsUnique && gooseJit.complete && chartsValid && zigColorValid;
      console.log(`${groupOk ? 'PASS' : 'FAIL'} Sorting algorithms ${group.token}: ${rows.length} unique rows, sorted within size; Goose JIT ${gooseJit.jitCount}/${gooseJit.aheadCount}; Zig bars ${zigColorValid ? 'green' : 'wrong color'}; charts ${chartsValid ? 'linked and separate' : 'missing or invalid'}`);
      sortRows += rows.length;
      sortOk &&= groupOk;
    }
    rowTotal += sortRows;
    ok &&= sortOk;
    continue;
  }
  if (slug === 'prime') {
    let primeRows = 0;
    let primeOk = true;
    const groups = [
      { heading: '#### Trial division (N=25,000,000)', segmented: false, chart: 'prime' },
      { heading: '#### Segmented sieve (N=200,000,000)', segmented: true, chart: 'prime-segmented' },
    ];
    const languageSets = [];
    const implementationSets = [];
    const failureLabelSets = [];
    for (const group of groups) {
      const groupStart = section.indexOf(group.heading);
      const nextGroup = groupStart < 0 ? -1 : section.indexOf('\n#### ', groupStart + group.heading.length);
      const groupSection = groupStart < 0 ? '' : section.slice(groupStart, nextGroup < 0 ? undefined : nextGroup);
      const groupHeader = groupSection.match(/^\| Implementation \|.*$/m)?.[0];
      const rows = groupHeader
        ? groupSection.slice(groupSection.indexOf(groupHeader) + groupHeader.length).split('\n')
          .filter(line => line.startsWith('| '))
          .map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
          .filter(row => row.length === 7 && /^\d+(?:\.\d+)? \(/.test(row[3]))
        : [];
      const gooseJit = validateGooseJit(rows, section);
      const times = rows.map(row => Number(row[3].match(/^(\d+(?:\.\d+)?)/)?.[1]));
      const sorted = times.every((time, index) => Number.isFinite(time) && (index === 0 || times[index - 1] <= time));
      const labelsUnique = new Set(rows.map(row => row[0])).size === rows.length;
      const algorithmsMatch = rows.every(row => !row[0].includes('(segmented sieve)') && !row[0].endsWith(' · prime'));
      const columnsValid = rows.every(row =>
        (row[2] === '' || /^\d+\.\d{3}$/.test(row[2])) &&
        (row[6] === '' || /^\d+$/.test(row[6])) &&
        (row[6] !== '' || row[2] === ''));
      const languages = rows.map(row => row[0].split(' · ')[0]).sort();
      languageSets.push(languages);
      implementationSets.push(rows.map(row => row[0]).sort());
      const failureLabels = [...groupSection.matchAll(/<details>([\s\S]*?)<\/details>/g)]
        .flatMap(match => match[1].split(/\r?\n/).filter(line => line.startsWith('- ')))
        .map(line => line.slice(2, line.indexOf(': ')));
      failureLabelSets.push(failureLabels);
      const failuresMatch = failureLabels.every(label => label.includes('(segmented sieve)') === group.segmented);
      const noFailureRowsInTable = !groupSection.split(/\r?\n/)
        .some(line => line.startsWith('| ') && /not measured|exceeded the \d+-(?:second|minute) limit|timeout/i.test(line));
      const runtimePath = `benchmarks/charts/${group.chart}.svg`;
      const memoryPath = `benchmarks/charts/${group.chart}-memory.svg`;
      const runtimeChart = existsSync(runtimePath) ? readFileSync(runtimePath, 'utf8') : '';
      const memoryChart = existsSync(memoryPath) ? readFileSync(memoryPath, 'utf8') : '';
      const chartsValid = groupSection.includes(`](${runtimePath})`) && groupSection.includes(`](${memoryPath})`) &&
        runtimeChart.includes('<svg') && runtimeChart.includes('</svg>') &&
        memoryChart.includes('<svg') && memoryChart.includes('</svg>') && memoryChart.includes('median peak RAM');
      const zigColorValid = zigChartBarsAreGreen(runtimeChart, rows) && zigChartBarsAreGreen(memoryChart, rows);
      const targetLabelValid = section.includes(groups[0].heading) && section.includes(groups[1].heading);
      const groupOk = rows.length > 0 && sorted && labelsUnique && algorithmsMatch && columnsValid && gooseJit.complete && chartsValid && zigColorValid && failuresMatch && noFailureRowsInTable && targetLabelValid;
      console.log(`${groupOk ? 'PASS' : 'FAIL'} Prime ${group.segmented ? 'segmented sieve' : 'trial division'}: ${rows.length} unique rows, sorted by median time; failures ${failuresMatch && noFailureRowsInTable ? 'grouped outside the table' : 'misplaced'}; Goose JIT ${gooseJit.jitCount}/${gooseJit.aheadCount}; Zig bars ${zigColorValid ? 'green' : 'wrong color'}; strategy labels ${algorithmsMatch ? 'consistent' : 'mixed'}; charts ${chartsValid ? 'linked and present' : 'missing or invalid'}; targets ${targetLabelValid ? 'documented' : 'missing'}`);
      primeRows += rows.length;
      primeOk &&= groupOk;
    }
    const gooseOnly = new Set(['Goose', 'Goose · JIT']);
    const divisionOnly = implementationSets[0]?.filter(label => !implementationSets[1]?.includes(label)) ?? [];
    const segmentedOnly = implementationSets[1]?.filter(label => !implementationSets[0]?.includes(label)) ?? [];
    const failureBase = label => label.replace(/ · prime(?: \(trial division\)| \(segmented sieve\))?$/, '');
    const trialFailures = new Set((failureLabelSets[0] ?? []).map(failureBase));
    const segmentedFailures = new Set((failureLabelSets[1] ?? []).map(failureBase));
    const unexplainedDivisionOnly = divisionOnly.filter(label => !gooseOnly.has(label) && !segmentedFailures.has(label));
    const unexplainedSegmentedOnly = segmentedOnly.filter(label => !trialFailures.has(label));
    const commonImplementations = implementationSets[0]?.filter(label => implementationSets[1]?.includes(label)) ?? [];
    const comparable = commonImplementations.length > 0 && unexplainedDivisionOnly.length === 0 && unexplainedSegmentedOnly.length === 0;
    if (!comparable) console.error(`FAIL Prime implementation differences are unexplained: division-only ${divisionOnly.join(', ') || 'none'}; segmented-only ${segmentedOnly.join(', ') || 'none'}`);
    const dotnetLanguagesPresent = ['C#', 'Visual Basic'].every((language) => languageSets[0]?.includes(language));
    if (!dotnetLanguagesPresent) console.error('FAIL C# and Visual Basic are not both present in the prime tables');
    const trialStart = section.indexOf(groups[0].heading);
    const segmentedStart = section.indexOf(groups[1].heading, trialStart + groups[0].heading.length);
    const trialSection = trialStart >= 0 ? section.slice(trialStart, segmentedStart < 0 ? undefined : segmentedStart) : '';
    const gooseDivision = trialSection.split(/\r?\n/).some(line => line.startsWith('| Goose |'));
    if (!gooseDivision) console.error('FAIL Goose trial-division implementation is missing from the prime report');
    primeOk &&= comparable && dotnetLanguagesPresent && gooseDivision;
    rowTotal += primeRows;
    ok &&= primeOk;
    continue;
  }
  if (slug === 'bigint') {
    const expectedGroups = [
      { bits: 128, pairs: 256 }, { bits: 256, pairs: 128 }, { bits: 512, pairs: 64 },
      { bits: 1024, pairs: 32 }, { bits: 2048, pairs: 16 },
    ];
    const repetitions = 1000;
    let fixtureOk = true;
    const fixturePath = 'parse/data/bigint.tsv';
    const fixtureBytes = readFileSync(fixturePath);
    const fixtureLines = fixtureBytes.toString('ascii').trimEnd().split(/\r?\n/);
    const manifest = readFileSync('parse/data/manifest.txt', 'utf8');
    const fixtureHash = createHash('sha256').update(fixtureBytes).digest('hex');
    fixtureOk &&= fixtureLines.length === 496 && /^bigint_pairs=496$/m.test(manifest) &&
      /^bigint_groups=128:256,256:128,512:64,1024:32,2048:16$/m.test(manifest) &&
      new RegExp(`^sha256_bigint=${fixtureHash}$`, 'm').test(manifest);
    let offset = 0;
    for (const group of expectedGroups) {
      for (let index = offset; index < offset + group.pairs; index += 1) {
        const fields = fixtureLines[index]?.split('\t') ?? [];
        if (fields.length !== 2 || !fields.every(value => /^\d+$/.test(value))) {
          fixtureOk = false;
          continue;
        }
        const left = BigInt(fields[0]);
        const right = BigInt(fields[1]);
        fixtureOk &&= left.toString(2).length === group.bits && right.toString(2).length === group.bits &&
          right > 0n && right % 2n === 1n;
      }
      offset += group.pairs;
    }
    const header = section.match(/^\| Implementation \|.*$/m)?.[0];
    const rows = header
      ? section.slice(section.indexOf(header) + header.length).split('\n')
        .filter(line => line.startsWith('| '))
        .map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
        .filter(row => row.length === 7 && /^\d+(?:\.\d+)? \(/.test(row[3]))
      : [];
    const times = rows.map(row => Number(row[3].match(/^(\d+(?:\.\d+)?)/)?.[1]));
    const sorted = times.every((time, index) => Number.isFinite(time) && (index === 0 || times[index - 1] <= time));
    const labelsUnique = new Set(rows.map(row => row[0])).size === rows.length;
    const columnsValid = rows.every(row =>
      (row[2] === '' || /^\d+\.\d{3}$/.test(row[2])) &&
      (row[6] === '' || /^\d+$/.test(row[6])) &&
      (row[6] !== '' || row[2] === ''));
    const gooseJit = validateGooseJit(rows, section);
    const runtimePath = 'benchmarks/charts/bigint.svg';
    const memoryPath = 'benchmarks/charts/bigint-memory.svg';
    const runtimeChart = existsSync(runtimePath) ? readFileSync(runtimePath, 'utf8') : '';
    const memoryChart = existsSync(memoryPath) ? readFileSync(memoryPath, 'utf8') : '';
    const chartsValid = section.includes(`](${runtimePath})`) && section.includes(`](${memoryPath})`) &&
      runtimeChart.includes('<svg') && runtimeChart.includes('</svg>') &&
      memoryChart.includes('<svg') && memoryChart.includes('</svg>') && memoryChart.includes('median peak RAM');
    const zigColorValid = zigChartBarsAreGreen(runtimeChart, rows) && zigChartBarsAreGreen(memoryChart, rows);
    const descriptionValid = section.includes(`496 deterministic operand pairs per pass, repeated for ${repetitions.toLocaleString('en-US')} passes (496,000 pair operations)`) &&
      expectedGroups.every(({ bits, pairs }) => section.includes(`${pairs} × ${bits.toLocaleString('en-US')}-bit`));
    const groupOk = fixtureOk && rows.length > 0 && sorted && labelsUnique && columnsValid && gooseJit.complete &&
      chartsValid && zigColorValid && descriptionValid;
    console.log(`${groupOk ? 'PASS' : 'FAIL'} Big integer arithmetic: ${fixtureLines.length} exact-width pairs × ${repetitions} passes, SHA-256 manifest ${fixtureOk ? 'valid' : 'invalid'}, ${rows.length} unique result rows, checksummed workload description and charts ${chartsValid ? 'valid' : 'missing or invalid'}`);
    rowTotal += rows.length;
    ok &&= groupOk;
    continue;
  }
  if (slug === 'json') {
    let jsonRows = 0;
    let jsonOk = true;
    const languageSets = [];
    for (const group of [
      { heading: '#### Dynamic map', kind: 'map', chart: 'json-map' },
      { heading: '#### Typed record', kind: 'record', chart: 'json-record' },
    ]) {
      const groupStart = section.indexOf(group.heading);
      const nextGroup = groupStart < 0 ? -1 : section.indexOf('\n#### ', groupStart + group.heading.length);
      const groupSection = groupStart < 0 ? '' : section.slice(groupStart, nextGroup < 0 ? undefined : nextGroup);
      const groupHeader = groupSection.match(/^\| Implementation \|.*$/m)?.[0];
      const rows = groupHeader
        ? groupSection.slice(groupSection.indexOf(groupHeader) + groupHeader.length).split('\n')
          .filter(line => line.startsWith('| '))
          .map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
          .filter(row => row.length === 7 && /^\d+(?:\.\d+)? \(/.test(row[3]))
        : [];
      const gooseJit = validateGooseJit(rows, section);
      const times = rows.map(row => Number(row[3].match(/^(\d+(?:\.\d+)?)/)?.[1]));
      const sorted = times.every((time, index) => Number.isFinite(time) && (index === 0 || times[index - 1] <= time));
      const labelsUnique = new Set(rows.map(row => row[0])).size === rows.length;
      const kindMatches = rows.every(row => row[0].endsWith(`JSON ${group.kind === 'map' ? 'dynamic map' : 'typed record'}`));
      const columnsValid = rows.every(row =>
        (row[2] === '' || /^\d+\.\d{3}$/.test(row[2])) &&
        (row[6] === '' || /^\d+$/.test(row[6])) &&
        (row[6] !== '' || row[2] === ''));
      const runtimePath = `benchmarks/charts/${group.chart}.svg`;
      const memoryPath = `benchmarks/charts/${group.chart}-memory.svg`;
      const runtimeChart = existsSync(runtimePath) ? readFileSync(runtimePath, 'utf8') : '';
      const memoryChart = existsSync(memoryPath) ? readFileSync(memoryPath, 'utf8') : '';
      const chartsValid = groupSection.includes(`](${runtimePath})`) && groupSection.includes(`](${memoryPath})`) &&
        runtimeChart.includes('<svg') && runtimeChart.includes('</svg>') &&
        memoryChart.includes('<svg') && memoryChart.includes('</svg>') && memoryChart.includes('median peak RAM');
      const zigColorValid = zigChartBarsAreGreen(runtimeChart, rows) && zigChartBarsAreGreen(memoryChart, rows);
      const jsRow = rows.find(row => row[0].startsWith('JavaScript / Bun ·'));
      const jsDurationValid = !jsRow || Number(jsRow[3].match(/^(\d+(?:\.\d+)?)/)?.[1]) >= 1;
      const groupOk = rows.length > 0 && sorted && labelsUnique && kindMatches && columnsValid && gooseJit.complete && chartsValid && zigColorValid && jsDurationValid;
      console.log(`${groupOk ? 'PASS' : 'FAIL'} JSON ${group.kind}: ${rows.length} unique rows, sorted by median time; Goose JIT ${gooseJit.jitCount}/${gooseJit.aheadCount}; JavaScript ${jsDurationValid ? 'at least 1s' : 'under 1s'}; charts ${chartsValid ? 'linked and present' : 'missing or invalid'}`);
      languageSets.push(rows.map(row => row[0].split(' · ')[0]).filter(language => !language.startsWith('C /')).sort());
      jsonRows += rows.length;
      jsonOk &&= groupOk;
    }
    const comparable = languageSets[0]?.length === languageSets[1]?.length &&
      languageSets[0]?.every((language, index) => language === languageSets[1][index]);
    if (!comparable) console.error('FAIL JSON dynamic-map and typed-record tables do not contain the same applicable languages');
    jsonOk &&= comparable;
    rowTotal += jsonRows;
    ok &&= jsonOk;
    continue;
  }
  const header = section.match(/^\| Implementation \|.*$/m)?.[0];
  const chartPath = `benchmarks/charts/${slug}.svg`;
  if (!header || /\bWorkload\b/i.test(header)) {
    console.error(`FAIL ${heading}: expected a per-workload table without a Workload column`);
    ok = false;
    continue;
  }
  if (!header.includes('| Compile time (s) |') || !header.includes('| Binary size (KiB) |')) {
    console.error(`FAIL ${heading}: compile time and binary size columns are required`);
    ok = false;
    continue;
  }
  const table = section.slice(section.indexOf(header) + header.length).split('\n');
  const cells = table.filter(line => line.startsWith('| ')).map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
    .filter(row => row.length === 7 && /^\d+(?:\.\d+)? \(/.test(row[3]));
  const rows = cells;
  const times = rows.map(row => Number(row[3].match(/^(\d+(?:\.\d+)?)/)?.[1]));
  const sorted = times.every((time, index) => Number.isFinite(time) && (index === 0 || times[index - 1] <= time));
  const labelsUnique = new Set(rows.map(row => row[0])).size === rows.length;
   const gooseJit = validateGooseJit(rows, section);
  const columnsValid = rows.every(row =>
    (row[2] === '' || /^\d+\.\d{3}$/.test(row[2])) &&
    (row[6] === '' || /^\d+$/.test(row[6])) &&
    (row[6] !== '' || row[2] === ''));
  const chartLinked = section.includes(`](${chartPath})`);
  const chartExists = existsSync(chartPath);
  const chart = chartExists ? readFileSync(chartPath, 'utf8') : '';
  const chartValid = chart.includes('<svg') && chart.includes('</svg>');
  const memoryChartPath = `benchmarks/charts/${slug}-memory.svg`;
  const memoryChartLinked = section.includes(`](${memoryChartPath})`);
  const memoryChartExists = existsSync(memoryChartPath);
  const memoryChart = memoryChartExists ? readFileSync(memoryChartPath, 'utf8') : '';
  const memoryChartValid = memoryChart.includes('<svg') && memoryChart.includes('</svg>') && memoryChart.includes('median peak RAM');
  const zigColorValid = zigChartBarsAreGreen(chart, rows) && zigChartBarsAreGreen(memoryChart, rows);
  const hatLabel = slug === 'assoc' ? 'Goose · HAT-trie' : slug === 'assoc-small' ? 'Goose · HAT-trie (small)' : null;
  const hatRowCount = hatLabel ? rows.filter(row => row[0] === hatLabel).length : 1;
  const hatChartsUnique = !hatLabel || [chart, memoryChart].every(svg => svg.split(`>${hatLabel}</text>`).length - 1 === 1);
  const cedarLabel = slug === 'assoc' ? 'Goose · Cedar trie' : slug === 'assoc-small' ? 'Goose · Cedar trie (small)' : null;
  const cedarRowCount = cedarLabel ? rows.filter(row => row[0] === cedarLabel).length : 1;
  const cedarChartsUnique = !cedarLabel || [chart, memoryChart].every(svg => svg.split(`>${cedarLabel}</text>`).length - 1 === 1);
  const swissLabel = slug === 'assoc' ? 'Goose · Swiss table' : slug === 'assoc-small' ? 'Goose · Swiss table (small)' : null;
  const swissRowCount = swissLabel ? rows.filter(row => row[0] === swissLabel).length : 1;
  const swissChartsUnique = !swissLabel || [chart, memoryChart].every(svg => svg.split(`>${swissLabel}</text>`).length - 1 === 1);
  const haxmapLabel = slug === 'assoc' ? 'Goose · haxmap' : slug === 'assoc-small' ? 'Goose · haxmap (small)' : null;
  const haxmapRowCount = haxmapLabel ? rows.filter(row => row[0] === haxmapLabel).length : 1;
  const haxmapChartsUnique = !haxmapLabel || [chart, memoryChart].every(svg => svg.split(`>${haxmapLabel}</text>`).length - 1 === 1);
  const judyLabel = slug === 'assoc' ? 'Goose · Judy array' : slug === 'assoc-small' ? 'Goose · Judy array (small)' : null;
  const judyRowCount = judyLabel ? rows.filter(row => row[0] === judyLabel).length : 1;
  const judyChartsUnique = !judyLabel || [chart, memoryChart].every(svg => svg.split(`>${judyLabel}</text>`).length - 1 === 1);
  rowTotal += rows.length;
  const sectionOk = rows.length > 0 && sorted && columnsValid && labelsUnique && gooseJit.complete && zigColorValid && hatRowCount === 1 && hatChartsUnique && cedarRowCount === 1 && cedarChartsUnique && swissRowCount === 1 && swissChartsUnique && haxmapRowCount === 1 && haxmapChartsUnique && judyRowCount === 1 && judyChartsUnique && chartLinked && chartValid && memoryChartLinked && memoryChartValid;
  console.log(`${sectionOk ? 'PASS' : 'FAIL'} ${heading}: ${rows.length} unique rows, sorted by median time; Goose JIT ${gooseJit.jitCount}/${gooseJit.aheadCount}, labels/columns ${gooseJit.complete ? 'valid' : 'incomplete'}; Zig bars ${zigColorValid ? 'green' : 'wrong color'}; HAT-trie row/chart count ${hatLabel ? `${hatRowCount}/${hatChartsUnique ? 1 : 0}` : 'n/a'}; Cedar-trie row/chart count ${cedarLabel ? `${cedarRowCount}/${cedarChartsUnique ? 1 : 0}` : 'n/a'}; Swiss-table row/chart count ${swissLabel ? `${swissRowCount}/${swissChartsUnique ? 1 : 0}` : 'n/a'}; haxmap row/chart count ${haxmapLabel ? `${haxmapRowCount}/${haxmapChartsUnique ? 1 : 0}` : 'n/a'}; Judy-array row/chart count ${judyLabel ? `${judyRowCount}/${judyChartsUnique ? 1 : 0}` : 'n/a'}; charts ${chartLinked && chartValid && memoryChartLinked && memoryChartValid ? 'linked and present' : 'missing or invalid'}`);
  ok &&= sectionOk;
}

if (!readme.includes('JavaScript / Bun') || !readme.includes('JavaScript / Node.js') || !readme.includes('JavaScript / Deno')) {
  console.error('FAIL README must identify Bun, Node.js, and Deno JavaScript benchmarks');
  ok = false;
}
const noteOverlapAudit = reportMeasurementNoteOverlaps(readme);
if (noteOverlapAudit.overlaps.length) {
  console.error(`FAIL measured rows also listed under Failures: ${noteOverlapAudit.overlaps.join('; ')}`);
  ok = false;
} else {
  console.log(`PASS Failure note audit: ${noteOverlapAudit.notesChecked} notes checked across all workloads; no implementation appears in both a timed table and the notes`);
}
const overlapRegression = reportMeasurementNoteOverlaps([
  '### Prime generation',
  '#### Trial division',
  '| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |',
  '| --- | --- | ---: | ---: | ---: | ---: | ---: |',
  '| Python / CPython | Python 3.12.3 |  | 3.290 (3.100–3.980) | 3.250 (3.070–3.770) | 9.94 (9.01–9.96) |  |',
  '<details>',
  '<summary>Failures (1)</summary>',
  '- Python / CPython · prime: exceeded the 60-second sample limit; not measured',
  '</details>',
].join('\n'));
if (overlapRegression.overlaps.length !== 1 || !overlapRegression.overlaps[0].includes('Python / CPython · prime')) {
  console.error('FAIL Failure note audit does not catch a timed Python row duplicated in the not-measured notes');
  ok = false;
} else {
  console.log('PASS Failure note regression: timed Python / CPython rows are detected when also listed as not measured');
}
if (!readme.includes('32 GiB')) {
  console.error('FAIL README does not document the 32 GiB process limit');
  ok = false;
}
const reportFooter = 'These are local reference measurements of the checked-in implementations';
const reportFooterIndex = readme.indexOf(reportFooter);
if (reportFooterIndex >= 0 && !readme.slice(0, reportFooterIndex).endsWith('\n\n')) {
  console.error('FAIL README closing prose is not separated from the final benchmark table');
  ok = false;
}
if (/N\/A \(interpreted\)|\(native binary\)|\(Java class files\)/.test(readme)) {
  console.error('FAIL README still annotates binary size with interpreted/native labels');
  ok = false;
}

console.log(`README benchmark rows: ${rowTotal}`);
if (!ok) process.exitCode = 1;
