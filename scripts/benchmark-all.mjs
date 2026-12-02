import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const repetitions = 3;
const sampleTimeoutMs = 10 * 60 * 1000;
const addressSpaceLimitBytes = 32 * 1024 ** 3;
const limitCommand = '/usr/bin/prlimit';
const sourceExtensions = new Set(['.c', '.cc', '.cpp', '.cr', '.dart', '.go', '.java', '.jl', '.js', '.lua', '.nim', '.php', '.py', '.rb', '.rs', '.v']);
const versionCommands = {
  gcc: ['--version'], 'g++': ['--version'], go: ['version'], javac: ['-version'], java: ['--version'],
  bun: ['--version'], node: ['--version'], pypy: ['--version'], python3: ['--version'], luajit: ['-v'], ruby: ['--version'],
  php: ['--version'], julia: ['--version'], v: ['-version'], nim: ['--version'], crystal: ['--version'],
  dart: ['--version'], tcc: ['--version'], rustc: ['--version'],
};
const workloadInfo = {
  assoc: { title: 'Associative map', description: '12,000,000 entries (the large associative-map workload).' },
  'assoc-small': { title: 'Associative map (small)', description: '1,230,000 entries.' },
  'num-comb': { title: 'Numeric comb sort', description: '10,000,000 numeric values.' },
  prime: { title: 'Prime generation', description: 'Odd-candidate search through the first prime above 9,999,999.' },
  sort: { title: 'Sorting algorithms', description: 'Input count is included in each implementation label; the legacy suite uses 200,000 items for quadratic algorithms and 10,000,000 for the others.' },
  'str-comb': { title: 'String comb sort', description: '10,000,000 decimal strings.' },
};
const labels = {
  'bin-ins': 'binary insertion sort', bub: 'bubble sort', comb: 'comb sort', heap: 'heap sort',
  ins: 'insertion sort', intro: 'introsort', merge: 'merge sort', sel: 'selection sort', shell: 'Shell sort',
  cedar: 'Cedar trie', hat_trie: 'HAT-trie', judy: 'Judy array', map: 'built-in map', unordered_map: 'unordered map',
  hash: 'hash map', hash_map: 'hash map', tree_map: 'tree map', hashmap: 'hash map', object: 'object map', uthash: 'uthash',
};
const offlineEnv = {
  ...process.env,
  GOPROXY: 'off',
  GOTOOLCHAIN: 'local',
};
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kokizzu-benchmark-rerun-'));
const userLocalBin = process.env.HOME ? path.join(process.env.HOME, '.local', 'bin') : '';
if (userLocalBin && !(process.env.PATH ?? '').split(path.delimiter).includes(userLocalBin)) {
  process.env.PATH = `${userLocalBin}${path.delimiter}${process.env.PATH ?? ''}`;
}
const chartsDir = path.join(root, 'benchmarks', 'charts');
const installed = new Map();
const results = [];
const skipped = [];
const failed = [];
const baselineOutput = new Map();

function probe(command, args) {
  let result;
  try {
    result = spawnSync(command, args, { encoding: 'utf8', timeout: 5000, env: offlineEnv });
  } catch {
    return null;
  }
  if (result.error) return null;
  const combined = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim();
  return combined.split(/\r?\n/).find(Boolean) ?? null;
}

function installVersions() {
  for (const [command, args] of Object.entries(versionCommands)) installed.set(command, probe(command, args));
}

function commandResult(command, args, cwd, extra = {}) {
  const result = spawnSync(limitCommand, [`--as=${addressSpaceLimitBytes}`, '--', command, ...args], {
    cwd,
    env: offlineEnv,
    encoding: 'utf8',
    timeout: sampleTimeoutMs,
    maxBuffer: 32 * 1024 * 1024,
    ...extra,
  });
  if (result.error) throw new Error(`${command}: ${result.error.message}`);
  if (result.status !== 0) {
    const detail = (result.stderr ?? result.stdout ?? '').trim().split(/\r?\n/).slice(0, 4).join(' | ');
    const end = result.signal ? ` (signal ${result.signal})` : ` (exit ${result.status})`;
    throw new Error(`${command}${end}${detail ? `: ${detail.slice(0, 300)}` : ''}`);
  }
  return result;
}

function safeSource(sourcePath) {
  const content = fs.readFileSync(sourcePath, 'utf8');
  const risky = /\bfetch\s*\(|\bhttp\.(?:Get|Post)\s*\(|\bnet\/http\b|\bchild_process\b|\bsubprocess\b|\bos\.system\b|\bexec(?:File|Sync)?\s*\(|\bsocket\.|\brequests\.|\burllib\.request\b|\b(?:npm|pip|cargo)\s+install\b/i;
  const match = content.match(risky);
  return match ? `source contains ${match[0]}; skipped for manual review` : null;
}

function makeOutputPath(workload, name, suffix = '') {
  const slug = `${workload}-${name}${suffix}`.replace(/[^a-zA-Z0-9._-]+/g, '-');
  return path.join(tmpRoot, slug);
}

function javaMain(source) {
  const text = fs.readFileSync(source, 'utf8');
  const classMatches = [...text.matchAll(/(?:public\s+)?(?:final\s+)?class\s+([\w$]+)/g)];
  for (let index = 0; index < classMatches.length; index += 1) {
    const current = classMatches[index];
    if (/\bstatic\s+void\s+main\s*\(/.test(text.slice(current.index))) {
      const packageName = text.match(/^\s*package\s+([\w.]+)\s*;/m)?.[1];
      return packageName ? `${packageName}.${current[1]}` : current[1];
    }
  }
  return null;
}

function buildPlans(workload, sourcePath, relativePath) {
  const extension = path.extname(sourcePath).toLowerCase();
  const directory = path.dirname(sourcePath);
  const stem = path.basename(sourcePath, extension);
  const display = labels[stem] ?? stem.replaceAll('_', ' ');
  const artifact = `${makeOutputPath(workload, relativePath)}-bin`;
  const plans = [];
  const add = (plan) => plans.push({ workload, relativePath, sourcePath, display, artifact, ...plan });

  if (extension === '.c') {
    add({ suffix: 'C / GCC', command: 'gcc', compileArgs: ['-O2', sourcePath, '-o', artifact], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
    add({ suffix: 'C / TCC', command: 'tcc', compileArgs: [sourcePath, '-o', `${artifact}-tcc`], runCommand: `${artifact}-tcc`, runArgs: [], binary: `${artifact}-tcc`, cwd: directory });
  } else if (extension === '.cpp' || extension === '.cc') {
    add({ suffix: 'C++ / GCC', command: 'g++', compileArgs: ['-O2', sourcePath, '-o', artifact], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
  } else if (extension === '.go') {
    const isAssocModulePackage = relativePath.startsWith('assoc/go-');
    const buildCwd = isAssocModulePackage ? path.join(root, 'assoc') : directory;
    const packagePath = isAssocModulePackage ? `./${path.relative(buildCwd, directory).split(path.sep).join('/')}` : path.basename(sourcePath);
    add({ suffix: 'Go', command: 'go', compileArgs: ['build', '-o', artifact, packagePath], compileEnv: { GO111MODULE: isAssocModulePackage ? 'on' : 'off' }, runCommand: artifact, runArgs: [], binary: artifact, cwd: buildCwd });
  } else if (extension === '.java') {
    const classDir = `${artifact}-classes`;
    const mainClass = javaMain(sourcePath);
    if (!mainClass) return [{ workload, relativePath, display, unavailable: 'no Java main class found' }];
    add({ suffix: 'Java', command: 'javac', compileArgs: ['-d', classDir, sourcePath], runCommand: 'java', runArgs: ['-Xms64m', '-Xmx16g', '-cp', classDir, mainClass], classDir, cwd: directory });
  } else if (extension === '.js') {
    const runtime = installed.get('bun') ? 'bun' : 'node';
    const source = fs.readFileSync(sourcePath, 'utf8');
    const needsPrintShim = runtime === 'bun' && /typeof\s+print/.test(source);
    const runArgs = needsPrintShim
      ? ['-e', `globalThis.print ??= function() {}; require(${JSON.stringify(sourcePath)});`]
      : [sourcePath];
    add({ suffix: `JavaScript / ${runtime === 'bun' ? 'Bun' : 'Node.js'}`, command: runtime, runCommand: runtime, runArgs, cwd: directory });
  } else if (extension === '.lua') {
    add({ suffix: 'Lua / LuaJIT', command: 'luajit', runCommand: 'luajit', runArgs: [sourcePath], cwd: directory });
  } else if (extension === '.py') {
    add({ suffix: 'Python / PyPy', command: 'pypy', runCommand: 'pypy', runArgs: [sourcePath], cwd: directory });
    add({ suffix: 'Python / CPython', command: 'python3', runCommand: 'python3', runArgs: [sourcePath], cwd: directory });
  } else if (extension === '.php') {
    add({ suffix: 'PHP', command: 'php', runCommand: 'php', runArgs: [sourcePath], cwd: directory });
  } else if (extension === '.rb') {
    add({ suffix: 'Ruby', command: 'ruby', runCommand: 'ruby', runArgs: [sourcePath], cwd: directory });
  } else if (extension === '.jl') {
    add({ suffix: 'Julia', command: 'julia', runCommand: 'julia', runArgs: [sourcePath], cwd: directory });
  } else if (extension === '.v') {
    add({ suffix: 'V', command: 'v', compileArgs: ['-prod', '-o', artifact, sourcePath], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
  } else if (extension === '.nim') {
    add({ suffix: 'Nim', command: 'nim', compileArgs: ['c', '-d:release', `--out:${artifact}`, sourcePath], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
  } else if (extension === '.cr') {
    add({ suffix: 'Crystal', command: 'crystal', compileArgs: ['build', '--release', '-o', artifact, sourcePath], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
  } else if (extension === '.dart') {
    add({ suffix: 'Dart', command: 'dart', compileArgs: ['compile', 'exe', sourcePath, '-o', artifact], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
  } else if (extension === '.rs') {
    add({ suffix: 'Rust', command: 'rustc', compileArgs: ['-O', sourcePath, '-o', artifact], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
  }

  return plans;
}

function collectSources(workload) {
  const directory = path.join(root, workload);
  if (!fs.existsSync(directory)) return [];
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isFile() && sourceExtensions.has(path.extname(entry.name).toLowerCase())) {
      if (workload === 'assoc' && entry.name === 'judy-findbug.cpp') continue;
      found.push({ absolute: path.join(directory, entry.name), relative: `${workload}/${entry.name}` });
    }
    if (workload === 'assoc' && entry.isDirectory() && entry.name.startsWith('go-')) {
      const nested = path.join(directory, entry.name);
      for (const nestedEntry of fs.readdirSync(nested, { withFileTypes: true })) {
        if (nestedEntry.isFile() && nestedEntry.name.endsWith('.go')) {
          found.push({ absolute: path.join(nested, nestedEntry.name), relative: `${workload}/${entry.name}/${nestedEntry.name}` });
        }
      }
    }
  }
  return found.sort((left, right) => left.relative.localeCompare(right.relative));
}

function resultLabel(plan) {
  const sourceStem = path.basename(plan.relativePath, path.extname(plan.relativePath));
  if (plan.relativePath.startsWith('goose/')) return `Goose · ${workloadInfo[plan.workload]?.title ?? plan.workload}`;
  const extra = plan.workload === 'sort' ? ` (N=${readSortInput(plan.sourcePath)})` : '';
  return `${plan.suffix} · ${labels[sourceStem] ?? plan.display}${extra}`;
}

function readSortInput(sourcePath) {
  const text = fs.readFileSync(sourcePath, 'utf8');
  const input = text.match(/\bN\s*=\s*(\d+)/)?.[1];
  return input ? Number(input).toLocaleString('en-US') : '?';
}

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return { median: sorted[Math.floor(sorted.length / 2)], min: sorted[0], max: sorted.at(-1) };
}

function directorySize(directory) {
  if (!directory || !fs.existsSync(directory)) return null;
  const info = fs.statSync(directory);
  if (info.isFile()) return info.size;
  return fs.readdirSync(directory, { withFileTypes: true }).reduce((total, entry) => {
    const full = path.join(directory, entry.name);
    return total + (entry.isDirectory() ? directorySize(full) ?? 0 : fs.statSync(full).size);
  }, 0);
}

async function findFile(directory, fileName) {
  if (!fs.existsSync(directory)) return null;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await findFile(full, fileName);
      if (nested) return nested;
    } else if (entry.name === fileName) return full;
  }
  return null;
}

function outputCheck(workload, stdout, expected) {
  if (expected !== undefined && stdout !== expected) throw new Error('output differs from the Go baseline');
  if (['num-comb', 'sort', 'str-comb'].includes(workload) && stdout.includes('!')) throw new Error('program reported an unsorted result');
  if (workload === 'prime') {
    const checkpoints = stdout.trim().split(/\r?\n/);
    if (checkpoints.length !== 6 || !checkpoints.every((line) => /^\d+$/.test(line)) ||
        checkpoints.some((line, index) => index > 0 && Number(line) <= Number(checkpoints[index - 1]))) {
      throw new Error('prime workload must emit six increasing numeric checkpoint primes');
    }
  }
}

async function measure(plan, expected = undefined) {
  const compilerVersion = plan.compilerLabel ?? installed.get(plan.command);
  if (!compilerVersion) {
    skipped.push({ workload: plan.workload, implementation: resultLabel(plan), reason: `${plan.command} is not installed` });
    return null;
  }
  const safetyReason = plan.sourcePath ? safeSource(plan.sourcePath) : null;
  if (safetyReason) {
    skipped.push({ workload: plan.workload, implementation: resultLabel(plan), reason: safetyReason });
    return null;
  }
  process.stdout.write(`Running ${plan.workload}: ${resultLabel(plan)}\n`);
  try {
    if (plan.classDir) fs.mkdirSync(plan.classDir, { recursive: true });
    if (plan.compileArgs) commandResult(plan.command, plan.compileArgs, plan.cwd, plan.compileEnv ? { env: { ...offlineEnv, ...plan.compileEnv } } : {});
    let byteSize = plan.binary ? directorySize(plan.binary) : plan.classDir ? directorySize(plan.classDir) : null;
    const times = [];
    const cpus = [];
    const memories = [];
    let firstOutput;
    for (let repetition = 1; repetition <= repetitions; repetition += 1) {
      const measured = spawnSync(limitCommand, [
        `--as=${addressSpaceLimitBytes}`, '--',
        '/usr/bin/time', '-f', 'CPU: %Us\tReal: %es\tRAM: %MKB',
        '/usr/bin/timeout', '--signal=TERM', '--kill-after=5s', `${sampleTimeoutMs / 1000}s`,
        plan.runCommand, ...plan.runArgs,
      ], {
        cwd: plan.cwd,
        env: offlineEnv,
        encoding: 'utf8',
        timeout: sampleTimeoutMs + 10_000,
        maxBuffer: 32 * 1024 * 1024,
      });
      if (measured.error) throw new Error(`${measured.error.message} (sample ${repetition})`);
      const timing = /CPU:\s*([\d.]+)s\s+Real:\s*([\d.]+)s\s+RAM:\s*(\d+)KB\s*$/.exec(measured.stderr ?? '');
      if (!timing) throw new Error(`time output missing for sample ${repetition}: ${(measured.stderr ?? '').slice(-300)}`);
      if (measured.status !== 0) {
        const detail = (measured.stderr ?? '').slice(0, timing.index).trim().split(/\r?\n/).slice(0, 3).join(' | ');
        throw new Error(`sample ${repetition} exited ${measured.status}${detail ? `: ${detail.slice(0, 240)}` : ''}`);
      }
      const stdout = measured.stdout ?? '';
      outputCheck(plan.workload, stdout, expected);
      if (firstOutput === undefined) firstOutput = stdout;
      times.push(Number(timing[2]));
      cpus.push(Number(timing[1]));
      memories.push(Number(timing[3]) / 1024);
    }
    const duration = summarize(times);
    if (duration.median < 0.005) {
      skipped.push({ workload: plan.workload, implementation: resultLabel(plan), reason: 'completed in under 5 ms; omitted as an incomplete or no-op workload' });
      process.stdout.write('  SKIPPED: completed in under 5 ms; not a meaningful full-workload run\n');
      return null;
    }
    const row = {
      workload: plan.workload,
      label: resultLabel(plan),
      compiler: plan.compilerLabel ?? compilerVersion,
      duration,
      cpu: summarize(cpus),
      memoryMiB: summarize(memories),
      binaryKiB: byteSize === null ? null : byteSize / 1024,
      binaryKind: plan.classDir ? 'Java class files' : plan.binary ? 'native binary' : 'interpreted',
      source: plan.relativePath,
      firstOutput,
    };
    results.push(row);
    if (plan.relativePath === 'assoc/map.go' || plan.relativePath === 'assoc-small/map.go') baselineOutput.set(plan.workload, firstOutput);
    process.stdout.write(`  real ${row.duration.median.toFixed(3)}s; RAM ${row.memoryMiB.median.toFixed(2)}MiB; ${row.binaryKiB === null ? 'interpreted' : `${row.binaryKiB.toFixed(2)}KiB`}\n`);
    return row;
  } catch (error) {
    const detail = error.message;
    if (/module lookup disabled by GOPROXY=off/.test(detail)) {
      skipped.push({ workload: plan.workload, implementation: resultLabel(plan), reason: 'pinned Go module not cached; offline mode blocked the download' });
      process.stdout.write(`  SKIPPED: pinned Go module is not cached; no download attempted\n`);
    } else {
      failed.push({ workload: plan.workload, implementation: resultLabel(plan), reason: detail });
      process.stdout.write(`  FAILED: ${detail}\n`);
    }
    return null;
  }
}

function goosePlans(goosePath) {
  const gcc = installed.get('gcc') ?? 'GCC unavailable';
  return [
    { workload: 'assoc', relativePath: 'goose/assoc.goose', suffix: 'Goose · associative map', sourcePath: path.join(root, 'goose/assoc.goose'), command: goosePath, compilerLabel: `Goose v2026.4 + ${gcc}`, compileArgs: ['build', '--stack-reserve', '4G', '-o', makeOutputPath('assoc', 'goose'), 'goose/assoc.goose'], binary: makeOutputPath('assoc', 'goose'), runCommand: makeOutputPath('assoc', 'goose'), runArgs: [], cwd: root },
    { workload: 'assoc-small', relativePath: 'goose/assoc.goose', suffix: 'Goose · associative map', sourcePath: path.join(root, 'goose/assoc.goose'), command: goosePath, compilerLabel: `Goose v2026.4 + ${gcc}`, compileArgs: ['build', '-o', makeOutputPath('assoc-small', 'goose'), 'goose/assoc.goose'], binary: makeOutputPath('assoc-small', 'goose'), runCommand: makeOutputPath('assoc-small', 'goose'), runArgs: ['small'], cwd: root },
    ...['num-comb', 'prime', 'str-comb'].map((workload) => ({
      workload,
      relativePath: `goose/${workload}.goose`,
      suffix: 'Goose',
      sourcePath: path.join(root, `goose/${workload}.goose`),
      command: goosePath,
      compilerLabel: `Goose v2026.4 + ${gcc}`,
      compileArgs: ['build', '-o', makeOutputPath(workload, 'goose'), `goose/${workload}.goose`],
      binary: makeOutputPath(workload, 'goose'),
      runCommand: makeOutputPath(workload, 'goose'),
      runArgs: [],
      cwd: root,
    })),
  ];
}

function mainPlans() {
  const plans = [];
  for (const workload of Object.keys(workloadInfo)) {
    for (const source of collectSources(workload)) {
      for (const plan of buildPlans(workload, source.absolute, source.relative)) plans.push(plan);
    }
  }
  return plans;
}

function formatRange(values, digits = 3) {
  return `${values.median.toFixed(digits)} (${values.min.toFixed(digits)}–${values.max.toFixed(digits)})`;
}

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function chartSvg(workload, rows, date, metric) {
  const title = workloadInfo[workload].title;
  const memoryChart = metric === 'memory';
  const metricTitle = memoryChart ? 'median peak RAM' : 'median real time';
  const metricValue = (row) => memoryChart ? row.memoryMiB.median : row.duration.median;
  const metricUnit = memoryChart ? 'MiB' : 's';
  const width = 1240;
  const rowHeight = 30;
  const top = 76;
  const height = top + rows.length * rowHeight + 62;
  const left = 460;
  const chartWidth = 580;
  const right = left + chartWidth;
  const min = Math.min(...rows.map(metricValue));
  const max = Math.max(...rows.map(metricValue));
  const minLog = Math.floor(Math.log10(Math.max(min, 0.001)));
  const maxLog = Math.ceil(Math.log10(Math.max(max, min * 1.01, 0.001)));
  const span = Math.max(1, maxLog - minLog);
  const ticks = [];
  for (let power = minLog; power <= maxLog; power += 1) {
    const value = 10 ** power;
    const x = left + ((power - minLog) / span) * chartWidth;
    ticks.push(`<line x1="${x}" y1="${top - 10}" x2="${x}" y2="${top + rows.length * rowHeight}" stroke="#d9e2ec" stroke-width="1"/><text x="${x}" y="${top + rows.length * rowHeight + 24}" text-anchor="middle" fill="#526173" font-size="13">${value} ${metricUnit}</text>`);
  }
  const bars = rows.map((row, index) => {
    const y = top + index * rowHeight;
    const value = metricValue(row);
    const normalized = (Math.log10(Math.max(value, 0.001)) - minLog) / span;
    const barWidth = Math.max(2, normalized * chartWidth);
    const color = row.label.startsWith('Goose') ? '#719c29' : '#4b83c3';
    const label = escapeHtml(row.label);
    const valueLabel = `${value.toFixed(memoryChart ? 2 : 3)} ${metricUnit}`;
    return `<text x="${left - 14}" y="${y + 19}" text-anchor="end" fill="#243447" font-size="13">${label}</text><rect x="${left}" y="${y + 3}" width="${barWidth}" height="18" rx="4" fill="${color}"/><text x="${Math.min(right + 70, left + barWidth + 8)}" y="${y + 18}" fill="#243447" font-size="12">${valueLabel}</text>`;
  }).join('\n');
  const axisUnit = memoryChart ? 'MiB' : 'seconds';
  const comparativeText = memoryChart ? 'lower uses less memory' : 'lower is faster';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
<title id="title">${escapeHtml(title)} ${memoryChart ? 'memory' : 'runtime'} comparison</title><desc id="desc">${memoryChart ? 'Median peak resident memory' : 'Median real runtime'} over ${repetitions} runs. Horizontal axis uses a logarithmic ${axisUnit} scale. Measured ${date}.</desc>
<rect width="100%" height="100%" fill="#ffffff"/><text x="28" y="34" fill="#182333" font-family="sans-serif" font-size="23" font-weight="700">${escapeHtml(title)} · ${metricTitle}</text><text x="28" y="57" fill="#526173" font-family="sans-serif" font-size="13">${date} · ${axisUnit}, logarithmic scale · ${comparativeText}</text>
${ticks.join('\n')}
${bars}
<text x="${left + chartWidth / 2}" y="${height - 12}" text-anchor="middle" fill="#526173" font-family="sans-serif" font-size="13">${memoryChart ? 'Peak RAM' : 'Real duration'} (${axisUnit}, log scale)</text>
</svg>`;
}

function generateCharts(date) {
  fs.mkdirSync(chartsDir, { recursive: true });
  for (const workload of Object.keys(workloadInfo)) {
    const rows = results.filter((row) => row.workload === workload);
    if (!rows.length) continue;
    const byRuntime = [...rows].sort((a, b) => a.duration.median - b.duration.median);
    const byMemory = [...rows].sort((a, b) => a.memoryMiB.median - b.memoryMiB.median);
    fs.writeFileSync(path.join(chartsDir, `${workload}.svg`), chartSvg(workload, byRuntime, date, 'time'));
    fs.writeFileSync(path.join(chartsDir, `${workload}-memory.svg`), chartSvg(workload, byMemory, date, 'memory'));
  }
}

function tableFor(workload, date) {
  const rows = results.filter((row) => row.workload === workload).sort((a, b) => a.duration.median - b.duration.median);
  const chartPath = `benchmarks/charts/${workload}.svg`;
  const lines = [
    `### ${workloadInfo[workload].title}`,
    '',
    workloadInfo[workload].description,
    '',
    `![${workloadInfo[workload].title} runtime chart](${chartPath})`,
    `![${workloadInfo[workload].title} peak memory chart](benchmarks/charts/${workload}-memory.svg)`,
    '',
    '| Implementation | Interpreter / compiler | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |',
    '| --- | --- | ---: | ---: | ---: | ---: |',
  ];
  for (const row of rows) {
    const size = row.binaryKiB === null ? 'N/A (interpreted)' : `${row.binaryKiB.toFixed(2)} (${row.binaryKind})`;
    lines.push(`| ${row.label} | ${row.compiler.replaceAll('|', '\\|')} | ${formatRange(row.duration)} | ${formatRange(row.cpu)} | ${formatRange(row.memoryMiB, 2)} | ${size} |`);
  }
  const workloadFailures = [...failed.filter((item) => item.workload === workload), ...skipped.filter((item) => item.workload === workload)];
  if (workloadFailures.length) {
    lines.push('', '<details>', `<summary>Not measured (${workloadFailures.length})</summary>`, '');
    for (const item of workloadFailures) lines.push(`- ${item.implementation}: ${item.reason.trimEnd()}`);
    lines.push('', '</details>');
  }
  return lines.join('\n');
}

function readPreviousResults() {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const previous = { results: [], notMeasured: [] };
  for (const [workload, info] of Object.entries(workloadInfo)) {
    const heading = '### ' + info.title;
    const start = readme.indexOf(heading);
    if (start < 0) continue;
    const next = readme.indexOf('\n### ', start + heading.length);
    const section = readme.slice(start, next < 0 ? readme.length : next);
    for (const line of section.split(/\r?\n/)) {
      if (!line.startsWith('| ') || line.startsWith('| Implementation') || line.startsWith('| ---')) continue;
      const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
      if (cells.length !== 6) continue;
      const range = (value) => {
        const match = value.match(/^([\d.]+) \(([\d.]+)–([\d.]+)\)$/);
        return match ? { median: Number(match[1]), min: Number(match[2]), max: Number(match[3]) } : null;
      };
      const duration = range(cells[2]);
      const cpu = range(cells[3]);
      const memoryMiB = range(cells[4]);
      if (!duration || !cpu || !memoryMiB) continue;
      const binary = cells[5].match(/^([\d.]+) \(([^)]+)\)$/);
      previous.results.push({
        workload, label: cells[0], compiler: cells[1], duration, cpu, memoryMiB,
        binaryKiB: binary ? Number(binary[1]) : null,
        binaryKind: binary?.[2] ?? 'interpreted',
        source: 'README benchmark result',
      });
    }
    const details = section.match(/<details>([\s\S]*?)<\/details>/)?.[1] ?? '';
    for (const line of details.split(/\r?\n/).filter((item) => item.startsWith('- '))) {
      const separator = line.indexOf(': ');
      if (separator < 0) continue;
      const implementation = line.slice(2, separator);
      if (implementation.startsWith('Goose')) continue;
      previous.notMeasured.push({ workload, implementation, reason: line.slice(separator + 2) });
    }
  }
  return previous;
}

async function loadGoBaselines() {
  for (const workload of ['assoc', 'assoc-small']) {
    const directory = path.join(root, workload);
    const binary = makeOutputPath(workload, 'go-baseline') + '-bin';
    commandResult('go', ['build', '-o', binary, 'map.go'], directory, { env: { ...offlineEnv, GO111MODULE: 'off' } });
    const output = commandResult(binary, [], directory).stdout ?? '';
    baselineOutput.set(workload, output);
  }
}

function updateReadme(date) {
  const readmePath = path.join(root, 'README.md');
  const readme = fs.readFileSync(readmePath, 'utf8');
  let sectionIndex = readme.indexOf('## Comparative language benchmarks');
  if (sectionIndex < 0) sectionIndex = readme.indexOf('## Goose language');
  if (sectionIndex < 0) throw new Error('README Goose-results section was not found; leaving README unchanged');
  const hostCpu = os.cpus()[0]?.model?.trim() ?? 'unknown CPU';
  const missingToolchains = ['julia', 'nim', 'crystal'].filter((name) => !installed.get(name));
  const section = [
    '## Comparative language benchmarks',
    '',
    `Measured ${date} on ${hostCpu}. Each executable was built once outside the timed runs, then each program was started in a fresh process ${repetitions} times. Tables are sorted by median real time; parenthesized values show min–max. Each workload has separate logarithmic runtime and median peak-RSS charts. \`/usr/bin/time\` reports CPU seconds, real seconds, and peak RSS; RAM is converted from KiB to MiB. Native executable sizes and Java class-file sizes are shown in KiB; interpreted languages have no standalone binary size. Variants finishing under 5 ms are omitted as incomplete or no-op workloads.`,
    '',
    'The benchmark programs and pinned source dependencies were taken from this checkout. Go modules were fetched at the exact versions in `assoc/go.mod` through the official Go module proxy with checksum database verification, then verified offline against `assoc/go.sum`; subsequent Go builds ran with module downloads disabled. No package manager installs were run. Goose used the already installed v2026.4 compiler. Every compile and benchmark process was capped at 32 GiB of virtual address space; runs were sequential.',
    '',
    missingToolchains.length ? `Toolchains unavailable on this machine: ${missingToolchains.join(', ')}. Their checked-in source variants are listed under “Not measured” where present.` : '',
    '',
    ...Object.keys(workloadInfo).flatMap((workload, index) => [tableFor(workload, date), ...(index < Object.keys(workloadInfo).length - 1 ? [''] : [])]),
    '',
    'These are local reference measurements of the checked-in implementations and toolchains, not a language ranking. Input sizes and implementations differ where noted. Re-run `make benchmark-all` to refresh measurements, or `make benchmark-render` to rebuild tables and charts from the recorded results without rerunning programs.',
    '',
  ].filter((line) => line !== '').join('\n');
  const next = `${readme.slice(0, sectionIndex)}${section}`;
  const temporary = `${readmePath}.benchmark.tmp`;
  fs.writeFileSync(temporary, next);
  fs.renameSync(temporary, readmePath);
}

async function main() {
  if (!fs.existsSync(limitCommand)) throw new Error(`${limitCommand} is required to enforce the 32 GiB per-process memory ceiling`);
  const limitCheck = spawnSync(limitCommand, [`--as=${addressSpaceLimitBytes}`, '--', '/usr/bin/true'], { encoding: 'utf8' });
  if (limitCheck.status !== 0) throw new Error(`failed to verify memory limit: ${limitCheck.stderr ?? limitCheck.stdout ?? ''}`);
  installVersions();
  const mode = process.argv[2] ?? 'all';
  if (!['all', 'goose', 'prime', 'prime-missing', 'assoc', 'v', 'toolchains', 'render'].includes(mode)) throw new Error('Usage: make benchmark-all | make benchmark-goose | make benchmark-prime | make benchmark-prime-missing | make benchmark-assoc | make benchmark-v | make benchmark-toolchains | make benchmark-render');
  const date = new Date().toISOString().slice(0, 10);
  const priorForMode = ['goose', 'prime', 'prime-missing', 'assoc', 'v', 'toolchains', 'render'].includes(mode) ? readPreviousResults() : null;
  const requestedToolchains = new Set(['julia', 'nim', 'crystal']);
  if (priorForMode) {
    for (const row of priorForMode.results) {
      if (row.workload === 'assoc' && row.source === 'assoc/map.go' && row.firstOutput !== undefined) baselineOutput.set('assoc', row.firstOutput);
      if (row.workload === 'assoc-small' && row.source === 'assoc-small/map.go' && row.firstOutput !== undefined) baselineOutput.set('assoc-small', row.firstOutput);
    }
  }
  const assocGoLabels = new Set(['Go · hash map', 'Go · haxmap', 'Go · swiss']);
  const planned = mode === 'all' || mode === 'prime' || mode === 'prime-missing' || mode === 'assoc'
    ? mainPlans().filter((plan) => mode === 'all' ||
      (mode === 'prime' && plan.workload === 'prime') ||
      (mode === 'prime-missing' && ['prime/prime.php', 'prime/prime.js'].includes(plan.relativePath)) ||
      (mode === 'assoc' && plan.workload === 'assoc' && plan.relativePath.startsWith('assoc/go-')))
  : mode === 'v' || mode === 'toolchains'
    ? mainPlans().filter((plan) => (mode === 'v' ? plan.command === 'v' : requestedToolchains.has(plan.command)) && !priorForMode.results.some((row) => row.source === plan.relativePath))
    : [];
  let goosePath = ['all', 'goose', 'prime'].includes(mode) ? await findFile('/tmp/kokizzu-goose-v2026.4', 'goose') : null;
  if (goosePath) {
    const localGooseVersion = probe(goosePath, ['version']);
    if (!localGooseVersion?.includes('2026.4')) {
      skipped.push({ workload: 'all', implementation: 'Goose', reason: `local compiler version did not match v2026.4 (${localGooseVersion ?? 'no version output'}); no download attempted` });
      goosePath = null;
    }
  }
  const gooseBenchmarks = goosePath ? goosePlans(goosePath) : [];
  const selectedGoose = mode === 'all' || mode === 'goose'
    ? gooseBenchmarks
    : mode === 'prime' ? gooseBenchmarks.filter((plan) => plan.workload === 'prime') : [];
  const allPlans = [...planned, ...selectedGoose];
  if (['goose', 'prime', 'prime-missing', 'assoc', 'v', 'toolchains', 'render'].includes(mode)) {
    const prior = priorForMode;
    const invalidPrimeLabels = new Set(['PHP · prime', 'JavaScript / Bun · prime']);
    results.push(...prior.results.filter((item) => mode === 'prime'
      ? item.workload !== 'prime'
      : mode === 'prime-missing'
        ? !invalidPrimeLabels.has(item.label)
        : mode === 'assoc'
          ? !assocGoLabels.has(item.label)
          : mode === 'goose' ? !item.label.startsWith('Goose ·') : true));
    skipped.push(...prior.notMeasured.filter((item) => mode === 'prime'
      ? item.workload !== 'prime'
      : mode === 'prime-missing'
        ? !invalidPrimeLabels.has(item.implementation)
      : mode === 'assoc' ? !assocGoLabels.has(item.implementation)
        : mode === 'v' ? !item.implementation.startsWith('V ·')
          : mode === 'toolchains' ? !['Julia ·', 'Nim ·', 'Crystal ·'].some((prefix) => item.implementation.startsWith(prefix)) : true));
    if (mode === 'goose') await loadGoBaselines();
  }
  process.stdout.write(mode === 'render'
    ? 'Rendering tables and charts from existing measurements; no implementations will run.\n'
    : `Starting ${allPlans.length} local implementation plans; ${repetitions} timed runs each; 32 GiB address-space ceiling per process. Go module downloads are disabled.\n`);
  if (!goosePath && ['all', 'goose', 'prime'].includes(mode)) skipped.push({ workload: 'all', implementation: 'Goose', reason: 'verified local compiler not found; no download attempted' });
  const sortWorkloadOrder = Object.keys(workloadInfo);
  allPlans.sort((left, right) => sortWorkloadOrder.indexOf(left.workload) - sortWorkloadOrder.indexOf(right.workload) ||
    Number(Boolean(left.relativePath?.startsWith('goose/'))) - Number(Boolean(right.relativePath?.startsWith('goose/'))) ||
    left.relativePath.localeCompare(right.relativePath) || String(left.suffix).localeCompare(String(right.suffix)));

  for (const plan of allPlans) {
    if (plan.unavailable) {
      skipped.push({ workload: plan.workload, implementation: plan.relativePath, reason: plan.unavailable });
      continue;
    }
    if (plan.relativePath === 'goose/assoc.goose' && !baselineOutput.has(plan.workload)) {
      failed.push({ workload: plan.workload, implementation: resultLabel(plan), reason: 'Go baseline did not run, so Goose output cannot be validated' });
      continue;
    }
    const expected = plan.relativePath === 'goose/assoc.goose' ? baselineOutput.get(plan.workload) : undefined;
    await measure(plan, expected);
  }
  generateCharts(date);
  updateReadme(date);
  process.stdout.write(`\nMeasured ${results.length} implementations; failed ${failed.length}; skipped ${skipped.length}. README and per-workload SVG charts updated.\n`);
  if (failed.length) {
    process.stdout.write('\nFailed variants:\n');
    for (const item of failed) process.stdout.write(`- ${item.workload}: ${item.implementation}: ${item.reason}\n`);
  }
  if (skipped.length) {
    process.stdout.write('\nSkipped variants:\n');
    for (const item of skipped) process.stdout.write(`- ${item.workload}: ${item.implementation}: ${item.reason}\n`);
  }
}

try {
  await main();
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
