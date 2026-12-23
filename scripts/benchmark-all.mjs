import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { implementationColor } from './benchmark-colors.mjs';
import { toolchainVersionMatches } from './benchmark-results-utils.mjs';
import { expectedPrimeCheckpoints as calculatePrimeCheckpoints, PRIME_TARGET, SEGMENTED_PRIME_TARGET } from './prime-workload-config.mjs';

const root = path.resolve(import.meta.dirname, '..');
const repetitions = 3;
const sampleTimeoutMs = 60 * 1000;
const addressSpaceLimitBytes = 32 * 1024 ** 3;
const limitCommand = '/usr/bin/prlimit';
const sourceExtensions = new Set(['.blood', '.c', '.cc', '.cpp', '.cr', '.cs', '.dart', '.go', '.java', '.jl', '.js', '.lua', '.nim', '.php', '.py', '.rb', '.rs', '.v', '.vb', '.zig']);
const versionCommands = {
  gcc: ['--version'], 'g++': ['--version'], go: ['version'], javac: ['-version'], java: ['--version'],
  bun: ['--version'], node: ['--version'], deno: ['--version'], pypy: ['--version'], python3: ['--version'], luajit: ['-v'], ruby: ['--version'],
  php: ['--version'], julia: ['--version'], v: ['-version'], nim: ['--version'], crystal: ['--version'],
  dart: ['--version'], blood: ['--version'], tcc: ['--version'], rustc: ['--version'], cargo: ['--version'], dotnet: ['--version'], zig: ['version'],
};
const workloadInfo = {
  assoc: { title: 'Associative map', description: '12,000,000 entries (the large associative-map workload).' },
  'assoc-small': { title: 'Associative map (small)', description: '1,230,000 entries.' },
  parse: { title: 'Integer and floating-point conversion', description: 'Sixteen rounds of 10,000 deterministic values per width. Converts signed 32-bit and 64-bit integers and float32/float64 values to decimal strings, counts characters, parses the strings back, and verifies sums. Inputs use gotro XXH3-derived shared data.' },
  json: { title: 'JSON serialization and deserialization', description: '10,000 deterministic nested records per round, repeated 100 rounds. Dynamic built-in maps (where available) and typed records are reported separately. Each serialized JSON value is checked against the shared fixture, and every decoded value is checked.' },
  bigint: { title: 'Big integer arithmetic', description: '496 deterministic operand pairs per pass, repeated for 1,000 passes (496,000 pair operations): 256 × 128-bit, 128 × 256-bit, 64 × 512-bit, 32 × 1,024-bit, and 16 × 2,048-bit. Per-width checksums verify arbitrary-precision addition, multiplication, quotient, and remainder.' },
  'num-comb': { title: 'Numeric comb sort', description: '20,000,000 numeric values.' },
  prime: { title: 'Prime generation', description: `Trial division uses N=${(PRIME_TARGET + 1).toLocaleString('en-US')} (cutoff ${PRIME_TARGET.toLocaleString('en-US')}); segmented sieve uses N=${(SEGMENTED_PRIME_TARGET + 1).toLocaleString('en-US')} (cutoff ${SEGMENTED_PRIME_TARGET.toLocaleString('en-US')}). Each reports checkpoints through the first prime above its cutoff.` },
  sort: { title: 'Sorting algorithms', description: 'Quadratic algorithms use 200,000 items; the other algorithms use 10,000,000 items. Results and charts are split by input size.' },
  'str-comb': { title: 'String comb sort', description: '10,000,000 decimal strings.' },
};
const bigintGroups = [
  { bits: 128, pairs: 256 },
  { bits: 256, pairs: 128 },
  { bits: 512, pairs: 64 },
  { bits: 1024, pairs: 32 },
  { bits: 2048, pairs: 16 },
];
const bigintRepetitions = 1000;
const sortGroups = [
  { token: 'N=200,000', heading: '#### N=200,000', title: 'Sorting algorithms · 200,000 items', chart: 'sort-200k' },
  { token: 'N=10,000,000', heading: '#### N=10,000,000', title: 'Sorting algorithms · 10,000,000 items', chart: 'sort' },
];
const primeGroups = [
  { key: 'division', heading: `#### Trial division (N=${(PRIME_TARGET + 1).toLocaleString('en-US')})`, title: 'Prime generation · trial division', chart: 'prime', matches: (row) => !row.label.includes('(segmented sieve)') },
  { key: 'segmented', heading: `#### Segmented sieve (N=${(SEGMENTED_PRIME_TARGET + 1).toLocaleString('en-US')})`, title: 'Prime generation · segmented sieve', chart: 'prime-segmented', matches: (row) => row.label.includes('(segmented sieve)') },
];
const jsonGroups = [
  { key: 'map', heading: '#### Dynamic map', title: 'JSON · Dynamic map', chart: 'json-map', matches: (row) => row.label.endsWith('JSON dynamic map') },
  { key: 'record', heading: '#### Typed record', title: 'JSON · Typed record', chart: 'json-record', matches: (row) => row.label.endsWith('JSON typed record') },
];
const sortAlgorithms = ['bin-ins', 'bub', 'comb', 'heap', 'ins', 'intro', 'merge', 'sel', 'shell', 'timsort'];
const smallSortAlgorithms = new Set(['bin-ins', 'bub', 'ins', 'sel']);
const labels = {
  'bin-ins': 'binary insertion sort', bub: 'bubble sort', comb: 'comb sort', heap: 'heap sort',
  ins: 'insertion sort', intro: 'introsort', merge: 'merge sort', sel: 'selection sort', shell: 'Shell sort', timsort: 'TimSort',
  cedar: 'Cedar trie', hat_trie: 'HAT-trie', judy: 'Judy array', map: 'built-in map', unordered_map: 'unordered map',
  hash: 'hash map', hash_map: 'hash map', tree_map: 'tree map', hashmap: 'hash map', object: 'object map', uthash: 'uthash',
  'prime-division': 'prime (trial division)',
};
const offlineEnv = {
  ...process.env,
  GOPROXY: 'off',
  GOTOOLCHAIN: 'local',
};
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kokizzu-benchmark-rerun-'));
const userBins = process.env.HOME
  ? [path.join(process.env.HOME, 'go', 'bin'), path.join(process.env.HOME, '.local', 'bin'), path.join(process.env.HOME, '.blood', 'bin')]
  : [];
for (const userBin of userBins) {
  if (userBin && !(process.env.PATH ?? '').split(path.delimiter).includes(userBin)) {
    process.env.PATH = `${userBin}${path.delimiter}${process.env.PATH ?? ''}`;
  }
}
offlineEnv.PATH = process.env.PATH;
const chartsDir = path.join(root, 'benchmarks', 'charts');
const resultsTsvPath = path.join(root, 'benchmarks', 'results.tsv');
const resultTsvColumns = [
  'workload', 'group', 'status', 'implementation', 'source', 'reason', 'toolchain_id', 'toolchain', 'version',
  'compile_seconds', 'real_median_seconds', 'real_min_seconds', 'real_max_seconds',
  'cpu_median_seconds', 'cpu_min_seconds', 'cpu_max_seconds',
  'peak_ram_median_mib', 'peak_ram_min_mib', 'peak_ram_max_mib', 'binary_kib',
  'measured_on', 'host_cpu',
];
const installed = new Map();
const compiledArtifacts = new Set();
let dotnetSdkVersion = null;
const results = [];
const measuredThisRun = [];
const skipped = [];
const currentSkips = [];
const failed = [];
const baselineOutput = new Map();

function recordSkip(item) {
  const note = { status: 'skipped', ...item };
  skipped.push(note);
  currentSkips.push(note);
}

function noteForPlan(plan, reason, status = 'skipped') {
  const label = resultLabel(plan);
  const toolchain = toolchainDisplayForLabel(label);
  return {
    workload: plan.workload,
    group: resultGroup(plan.workload, label),
    implementation: label,
    reason,
    status,
    toolchain,
    toolchainId: toolchainIdForPlan(plan),
    compilerVersion: compilerVersionForPlan(plan) ?? '',
    measuredOn: new Date().toISOString().slice(0, 10),
    hostCpu: os.cpus()[0]?.model?.trim() ?? 'unknown CPU',
    source: plan.relativePath,
  };
}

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
  for (const [command, args] of Object.entries(versionCommands)) {
    if (command === 'dotnet') continue;
    installed.set(command, probe(command, args));
  }
  const dotnetSdks = spawnSync('dotnet', ['--list-sdks'], { encoding: 'utf8', timeout: 5000, env: offlineEnv });
  dotnetSdkVersion = dotnetSdks.error || dotnetSdks.status !== 0 ? null : (dotnetSdks.stdout ?? '').split(/\r?\n/)
    .map((line) => line.trim().match(/^(\d+\.\d+\.\d+(?:-[\w.-]+)?)/)?.[1])
    .filter((version) => version?.startsWith('11.'))
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
    .at(-1) ?? null;
  installed.set('dotnet', dotnetSdkVersion ? `dotnet SDK ${dotnetSdkVersion}` : null);
}

function commandResult(command, args, cwd, extra = {}) {
  const result = spawnSync(limitCommand, [`--as=${addressSpaceLimitBytes}`, '--core=0', '--', command, ...args], {
    cwd,
    env: offlineEnv,
    encoding: 'utf8',
    timeout: sampleTimeoutMs,
    maxBuffer: 32 * 1024 * 1024,
    ...extra,
  });
  if (result.error) {
    const spawn = result.error;
    const details = [spawn.message, spawn.code, spawn.syscall, spawn.path].filter(Boolean).join(' ');
    const output = [result.stdout, result.stderr].filter(Boolean).join(' ').trim();
    throw new Error(`${command}: spawn error ${details || 'unknown'}${output ? `: ${output.slice(0, 300)}` : ''}`);
  }
  if (result.status !== 0) {
    const detail = (result.stderr ?? result.stdout ?? '').trim().split(/\r?\n/).slice(0, 4).join(' | ') || 'no diagnostic output';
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
    if (workload === 'json') {
      const flags = spawnSync('pkg-config', ['--cflags', '--libs', 'json-glib-1.0'], { encoding: 'utf8', timeout: 5000, env: offlineEnv });
      if (flags.status === 0 && !flags.error) {
        const jsonFlags = flags.stdout.trim().split(/\s+/).filter(Boolean);
        add({ suffix: 'C / GCC · JSON-GLib', command: 'gcc', compileArgs: ['-O2', sourcePath, '-o', artifact, ...jsonFlags], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
      } else {
        return [{ workload, relativePath, display, unavailable: 'system json-glib development files are not installed; offline mode prevented adding a dependency' }];
      }
    } else if (workload === 'bigint') {
      const sourceDir = path.join(root, 'parse', 'deps', 'dandclark-bigint');
      const librarySource = path.join(sourceDir, 'BigInt.c');
      const tccLibrarySource = path.join(sourceDir, 'BigInt_tcc.c');
      const libraryRevision = 'dandclark/BigInt a8211dd';
      add({ suffix: 'C / GCC', compilerLabel: `${installed.get('gcc')} · ${libraryRevision}`, command: 'gcc', compileArgs: ['-O2', sourcePath, librarySource, '-o', artifact], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
      add({ suffix: 'C / TCC', compilerLabel: `${installed.get('tcc')} · ${libraryRevision} compatibility wrapper`, command: 'tcc', compileArgs: [sourcePath, tccLibrarySource, '-o', `${artifact}-tcc`], runCommand: `${artifact}-tcc`, runArgs: [], binary: `${artifact}-tcc`, cwd: directory });
    } else {
      add({ suffix: 'C / GCC', command: 'gcc', compileArgs: ['-O2', sourcePath, '-o', artifact], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
      add({ suffix: 'C / TCC', command: 'tcc', compileArgs: [sourcePath, '-o', `${artifact}-tcc`], runCommand: `${artifact}-tcc`, runArgs: [], binary: `${artifact}-tcc`, cwd: directory });
    }
  } else if (extension === '.cpp' || extension === '.cc') {
    const libraries = workload === 'json' ? ['-lboost_json'] : [];
    add({ suffix: 'C++ / GCC', command: 'g++', compileArgs: ['-O2', sourcePath, '-o', artifact, ...libraries], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
  } else if (extension === '.cs' || extension === '.vb') {
    const projectDir = `${artifact}-project`;
    const outputDir = `${artifact}-output`;
    const assembly = path.join(outputDir, 'PrimeBench.dll');
    const language = extension === '.cs' ? 'C#' : 'Visual Basic';
    const label = extension === '.cs' && workload === 'assoc' ? 'C# · built-in map'
      : extension === '.cs' && workload === 'num-comb' ? 'C# · comb sort'
        : undefined;
    add({
      suffix: language,
      ...(label ? { label } : {}),
      command: 'dotnet',
      dotnetProject: { sourcePath, projectDir, outputDir, assembly, sdkVersion: dotnetSdkVersion, language },
      runEnv: { DOTNET_GCHeapHardLimit: workload === 'assoc' ? '0x200000000' : '0x40000000', DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_SKIP_FIRST_TIME_EXPERIENCE: '1', DOTNET_NOLOGO: '1' },
      runCommand: 'dotnet',
      runArgs: [assembly],
      binary: assembly,
      cwd: ['json', 'parse', 'bigint'].includes(workload) ? directory : projectDir,
    });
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
    const runtimes = [
      { command: 'bun', suffix: 'JavaScript / Bun', runArgs: [sourcePath] },
      { command: 'node', suffix: 'JavaScript / Node.js', runArgs: [sourcePath] },
      {
        command: 'deno', suffix: 'JavaScript / Deno',
        runArgs: ['run', '--quiet', '--v8-flags=--max-old-space-size=8192', `--allow-read=${path.resolve(directory)}`, sourcePath],
        addressSpaceLimitBytes: 256 * 1024 ** 3,
      },
    ];
    for (const runtime of runtimes) {
      if (installed.get(runtime.command)) add({ suffix: runtime.suffix, command: runtime.command, runCommand: runtime.command, runArgs: runtime.runArgs, cwd: directory, addressSpaceLimitBytes: runtime.addressSpaceLimitBytes });
    }
  } else if (extension === '.lua') {
    if (workload === 'bigint') {
      const luajitPkgConfig = spawnSync('pkg-config', ['--cflags', '--libs', 'luajit'], { encoding: 'utf8', timeout: 5000, env: offlineEnv });
      const sourceDir = path.join(root, 'parse', 'deps', 'lua-bigint');
      const moduleFile = path.join(tmpRoot, 'bigint.so');
      const compilerLabel = `${installed.get('luajit') ?? 'LuaJIT unavailable'} · lua-bigint 0632e56 · ${installed.get('g++') ?? 'g++ unavailable'}`;
      if (luajitPkgConfig.status !== 0 || luajitPkgConfig.error || !luajitPkgConfig.stdout.trim()) {
        add({ suffix: 'Lua / LuaJIT', compilerLabel, command: 'g++', unavailableReason: 'LuaJIT development headers and pkg-config metadata are not installed' });
      } else {
        const luajitFlags = luajitPkgConfig.stdout.trim().split(/\s+/).filter(Boolean);
        add({
          suffix: 'Lua / LuaJIT',
          compilerLabel,
          command: 'g++',
          requiredCommands: ['luajit'],
          compileArgs: [
            '-O2', '-std=c++11', '-fPIC', '-shared',
            '-x', 'c', path.join(sourceDir, 'mainlib.c'),
            '-x', 'c++', path.join(sourceDir, 'BigInt.cpp'), path.join(sourceDir, 'bigint-glue.cpp'),
            '-o', moduleFile,
            ...luajitFlags,
          ],
          compileCacheKey: 'bigint:luajit:lua-bigint:0632e56a',
          runCommand: 'luajit',
          runArgs: [sourcePath],
          runEnv: { LUA_CPATH: `${path.join(tmpRoot, '?.so')};;` },
          binary: moduleFile,
          cwd: directory,
        });
      }
    } else {
      add({ suffix: 'Lua / LuaJIT', command: 'luajit', runCommand: 'luajit', runArgs: [sourcePath], cwd: directory });
    }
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
  } else if (extension === '.blood') {
    add({ suffix: 'Blood', command: 'blood', compileArgs: ['--db', path.join(tmpRoot, 'blood-db'), 'build', '-o', artifact, '--release', '--opt=3'], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
  } else if (extension === '.rs') {
    if (workload === 'json' && fs.existsSync(path.join(directory, 'Cargo.toml'))) {
      const targetDir = `${artifact}-target`;
      const rustBinary = path.join(targetDir, 'release', 'json_bench');
      add({ suffix: 'Rust', command: 'cargo', compileArgs: ['build', '--offline', '--release', '--manifest-path', path.join(directory, 'Cargo.toml'), '--target-dir', targetDir], compileEnv: { CARGO_NET_OFFLINE: 'true' }, compileCacheKey: 'json:rust', runCommand: rustBinary, runArgs: [], binary: rustBinary, cwd: directory });
    } else {
      add({ suffix: 'Rust', command: 'rustc', compileArgs: ['-O', sourcePath, '-o', artifact], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
    }
  } else if (extension === '.zig') {
    add({ suffix: 'Zig', command: 'zig', compileArgs: ['build-exe', '-Ofast', '-lc', sourcePath, `-femit-bin=${artifact}`], runCommand: artifact, runArgs: [], binary: artifact, cwd: directory });
  }

  if (workload !== 'json') return plans;
  const jsonPlans = [];
  for (const plan of plans) {
    const modes = extension === '.c' ? ['record'] : ['map', 'record'];
    for (const jsonMode of modes) {
      const modeName = jsonMode === 'map' ? 'dynamic map' : 'typed record';
      const compileCacheKey = plan.compileArgs ? `json:${plan.relativePath}:${plan.suffix}` : undefined;
      jsonPlans.push({
        ...plan,
        label: `${plan.suffix} · JSON ${modeName}`,
        jsonMode,
        compileCacheKey,
        runArgs: [...plan.runArgs, jsonMode],
      });
    }
  }
  return jsonPlans;
}

function collectSources(workload) {
  const parseWorkload = workload === 'parse' || workload === 'bigint';
  const directory = path.join(root, parseWorkload ? 'parse' : workload);
  if (!fs.existsSync(directory)) return [];
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isFile() && entry.name !== 'package.blood' && sourceExtensions.has(path.extname(entry.name).toLowerCase())) {
      if (parseWorkload && !entry.name.startsWith(workload === 'parse' ? 'convert.' : 'bigint.')) continue;
      if (workload === 'assoc' && entry.name === 'judy-findbug.cpp') continue;
      found.push({ absolute: path.join(directory, entry.name), relative: `${parseWorkload ? 'parse' : workload}/${entry.name}` });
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
  if (plan.label) return normalizeResultLabel(plan.workload, plan.label);
  const sourceStem = path.basename(plan.relativePath, path.extname(plan.relativePath));
  if (plan.workload === 'prime') {
    const variant = ['prime-segmented', 'prime_segmented'].includes(sourceStem) ? 'prime (segmented sieve)' : 'prime';
    return `${plan.suffix} · ${variant}`;
  }
  if (plan.sourcePath.endsWith('.goose')) {
    const gooseLabels = { parse: 'convert', bigint: 'bigint', 'num-comb': 'comb sort', 'str-comb': 'scomb' };
    return normalizeResultLabel(plan.workload, `Goose · ${gooseLabels[plan.workload] ?? workloadInfo[plan.workload]?.title ?? plan.workload}`);
  }
  if (plan.workload === 'prime' && ['prime-segmented', 'prime_segmented'].includes(sourceStem)) return `${plan.suffix} · prime (segmented sieve)`;
  const extra = plan.workload === 'sort' ? ` (N=${readSortInput(plan.sourcePath)})` : '';
  return `${plan.suffix} · ${labels[sourceStem] ?? plan.display}${extra}`;
}

function normalizeResultLabel(workload, label) {
  if (workload === 'assoc' && label === 'C# · Program') return 'C# · built-in map';
  if (workload === 'num-comb' && label === 'C# · Program · comb sort') return 'C# · comb sort';
  if (workload === 'prime') {
    if (label.endsWith(' · prime (trial division)')) return `${label.slice(0, -'prime (trial division)'.length)}prime`;
    if (label.endsWith(' · Prime generation (segmented sieve)')) return `${label.slice(0, -'Prime generation (segmented sieve)'.length)}prime (segmented sieve)`;
  }
  if (!label.startsWith('Goose')) return label;
  const replacements = {
    parse: { 'Integer and floating-point conversion': 'convert', 'integer and floating-point conversion': 'convert' },
    bigint: { 'Big integer arithmetic': 'bigint' },
    'num-comb': { 'Numeric comb sort': 'comb sort' },
    'str-comb': { 'String comb sort': 'scomb' },
    prime: { 'Prime generation (segmented sieve)': 'prime (segmented sieve)' },
  }[workload] ?? {};
  for (const [suffix, replacement] of Object.entries(replacements)) {
    if (label.endsWith(` · ${suffix}`)) return `${label.slice(0, -suffix.length)}${replacement}`;
  }
  return label;
}

function chartLabel(row) {
  let label = row.label;
  if (row.workload === 'sort') return label.replace(/\s*\(N=[^)]+\)$/, '');
  if (row.workload === 'assoc-small') label = label.replaceAll(' (small)', '');
  if (row.workload === 'assoc' || row.workload === 'assoc-small') {
    return label.replace(/ · Associative map$/, '');
  }
  const suffixes = {
    parse: [' · convert'],
    bigint: [' · bigint'],
    'num-comb': [' · comb sort'],
    'str-comb': [' · scomb'],
    prime: [' · Prime generation (segmented sieve)', ' · prime (segmented sieve)', ' · prime (trial division)', ' · prime'],
    json: [' · JSON dynamic map', ' · JSON typed record'],
  }[row.workload] ?? [];
  for (const suffix of suffixes) {
    if (label.endsWith(suffix)) return label.slice(0, -suffix.length);
  }
  return label;
}

function tableLabel(row) {
  return chartLabel(row);
}

function toolchainDisplayForLabel(label) {
  if (label === 'Goose · JIT' || label.startsWith('Goose · JIT · ')) return 'Goose JIT';
  if (label === 'Goose' || label.startsWith('Goose · ')) return 'Goose';
  return label.split(' · ', 1)[0];
}

function toolchainIdForDisplay(display) {
  const ids = {
    'C / GCC': 'gcc', 'C / TCC': 'tcc', 'C++ / GCC': 'g++',
    'JavaScript / Bun': 'bun', 'JavaScript / Node.js': 'node', 'JavaScript / Deno': 'deno',
    'Python / CPython': 'python3', 'Python / PyPy': 'pypy', 'Lua / LuaJIT': 'luajit',
    'Goose': 'goose', 'Goose JIT': 'goose', 'Visual Basic': 'dotnet', 'C#': 'dotnet',
    'Rust': 'rustc', 'Java': 'javac', 'Go': 'go', 'V': 'v', 'Zig': 'zig', 'Nim': 'nim',
    'Crystal': 'crystal', 'Dart': 'dart', 'Blood': 'blood', 'Ruby': 'ruby', 'PHP': 'php', 'Julia': 'julia',
  };
  return ids[display] ?? display.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function resultGroup(workload, label, fallback = '') {
  if (fallback) return fallback;
  if (workload === 'sort') {
    const count = label.match(/\(N=([^)]+)\)$/)?.[1];
    return count ? `N=${count}` : '';
  }
  if (workload === 'prime') {
    return label.includes('(segmented sieve)')
      ? primeGroups.find((group) => group.key === 'segmented').heading.slice('#### '.length)
      : primeGroups.find((group) => group.key === 'division').heading.slice('#### '.length);
  }
  if (workload === 'json') {
    return label.endsWith('JSON typed record') ? 'Typed record' : 'Dynamic map';
  }
  return '';
}

function toolchainIdForPlan(plan) {
  return plan.toolchainId ?? toolchainIdForDisplay(toolchainDisplayForLabel(resultLabel(plan)));
}

function compilerVersionForPlan(plan) {
  if (plan.compilerLabel) return plan.compilerLabel;
  return installed.get(plan.command) ?? undefined;
}

function commandIsInstalled(command) {
  if (!path.isAbsolute(command)) return Boolean(installed.get(command));
  try {
    fs.accessSync(command, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function restoreTableLabel(workload, label, sectionGroup) {
  const append = (suffix) => label.endsWith(suffix) ? label : `${label}${suffix}`;
  if (workload === 'assoc' || workload === 'assoc-small') {
    const small = workload === 'assoc-small' ? ' (small)' : '';
    if (label === 'Goose') return `Goose · Associative map${small}`;
    if (label === 'Goose · JIT') return `Goose · JIT · Associative map${small}`;
    if (workload === 'assoc-small' && label.startsWith('Goose · ')) return append(' (small)');
    return label;
  }
  if (workload === 'sort') {
    const count = sectionGroup.match(/^N=(.+)$/)?.[1];
    return count ? append(` (N=${count})`) : label;
  }
  if (workload === 'json') {
    const suffix = sectionGroup === 'Dynamic map' ? ' · JSON dynamic map' : sectionGroup === 'Typed record' ? ' · JSON typed record' : '';
    return suffix ? append(suffix) : label;
  }
  if (workload === 'prime') {
    if (sectionGroup.startsWith('Segmented sieve')) {
      const normalized = normalizeResultLabel(workload, label);
      return normalized.endsWith(' · prime (segmented sieve)') ? normalized : `${normalized} · prime (segmented sieve)`;
    }
    if (sectionGroup.startsWith('Trial division')) {
      const normalized = normalizeResultLabel(workload, label);
      return normalized.endsWith(' · prime') ? normalized : `${normalized} · prime`;
    }
    return label;
  }
  const suffix = {
    parse: ' · convert',
    bigint: ' · bigint',
    'num-comb': ' · comb sort',
    'str-comb': ' · scomb',
  }[workload];
  return suffix ? append(suffix) : label;
}

function readSortInput(sourcePath) {
  const text = fs.readFileSync(sourcePath, 'utf8');
  const input = text.match(/\bN(?:\s*:\s*[\w<>]+)?\s*=\s*([\d_]+)/)?.[1];
  return input ? Number(input.replaceAll('_', '')).toLocaleString('en-US') : '?';
}

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return { median: sorted[Math.floor(sorted.length / 2)], min: sorted[0], max: sorted.at(-1) };
}

function isTerminalSkip(item) {
  return /exceeded the \d+-(?:second|minute) (?:sample )?limit|completed in under 5 ms; omitted as an incomplete or no-op workload/.test(item.reason);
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

function outputCheck(workload, stdout, expected, plan = undefined) {
  if (workload === 'json') {
    const match = /^kind=(map|record) records=(\d+) rounds=(\d+) operations=(\d+) json_bytes=(\d+) verified=(\d+)\n$/.exec(stdout);
    const records = fs.readFileSync(path.join(root, 'json/data/records.tsv'), 'utf8').trimEnd().split(/\r?\n/).length;
    const rounds = Number(fs.readFileSync(path.join(root, 'json/data/manifest.txt'), 'utf8').match(/^rounds=(\d+)$/m)?.[1]);
    if (!match || match[1] !== plan?.jsonMode || Number(match[2]) !== records || Number(match[3]) !== rounds || Number(match[4]) !== records * rounds ||
        Number(match[5]) <= 0 || Number(match[6]) !== records * rounds * 2) {
      throw new Error('JSON output summary or verification counts are invalid');
    }
    return;
  }
  if (expected !== undefined && stdout !== expected) {
    throw new Error(`output differs from the Go baseline; expected ${JSON.stringify(expected.slice(0, 200))}, got ${JSON.stringify(stdout.slice(0, 200))}`);
  }
  if (['num-comb', 'sort', 'str-comb'].includes(workload) && stdout.includes('!')) throw new Error('program reported an unsorted result');
  if (workload === 'prime') {
    const checkpoints = stdout.trim().split(/\r?\n/);
    const target = primeTargetForPlan(plan);
    const expected = expectedPrimeCheckpoints.get(target);
    if (checkpoints.length !== expected.length || !checkpoints.every((line) => /^\d+$/.test(line)) ||
        checkpoints.some((line, index) => line !== expected[index])) {
      throw new Error(`prime workload must emit the exact expected checkpoint primes through ${target}`);
    }
  }
}

const expectedPrimeCheckpoints = new Map([
  [PRIME_TARGET, calculatePrimeCheckpoints(PRIME_TARGET)],
  [SEGMENTED_PRIME_TARGET, calculatePrimeCheckpoints(SEGMENTED_PRIME_TARGET)],
]);

function primeTargetForPlan(plan) {
  return /^prime\/prime[-_]segmented\./.test(plan?.relativePath ?? '') ? SEGMENTED_PRIME_TARGET : PRIME_TARGET;
}

function expectedWorkloadOutput(workload, plan = undefined) {
  if (workload === 'json') {
    if (!['map', 'record'].includes(plan?.jsonMode)) throw new Error('JSON plan is missing its map or record mode');
    return undefined;
  }
  if (workload === 'parse') {
    const rows = fs.readFileSync(path.join(root, 'parse/data/conversions.tsv'), 'utf8').trim().split(/\r?\n/);
    let i32Chars = 0, i64Chars = 0, f32Chars = 0, f64Chars = 0;
    let i32Sum = 0, i64Sum = 0n, floatScaledSum = 0;
    for (const line of rows) {
      const [small, wide, scaledText] = line.split('\t');
      const scaled = Number(scaledText);
      i32Chars += small.length;
      i64Chars += wide.length;
      const floatText = `${Math.floor(scaled / 100000)}.${String(scaled % 100000).padStart(5, '0')}`;
      f32Chars += floatText.length;
      f64Chars += floatText.length;
      i32Sum += Number(small);
      i64Sum += BigInt(wide);
      floatScaledSum += scaled;
    }
    return `i32_chars=${i32Chars} i32_sum=${i32Sum} i64_chars=${i64Chars} i64_sum=${i64Sum} f32_chars=${f32Chars} f32_scaled_sum=${floatScaledSum} f64_chars=${f64Chars} f64_scaled_sum=${floatScaledSum}\n`;
  }
  if (workload === 'bigint') {
    const rows = fs.readFileSync(path.join(root, 'parse/data/bigint.tsv'), 'utf8').trim().split(/\r?\n/);
    const modulus = 1000000007n;
    let rowIndex = 0;
    const output = bigintGroups.map(({ bits, pairs }) => {
      const sums = [0n, 0n, 0n, 0n];
      for (let pair = 0; pair < pairs; pair += 1) {
        const fields = rows[rowIndex++]?.split('\t') ?? [];
        if (fields.length !== 2) throw new Error(`bad BigInt fixture row ${rowIndex}`);
        const left = BigInt(fields[0]);
        const right = BigInt(fields[1]);
        if (left.toString(2).length !== bits || right.toString(2).length !== bits || right === 0n) {
          throw new Error(`BigInt fixture row ${rowIndex} is not a nonzero ${bits}-bit pair`);
        }
        const quotient = left / right;
        const remainder = left % right;
        if (quotient * right + remainder !== left || remainder >= right) {
          throw new Error(`BigInt oracle division check failed at row ${rowIndex}`);
        }
        const values = [left + right, left * right, quotient, remainder];
        for (let index = 0; index < values.length; index += 1) sums[index] = (sums[index] + values[index] % modulus) % modulus;
      }
      for (let index = 0; index < sums.length; index += 1) {
        sums[index] = (sums[index] * BigInt(bigintRepetitions)) % modulus;
      }
      return `bits=${bits} add=${sums[0]} mul=${sums[1]} div=${sums[2]} rem=${sums[3]}`;
    });
    if (rowIndex !== rows.length) throw new Error(`BigInt fixture has ${rows.length} rows; expected ${rowIndex}`);
    return `${output.join('\n')}\n`;
  }
  return undefined;
}

async function measure(plan, expected = undefined) {
  const compilerVersion = compilerVersionForPlan(plan);
  if (plan.unavailableReason) {
    recordSkip(noteForPlan(plan, plan.unavailableReason));
    return null;
  }
  const missingCommand = [plan.command, ...(plan.requiredCommands ?? [])].find((command) => !commandIsInstalled(command));
  if (!compilerVersion || missingCommand) {
    const unavailable = missingCommand ?? plan.command;
    recordSkip(noteForPlan(plan, unavailable === 'dotnet' ? '.NET 11 SDK is not installed' : `${unavailable} is not installed`));
    return null;
  }
  const safetyReason = plan.sourcePath ? safeSource(plan.sourcePath) : null;
  if (safetyReason) {
    recordSkip(noteForPlan(plan, safetyReason));
    return null;
  }
    const addressSpaceGiB = (plan.addressSpaceLimitBytes ?? addressSpaceLimitBytes) / 1024 ** 3;
    process.stdout.write(`Running ${plan.workload}: ${resultLabel(plan)} (address-space limit ${addressSpaceGiB} GiB)\n`);
  try {
    if (plan.classDir) fs.mkdirSync(plan.classDir, { recursive: true });
    let compileSeconds = null;
    if (plan.dotnetProject) {
      const { sourcePath, projectDir, outputDir, sdkVersion, language } = plan.dotnetProject;
      const configFile = path.join(projectDir, 'NuGet.Config');
      const xmlPath = sourcePath.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(path.join(projectDir, 'global.json'), JSON.stringify({ sdk: { version: sdkVersion, rollForward: 'disable' } }));
      fs.writeFileSync(configFile, '<configuration><packageSources><clear /></packageSources></configuration>');
      const projectExtension = language === 'C#' ? 'csproj' : 'vbproj';
      const generatedProject = path.join(projectDir, `PrimeBench.${projectExtension}`);
      const languageProperties = language === 'C#' ? '<ImplicitUsings>disable</ImplicitUsings>' : '<RootNamespace></RootNamespace>';
      fs.writeFileSync(generatedProject, `<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net11.0</TargetFramework><AssemblyName>PrimeBench</AssemblyName><EnableDefaultCompileItems>false</EnableDefaultCompileItems><NuGetAudit>false</NuGetAudit>${languageProperties}</PropertyGroup><ItemGroup><Compile Include="${xmlPath}" /></ItemGroup></Project>`);
      const dotnetEnv = { ...offlineEnv, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_SKIP_FIRST_TIME_EXPERIENCE: '1', DOTNET_NOLOGO: '1', DOTNET_GCHeapHardLimit: '0x40000000', DOTNET_CLI_HOME: projectDir, NUGET_PACKAGES: path.join(projectDir, '.nuget') };
      const cachedCompile = plan.compileCacheKey && compiledArtifacts.has(plan.compileCacheKey);
      if (!cachedCompile) {
        const compileStarted = performance.now();
        commandResult('dotnet', ['restore', generatedProject, '--configfile', configFile, '--ignore-failed-sources', '--verbosity', 'quiet'], projectDir, { env: dotnetEnv });
        commandResult('dotnet', ['build', generatedProject, '--configuration', 'Release', '--no-restore', '--output', outputDir, '--nologo', '--verbosity', 'quiet', '--disable-build-servers'], projectDir, { env: dotnetEnv });
        compileSeconds = (performance.now() - compileStarted) / 1000;
        if (plan.compileCacheKey) compiledArtifacts.add(plan.compileCacheKey);
      }
    } else if (plan.compileArgs) {
      const cachedCompile = plan.compileCacheKey && compiledArtifacts.has(plan.compileCacheKey);
      if (!cachedCompile) {
        const compileStarted = performance.now();
        commandResult(plan.compileCommand ?? plan.command, plan.compileArgs, plan.cwd, plan.compileEnv ? { env: { ...offlineEnv, ...plan.compileEnv } } : {});
        compileSeconds = (performance.now() - compileStarted) / 1000;
        if (plan.compileCacheKey) compiledArtifacts.add(plan.compileCacheKey);
      }
    }
    let byteSize = plan.binary ? directorySize(plan.binary) : plan.classDir ? directorySize(plan.classDir) : null;
    const times = [];
    const cpus = [];
    const memories = [];
    let firstOutput;
    for (let repetition = 1; repetition <= repetitions; repetition += 1) {
      const measured = spawnSync(limitCommand, [
        `--as=${plan.addressSpaceLimitBytes ?? addressSpaceLimitBytes}`, '--core=0', '--',
        '/usr/bin/time', '-f', 'CPU: %Us\tReal: %es\tRAM: %MKB',
        '/usr/bin/timeout', '--signal=TERM', '--kill-after=5s', `${sampleTimeoutMs / 1000}s`,
        plan.runCommand, ...plan.runArgs,
      ], {
        cwd: plan.cwd,
        env: { ...offlineEnv, ...(plan.runEnv ?? {}) },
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
      outputCheck(plan.workload, stdout, expected, plan);
      const peakMemoryMiB = Number(timing[3]) / 1024;
      if (peakMemoryMiB > 32 * 1024) throw new Error(`peak RSS ${peakMemoryMiB.toFixed(2)} MiB exceeded the 32 GiB memory ceiling`);
      if (firstOutput === undefined) firstOutput = stdout;
      times.push(Number(timing[2]));
      cpus.push(Number(timing[1]));
      memories.push(peakMemoryMiB);
    }
    const duration = summarize(times);
    if (duration.median < 0.005) {
      recordSkip(noteForPlan(plan, 'completed in under 5 ms; omitted as an incomplete or no-op workload'));
      process.stdout.write('  SKIPPED: completed in under 5 ms; not a meaningful full-workload run\n');
      return null;
    }
    const row = {
      workload: plan.workload,
      label: resultLabel(plan),
      group: resultGroup(plan.workload, resultLabel(plan)),
      toolchain: toolchainDisplayForLabel(resultLabel(plan)),
      toolchainId: toolchainIdForPlan(plan),
      compiler: compilerVersion,
      measuredOn: new Date().toISOString().slice(0, 10),
      hostCpu: os.cpus()[0]?.model?.trim() ?? 'unknown CPU',
      compileSeconds,
      duration,
      cpu: summarize(cpus),
      memoryMiB: summarize(memories),
      binaryKiB: byteSize === null ? null : Math.ceil(byteSize / 1024),
      source: plan.relativePath,
      firstOutput,
    };
    results.push(row);
    measuredThisRun.push(row);
    if (plan.relativePath === 'assoc/map.go' || plan.relativePath === 'assoc-small/map.go') baselineOutput.set(plan.workload, firstOutput);
    process.stdout.write(`  real ${row.duration.median.toFixed(3)}s; RAM ${row.memoryMiB.median.toFixed(2)}MiB; compile ${row.compileSeconds === null ? '—' : `${row.compileSeconds.toFixed(3)}s`}; size ${row.binaryKiB === null ? '—' : `${row.binaryKiB} KiB`}\n`);
    return row;
  } catch (error) {
    const detail = error.message;
    if (/module lookup disabled by GOPROXY=off/.test(detail)) {
      recordSkip(noteForPlan(plan, 'pinned Go module not cached; offline mode blocked the download'));
      process.stdout.write(`  SKIPPED: pinned Go module is not cached; no download attempted\n`);
    } else if (/Command exited with non-zero status 124|ETIMEDOUT/.test(detail)) {
      const reason = `exceeded the ${sampleTimeoutMs / 1000}-second sample limit`;
      recordSkip(noteForPlan(plan, reason));
      process.stdout.write(`  SKIPPED: ${reason}\n`);
    } else {
      failed.push(noteForPlan(plan, detail, 'failed'));
      process.stdout.write(`  FAILED: ${detail}\n`);
    }
    return null;
  }
}

function goosePlans(goosePath) {
  const gcc = installed.get('gcc') ?? 'GCC unavailable';
  const standardPlans = [
    { workload: 'assoc', relativePath: 'assoc/assoc.goose', suffix: 'Goose · associative map', sourcePath: path.join(root, 'assoc/assoc.goose'), command: goosePath, compilerLabel: `Goose v2026.4 + ${gcc}`, compileArgs: ['build', '--stack-reserve', '4G', '-o', makeOutputPath('assoc', 'goose'), 'assoc/assoc.goose'], binary: makeOutputPath('assoc', 'goose'), runCommand: makeOutputPath('assoc', 'goose'), runArgs: [], cwd: root },
    { workload: 'assoc-small', relativePath: 'assoc-small/assoc.goose', suffix: 'Goose · associative map', sourcePath: path.join(root, 'assoc-small/assoc.goose'), command: goosePath, compilerLabel: `Goose v2026.4 + ${gcc}`, compileArgs: ['build', '-o', makeOutputPath('assoc-small', 'goose'), 'assoc-small/assoc.goose'], binary: makeOutputPath('assoc-small', 'goose'), runCommand: makeOutputPath('assoc-small', 'goose'), runArgs: [], cwd: root },
    ...['num-comb', 'str-comb'].map((workload) => ({
      workload,
      relativePath: `${workload}/${workload}.goose`,
      suffix: 'Goose',
      sourcePath: path.join(root, workload, `${workload}.goose`),
      command: goosePath,
      compilerLabel: `Goose v2026.4 + ${gcc}`,
      compileArgs: ['build', '-o', makeOutputPath(workload, 'goose'), `${workload}/${workload}.goose`],
      binary: makeOutputPath(workload, 'goose'),
      runCommand: makeOutputPath(workload, 'goose'),
      runArgs: [],
      cwd: root,
    })),
    ...(fs.existsSync(path.join(root, 'prime/prime-division.goose')) ? [{
      workload: 'prime',
      relativePath: 'prime/prime-division.goose',
      label: 'Goose · prime (trial division)',
      suffix: 'Goose',
      sourcePath: path.join(root, 'prime/prime-division.goose'),
      command: goosePath,
      compilerLabel: `Goose v2026.4 + ${gcc}`,
      compileArgs: ['build', '-o', makeOutputPath('prime', 'goose-division'), 'prime/prime-division.goose'],
      binary: makeOutputPath('prime', 'goose-division'),
      runCommand: makeOutputPath('prime', 'goose-division'),
      runArgs: [],
      cwd: root,
    }] : []),
    ...(fs.existsSync(path.join(root, 'prime/prime-segmented.goose')) ? [{
      workload: 'prime',
      relativePath: 'prime/prime-segmented.goose',
      label: 'Goose · prime (segmented sieve)',
      suffix: 'Goose',
      sourcePath: path.join(root, 'prime/prime-segmented.goose'),
      command: goosePath,
      compilerLabel: `Goose v2026.4 + ${gcc}`,
      compileArgs: ['build', '-o', makeOutputPath('prime', 'goose-segmented'), 'prime/prime-segmented.goose'],
      binary: makeOutputPath('prime', 'goose-segmented'),
      runCommand: makeOutputPath('prime', 'goose-segmented'),
      runArgs: [],
      cwd: root,
    }] : []),
    ...['parse', 'bigint'].filter((workload) => fs.existsSync(path.join(root, 'parse', `${workload === 'parse' ? 'convert' : 'bigint'}.goose`))).map((workload) => ({
      workload,
      label: `Goose · ${workloadInfo[workload].title}`,
      relativePath: `parse/${workload === 'parse' ? 'convert' : 'bigint'}.goose`,
      sourcePath: path.join(root, 'parse', `${workload === 'parse' ? 'convert' : 'bigint'}.goose`),
      command: goosePath,
      compilerLabel: `Goose v2026.4 + ${gcc}`,
      compileArgs: ['build', '-o', makeOutputPath(workload, 'goose'), `parse/${workload === 'parse' ? 'convert' : 'bigint'}.goose`],
      binary: makeOutputPath(workload, 'goose'),
      runCommand: makeOutputPath(workload, 'goose'),
      runArgs: [],
      cwd: root,
    })),
  ];
  const hatTriePlans = ['assoc', 'assoc-small'].map((workload) => ({
    workload,
    relativePath: 'assoc/assoc-hat-trie.goose',
    label: workload === 'assoc' ? 'Goose · HAT-trie' : 'Goose · HAT-trie (small)',
    suffix: 'Goose · HAT-trie',
    sourcePath: path.join(root, 'assoc/assoc-hat-trie.goose'),
    command: goosePath,
    compilerLabel: `Goose v2026.4 + ${gcc}`,
    compileArgs: ['build', '--stack-reserve', '4G', '-o', makeOutputPath(workload, 'goose-hat-trie'), 'assoc/assoc-hat-trie.goose'],
    binary: makeOutputPath(workload, 'goose-hat-trie'),
    runCommand: makeOutputPath(workload, 'goose-hat-trie'),
    runArgs: workload === 'assoc-small' ? ['small'] : [],
    cwd: root,
  }));
  const cedarTriePlans = ['assoc', 'assoc-small'].map((workload) => ({
    workload,
    relativePath: 'assoc/assoc-cedar-trie.goose',
    label: workload === 'assoc' ? 'Goose · Cedar trie' : 'Goose · Cedar trie (small)',
    suffix: 'Goose · Cedar trie',
    sourcePath: path.join(root, 'assoc/assoc-cedar-trie.goose'),
    command: goosePath,
    compilerLabel: `Goose v2026.4 + ${gcc}`,
    compileArgs: ['build', '--stack-reserve', '4G', '-o', makeOutputPath(workload, 'goose-cedar-trie'), 'assoc/assoc-cedar-trie.goose'],
    binary: makeOutputPath(workload, 'goose-cedar-trie'),
    runCommand: makeOutputPath(workload, 'goose-cedar-trie'),
    runArgs: workload === 'assoc-small' ? ['small'] : [],
    cwd: root,
  }));
  const swissPlans = ['assoc', 'assoc-small'].map((workload) => ({
    workload,
    relativePath: 'assoc/assoc-swiss.goose',
    label: workload === 'assoc' ? 'Goose · Swiss table' : 'Goose · Swiss table (small)',
    suffix: 'Goose · Swiss table',
    sourcePath: path.join(root, 'assoc/assoc-swiss.goose'),
    command: goosePath,
    compilerLabel: `Goose v2026.4 + ${gcc}`,
    compileArgs: ['build', '-o', makeOutputPath(workload, 'goose-swiss'), 'assoc/assoc-swiss.goose'],
    binary: makeOutputPath(workload, 'goose-swiss'),
    runCommand: makeOutputPath(workload, 'goose-swiss'),
    runArgs: workload === 'assoc-small' ? ['small'] : [],
    cwd: root,
  }));
  const haxmapPlans = ['assoc', 'assoc-small'].map((workload) => ({
    workload,
    relativePath: 'assoc/assoc-haxmap.goose',
    label: workload === 'assoc' ? 'Goose · haxmap' : 'Goose · haxmap (small)',
    suffix: 'Goose · haxmap',
    sourcePath: path.join(root, 'assoc/assoc-haxmap.goose'),
    command: goosePath,
    compilerLabel: `Goose v2026.4 + ${gcc}`,
    compileArgs: ['build', '-o', makeOutputPath(workload, 'goose-haxmap'), 'assoc/assoc-haxmap.goose'],
    binary: makeOutputPath(workload, 'goose-haxmap'),
    runCommand: makeOutputPath(workload, 'goose-haxmap'),
    runArgs: workload === 'assoc-small' ? ['small'] : [],
    cwd: root,
  }));
  const judyPlans = ['assoc', 'assoc-small'].map((workload) => ({
    workload,
    relativePath: 'assoc/assoc-judy.goose',
    label: workload === 'assoc' ? 'Goose · Judy array' : 'Goose · Judy array (small)',
    suffix: 'Goose · Judy array',
    sourcePath: path.join(root, 'assoc/assoc-judy.goose'),
    command: goosePath,
    compilerLabel: `Goose v2026.4 + ${gcc}`,
    compileArgs: ['build', '-o', makeOutputPath(workload, 'goose-judy'), 'assoc/assoc-judy.goose'],
    binary: makeOutputPath(workload, 'goose-judy'),
    runCommand: makeOutputPath(workload, 'goose-judy'),
    runArgs: workload === 'assoc-small' ? ['small'] : [],
    cwd: root,
  }));
  const gooseSortPlans = sortAlgorithms.map((algorithm) => {
    const count = smallSortAlgorithms.has(algorithm) ? 200000 : 10000000;
    const binary = makeOutputPath('sort', `goose-${algorithm}`);
    return {
      workload: 'sort',
      relativePath: `sort/sort.goose:${algorithm}`,
      label: `Goose · ${labels[algorithm]} (N=${count.toLocaleString('en-US')})`,
      suffix: 'Goose sorting algorithm',
      sourcePath: path.join(root, 'sort/sort.goose'),
      command: goosePath,
      compilerLabel: `Goose v2026.4 + ${gcc}`,
      compileArgs: ['build', '--stack-reserve', '4G', '-o', binary, 'sort/sort.goose'],
      binary,
      runCommand: binary,
      runArgs: [algorithm],
      cwd: root,
    };
  });
  const gooseJSONPlans = fs.existsSync(path.join(root, 'json/benchmark.goose')) ? ['map', 'record'].map((jsonMode) => {
    const modeName = jsonMode === 'map' ? 'dynamic map' : 'typed record';
    const binary = makeOutputPath('json', 'goose');
    return {
      workload: 'json',
      relativePath: `json/benchmark.goose:${jsonMode}`,
      label: `Goose · JSON ${modeName}`,
      sourcePath: path.join(root, 'json/benchmark.goose'),
      command: goosePath,
      compilerLabel: `Goose v2026.4 + ${gcc}`,
      compileArgs: ['build', '-o', binary, 'json/benchmark.goose'],
      compileCacheKey: 'json:json/benchmark.goose:Goose',
      binary,
      runCommand: binary,
      runArgs: [jsonMode],
      jsonMode,
      cwd: root,
    };
  }) : [];
  return [...standardPlans, ...hatTriePlans, ...cedarTriePlans, ...swissPlans, ...haxmapPlans, ...judyPlans, ...gooseSortPlans, ...gooseJSONPlans];
}

function gooseJitPlans(goosePath) {
  return goosePlans(goosePath).map((plan) => {
    const label = resultLabel(plan);
    const variant = label.startsWith('Goose · ') ? label.slice('Goose · '.length) : label;
    const stackArgs = plan.compileArgs?.includes('--stack-reserve') ? ['--stack-reserve', '4G'] : [];
    const source = path.relative(root, plan.sourcePath).split(path.sep).join('/');
    return {
      ...plan,
      label: `Goose · JIT · ${variant}`,
      suffix: 'Goose JIT',
      compilerLabel: 'Goose v2026.4 --jit (TinyCC)',
      compileArgs: undefined,
      binary: undefined,
      jit: true,
      runCommand: goosePath,
      runArgs: [...stackArgs, '--jit', source, ...(plan.runArgs.length ? ['--', ...plan.runArgs] : [])],
      cwd: root,
    };
  });
}

function vSortPlans() {
  return sortAlgorithms.map((algorithm) => {
    const count = smallSortAlgorithms.has(algorithm) ? 200000 : 10000000;
    const binary = makeOutputPath('sort', `v-${algorithm}`);
    return {
      workload: 'sort',
      relativePath: `sort/sort.v:${algorithm}`,
      label: `V · ${labels[algorithm]} (N=${count.toLocaleString('en-US')})`,
      suffix: 'V sorting algorithm',
      sourcePath: path.join(root, 'sort/sort.v'),
      command: 'v',
      compilerLabel: installed.get('v') ?? 'V unavailable',
      compileArgs: ['-prod', '-o', binary, 'sort/sort.v'],
      binary,
      runCommand: binary,
      runArgs: [algorithm],
      cwd: root,
    };
  });
}

function zigSortPlans() {
  const binary = makeOutputPath('sort', 'zig-sorts');
  return sortAlgorithms.map((algorithm) => {
    const count = smallSortAlgorithms.has(algorithm) ? 200000 : 10000000;
    const sourcePath = path.join(root, 'sort/sort.zig');
    return {
      workload: 'sort',
      relativePath: `sort/sort.zig:${algorithm}`,
      label: `Zig · ${labels[algorithm]} (N=${count.toLocaleString('en-US')})`,
      suffix: 'Zig sorting algorithm',
      sourcePath,
      command: 'zig',
      compilerLabel: installed.get('zig') ?? 'Zig unavailable',
      compileArgs: ['build-exe', '-Ofast', '-lc', sourcePath, `-femit-bin=${binary}`],
      compileCacheKey: 'zig-sort-suite',
      binary,
      runCommand: binary,
      runArgs: [algorithm, String(count)],
      cwd: root,
    };
  });
}

function mainPlans() {
  const plans = [];
  for (const workload of Object.keys(workloadInfo)) {
    for (const source of collectSources(workload)) {
      if (workload === 'sort' && ['sort/sort.v', 'sort/sort.zig'].includes(source.relative)) continue;
      for (const plan of buildPlans(workload, source.absolute, source.relative)) plans.push(plan);
    }
  }
  if (fs.existsSync(path.join(root, 'sort/sort.v'))) plans.push(...vSortPlans());
  if (fs.existsSync(path.join(root, 'sort/sort.zig'))) plans.push(...zigSortPlans());
  return plans;
}

function formatRange(values, digits = 3) {
  return `${values.median.toFixed(digits)} (${values.min.toFixed(digits)}–${values.max.toFixed(digits)})`;
}

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function chartSvg(workload, rows, date, metric, titleOverride = undefined) {
  const title = titleOverride ?? workloadInfo[workload].title;
  const memoryChart = metric === 'memory';
  const metricTitle = memoryChart ? 'median peak RAM' : 'median real time';
  const metricValue = (row) => memoryChart ? row.memoryMiB.median : row.duration.median;
  const metricUnit = memoryChart ? 'MiB' : 's';
  const width = 1240;
  const rowHeight = 30;
  const top = 76;
  const height = top + rows.length * rowHeight + 62;
  const rowLabels = rows.map(chartLabel);
  const longestLabel = Math.max(...rowLabels.map((label) => label.length));
  const left = Math.min(460, Math.max(260, Math.ceil(longestLabel * 7.2) + 24));
  const chartWidth = width - left - 200;
  const right = left + chartWidth;
  const max = Math.max(...rows.map(metricValue));
  const rawStep = Math.max(max, 0) / 5 || 1;
  const stepMagnitude = 10 ** Math.floor(Math.log10(rawStep));
  const stepFraction = rawStep / stepMagnitude;
  const niceStep = stepFraction <= 1 ? 1
    : stepFraction <= 2 ? 2
      : stepFraction <= 2.5 ? 2.5
        : stepFraction <= 5 ? 5
          : 10;
  const tickStep = niceStep * stepMagnitude;
  const axisMaximum = Math.max(tickStep, Math.ceil(max / tickStep) * tickStep);
  const tickCount = Math.round(axisMaximum / tickStep);
  const stepText = tickStep.toFixed(12).replace(/0+$/, '').replace(/\.$/, '');
  const decimalPlaces = stepText.includes('.') ? stepText.length - stepText.indexOf('.') - 1 : 0;
  const formatTick = (value) => Number(value.toFixed(decimalPlaces)).toString();
  const ticks = [];
  for (let index = 0; index <= tickCount; index += 1) {
    const value = index * tickStep;
    const x = left + (value / axisMaximum) * chartWidth;
    ticks.push(`<line x1="${x}" y1="${top - 10}" x2="${x}" y2="${top + rows.length * rowHeight}" stroke="#d9e2ec" stroke-width="1"/><text x="${x}" y="${top + rows.length * rowHeight + 24}" text-anchor="middle" fill="#526173" font-size="13">${formatTick(value)} ${metricUnit}</text>`);
  }
  const bars = rows.map((row, index) => {
    const y = top + index * rowHeight;
    const value = metricValue(row);
    const barWidth = Math.max(2, (value / axisMaximum) * chartWidth);
    const color = implementationColor(row.label);
    const label = escapeHtml(rowLabels[index]);
    const valueLabel = `${value.toFixed(memoryChart ? 2 : 3)} ${metricUnit}`;
    return `<text x="${left - 14}" y="${y + 19}" text-anchor="end" fill="#243447" font-size="13">${label}</text><rect x="${left}" y="${y + 3}" width="${barWidth}" height="18" rx="4" fill="${color}"/><text x="${Math.min(right + 70, left + barWidth + 8)}" y="${y + 18}" fill="#243447" font-size="12">${valueLabel}</text>`;
  }).join('\n');
  const axisUnit = memoryChart ? 'MiB' : 'seconds';
  const comparativeText = memoryChart ? 'lower uses less memory' : 'lower is faster';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
<title id="title">${escapeHtml(title)} ${memoryChart ? 'memory' : 'runtime'} comparison</title><desc id="desc">${memoryChart ? 'Median peak resident memory' : 'Median real runtime'} over ${repetitions} runs. Horizontal axis uses a linear ${axisUnit} scale starting at zero. Measured ${date}.</desc>
<rect width="100%" height="100%" fill="#ffffff"/><text x="28" y="34" fill="#182333" font-family="sans-serif" font-size="23" font-weight="700">${escapeHtml(title)} · ${metricTitle}</text><text x="28" y="57" fill="#526173" font-family="sans-serif" font-size="13">${date} · ${axisUnit}, linear scale · ${comparativeText}</text>
${ticks.join('\n')}
${bars}
<text x="${left + chartWidth / 2}" y="${height - 12}" text-anchor="middle" fill="#526173" font-family="sans-serif" font-size="13">${memoryChart ? 'Peak RAM' : 'Real duration'} (${axisUnit}, linear scale)</text>
</svg>`;
}

function generateCharts(date, onlyWorkload = null) {
  fs.mkdirSync(chartsDir, { recursive: true });
  for (const workload of onlyWorkload ? [onlyWorkload] : Object.keys(workloadInfo)) {
    const rows = results.filter((row) => row.workload === workload);
    if (!rows.length) continue;
    const groups = workload === 'sort'
      ? sortGroups.map((group) => ({ ...group, rows: rows.filter((row) => row.group === group.heading.slice('#### '.length)) }))
      : workload === 'prime'
        ? primeGroups.map((group) => ({ ...group, rows: rows.filter((row) => row.group === group.heading.slice('#### '.length)) }))
      : workload === 'json'
        ? jsonGroups.map((group) => ({ ...group, rows: rows.filter((row) => row.group === group.heading.slice('#### '.length)) }))
        : [{ chart: workload, title: workloadInfo[workload].title, rows }];
    for (const group of groups) {
      if (!group.rows.length) continue;
      const byRuntime = [...group.rows].sort((a, b) => a.duration.median - b.duration.median);
      const byMemory = [...group.rows].sort((a, b) => a.memoryMiB.median - b.memoryMiB.median);
      fs.writeFileSync(path.join(chartsDir, `${group.chart}.svg`), chartSvg(workload, byRuntime, date, 'time', group.title));
      fs.writeFileSync(path.join(chartsDir, `${group.chart}-memory.svg`), chartSvg(workload, byMemory, date, 'memory', group.title));
    }
  }
}

function appendRowsTable(lines, rows) {
  lines.push(
    '| Implementation | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
  );
  for (const row of rows) {
    const compileTime = row.compileSeconds === null ? '' : row.compileSeconds.toFixed(3);
    const size = row.binaryKiB === null ? '' : Math.ceil(row.binaryKiB);
    lines.push(`| ${tableLabel(row)} | ${compileTime} | ${formatRange(row.duration)} | ${formatRange(row.cpu)} | ${formatRange(row.memoryMiB, 2)} | ${size} |`);
  }
}

function toolchainSummaryTable() {
  const versions = new Map();
  const add = (toolchainId, toolchain, version, workload) => {
    if (!version) return;
    const key = `${toolchainId}\u0000${version}`;
    const entry = versions.get(key) ?? { toolchain, version, workloads: new Set() };
    entry.workloads.add(workloadInfo[workload]?.title ?? workload);
    versions.set(key, entry);
  };
  for (const row of results) add(row.toolchainId ?? toolchainIdForDisplay(toolchainDisplayForLabel(row.label)), row.toolchain ?? toolchainDisplayForLabel(row.label), row.compiler, row.workload);
  for (const item of [...failed, ...skipped]) {
    add(item.toolchainId ?? toolchainIdForDisplay(item.toolchain ?? toolchainDisplayForLabel(item.implementation)),
      item.toolchain ?? toolchainDisplayForLabel(item.implementation), item.compilerVersion ?? item.compiler, item.workload);
  }
  const sorted = [...versions.values()].sort((left, right) => left.toolchain.localeCompare(right.toolchain) || left.version.localeCompare(right.version));
  const lines = [
    '### Toolchain versions',
    '',
    '| Toolchain | Version | Used by |',
    '| --- | --- | --- |',
  ];
  for (const entry of sorted) {
    const version = entry.version.replaceAll('|', '\\|');
    const workloads = [...entry.workloads].sort().join(', ');
    lines.push(`| ${entry.toolchain} | ${version} | ${workloads} |`);
  }
  return lines;
}

function appendFailures(lines, workload, include = () => true) {
  const workloadFailures = [...failed, ...skipped].filter((item) => item.workload === workload && include(item));
  if (workloadFailures.length) {
    lines.push('', '<details>', `<summary>Failures (${workloadFailures.length})</summary>`, '');
    for (const item of workloadFailures) {
      const reason = item.reason
        .replaceAll(`file://${root}/`, 'file://<repo>/')
        .replaceAll(`${root}/`, '<repo>/')
        .replace(/;\s*not measured$/i, '')
        .trimEnd();
      lines.push(`- ${item.implementation}: ${reason}`);
    }
    lines.push('', '</details>');
  }
}

function tableFor(workload, date) {
  if (workload === 'json') {
    const lines = [
      `### ${workloadInfo[workload].title}`,
      '',
      workloadInfo[workload].description,
      '',
    ];
    for (const group of jsonGroups) {
      const groupName = group.heading.slice('#### '.length);
      const rows = results.filter((row) => row.workload === workload && row.group === groupName)
        .sort((a, b) => a.duration.median - b.duration.median);
      const groupFailures = (item) => item.group === groupName;
      const hasFailures = [...failed, ...skipped].some((item) => item.workload === workload && groupFailures(item));
      if (!rows.length && !hasFailures) continue;
      lines.push(group.heading, '');
      if (rows.length) {
        lines.push(
          `![${group.title} runtime chart](benchmarks/charts/${group.chart}.svg)`,
          `![${group.title} peak memory chart](benchmarks/charts/${group.chart}-memory.svg)`,
          '',
        );
        appendRowsTable(lines, rows);
      }
      appendFailures(lines, workload, groupFailures);
      lines.push('');
    }
    return lines.join('\n').trimEnd();
  }
  if (workload === 'sort') {
    const lines = [
      `### ${workloadInfo[workload].title}`,
      '',
      workloadInfo[workload].description,
      '',
    ];
    for (const group of sortGroups) {
      const groupName = group.heading.slice('#### '.length);
      const rows = results.filter((row) => row.workload === workload && row.group === groupName)
        .sort((a, b) => a.duration.median - b.duration.median);
      const groupFailures = (item) => item.group === groupName;
      const hasFailures = [...failed, ...skipped].some((item) => item.workload === workload && groupFailures(item));
      if (!rows.length && !hasFailures) continue;
      lines.push(group.heading, '');
      if (rows.length) {
        lines.push(
          `![${group.title} runtime chart](benchmarks/charts/${group.chart}.svg)`,
          `![${group.title} peak memory chart](benchmarks/charts/${group.chart}-memory.svg)`,
          '',
        );
        appendRowsTable(lines, rows);
      }
      appendFailures(lines, workload, groupFailures);
      lines.push('');
    }
    return lines.join('\n');
  }
  if (workload === 'prime') {
    const lines = [
      `### ${workloadInfo[workload].title}`,
      '',
      workloadInfo[workload].description,
      '',
    ];
    for (const group of primeGroups) {
      const groupName = group.heading.slice('#### '.length);
      const rows = results.filter((row) => row.workload === workload && row.group === groupName)
        .sort((a, b) => a.duration.median - b.duration.median);
      const groupFailures = (item) => item.group === groupName;
      const hasFailures = [...failed, ...skipped].some((item) => item.workload === workload && groupFailures(item));
      if (!rows.length && !hasFailures) continue;
      lines.push(group.heading, '');
      if (rows.length) {
        lines.push(
          `![${group.title} runtime chart](benchmarks/charts/${group.chart}.svg)`,
          `![${group.title} peak memory chart](benchmarks/charts/${group.chart}-memory.svg)`,
          '',
        );
        appendRowsTable(lines, rows);
      }
      appendFailures(lines, workload, groupFailures);
      lines.push('');
    }
    return lines.join('\n').trimEnd();
  }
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
  ];
  appendRowsTable(lines, rows);
  appendFailures(lines, workload);
  return lines.join('\n');
}

function readLegacyReadmeResults(readmeOverride) {
  const readme = readmeOverride ?? fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const reportMetadata = readme.match(/(?:Measurements were last refreshed|Measured) (\d{4}-\d{2}-\d{2}) on (.+?)\. Compile time/);
  const measuredOn = reportMetadata?.[1] ?? new Date().toISOString().slice(0, 10);
  const hostCpu = reportMetadata?.[2] ?? 'unknown CPU';
  const toolchainVersions = new Map();
  const versionsHeading = readme.indexOf('### Toolchain versions');
  if (versionsHeading >= 0) {
    const workloadHeading = readme.indexOf('\n### ', versionsHeading + '### Toolchain versions'.length);
    const versionSection = readme.slice(versionsHeading, workloadHeading < 0 ? undefined : workloadHeading);
    for (const line of versionSection.split(/\r?\n/).filter((item) => item.startsWith('| '))) {
      const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
      if (cells.length === 3 && cells[0] !== 'Toolchain' && !cells[0].startsWith('---')) {
        for (const workloadTitle of cells[2].split(',').map((item) => item.trim())) {
          toolchainVersions.set(`${cells[0]}\u0000${workloadTitle}`, cells[1]);
        }
      }
    }
  }
  const previous = { results: [], notMeasured: [] };
  for (const [workload, info] of Object.entries(workloadInfo)) {
    const heading = '### ' + info.title;
    const start = readme.indexOf(heading);
    if (start < 0) continue;
    const next = readme.indexOf('\n### ', start + heading.length);
    const section = readme.slice(start, next < 0 ? readme.length : next);
    let sectionGroup = '';
    let tableColumns = [];
    for (const line of section.split(/\r?\n/)) {
      if (line.startsWith('#### ')) {
        sectionGroup = line.slice('#### '.length).trim();
        tableColumns = [];
        continue;
      }
      if (line.startsWith('| Implementation')) {
        tableColumns = line.split('|').slice(1, -1).map((cell) => cell.trim());
        continue;
      }
      if (!line.startsWith('| ') || line.startsWith('| ---') || tableColumns.length === 0) continue;
      const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
      if (cells.length !== tableColumns.length) continue;
      const legacyOffset = tableColumns.length === 7 ? 1 : 0;
      const cellFor = (name, fallback) => {
        const index = tableColumns.indexOf(name);
        return index >= 0 ? cells[index] : cells[fallback] ?? '';
      };
      const range = (value) => {
        const match = value.match(/^([\d.]+) \(([\d.]+)–([\d.]+)\)$/);
        return match ? { median: Number(match[1]), min: Number(match[2]), max: Number(match[3]) } : null;
      };
      const compileValue = cellFor('Compile time (s)', legacyOffset ? 2 : -1);
      const compileSeconds = compileValue !== '' ? Number(compileValue) : null;
      const duration = range(cellFor('Real time (s)', 2 + legacyOffset));
      const cpu = range(cellFor('CPU time (s)', 3 + legacyOffset));
      const memoryMiB = range(cellFor('Peak RAM (MiB)', 4 + legacyOffset));
      if (!duration || !cpu || !memoryMiB) continue;
      const binary = cellFor('Binary size (KiB)', 5 + legacyOffset).match(/^([\d.]+)/);
      const label = normalizeResultLabel(workload, restoreTableLabel(workload, cells[0], sectionGroup));
      const toolchain = toolchainDisplayForLabel(label);
      const compilerColumn = ['Compiler', 'Interpreter / compiler', 'Toolchain version']
        .map((name) => tableColumns.indexOf(name)).find((index) => index >= 0);
      const result = {
        workload, group: sectionGroup, label, compiler: compilerColumn === undefined ? (toolchainVersions.get(`${toolchain}\u0000${info.title}`) ?? '') : cells[compilerColumn], compileSeconds: Number.isFinite(compileSeconds) ? compileSeconds : null,
        duration, cpu, memoryMiB,
        binaryKiB: binary ? Math.ceil(Number(binary[1])) : null,
        source: '', measuredOn, hostCpu,
      };
      result.group = resultGroup(workload, result.label, sectionGroup);
      result.toolchain = toolchainDisplayForLabel(result.label);
      result.toolchainId = toolchainIdForDisplay(result.toolchain);
      const duplicateIndex = previous.results.findIndex((item) => item.workload === workload && item.label === result.label);
      if (duplicateIndex < 0) previous.results.push(result);
      else if (result.duration.median < previous.results[duplicateIndex].duration.median) previous.results[duplicateIndex] = result;
    }
    for (const details of section.matchAll(/<details>([\s\S]*?)<\/details>/g)) {
      for (const line of details[1].split(/\r?\n/).filter((item) => item.startsWith('- '))) {
        const separator = line.indexOf(': ');
        if (separator < 0) continue;
        const implementation = line.slice(2, separator);
        let reason = line.slice(separator + 2);
        if (/Command exited with non-zero status 124|Command terminated by signal 15/.test(reason)) {
          reason = 'previous run exceeded the 10-minute limit; not retried under the 60-second sample cap';
        }
        const label = normalizeResultLabel(workload, implementation);
        const toolchain = toolchainDisplayForLabel(label);
        const toolchainId = toolchainIdForDisplay(toolchain);
        previous.notMeasured.push({
          workload,
          group: ['prime', 'sort'].includes(workload) ? resultGroup(workload, label) : resultGroup(workload, label, sectionGroup),
          implementation: label,
          reason,
          status: /exceeded the \d+-(?:second|minute) (?:sample )?limit/.test(reason) ? 'skipped' : 'failed',
          toolchain,
          toolchainId,
          compilerVersion: toolchainVersions.get(`${toolchain}\u0000${workloadInfo[workload].title}`) ?? '',
          measuredOn,
          hostCpu,
        });
      }
    }
  }
  const seenNotes = new Set();
  previous.notMeasured = previous.notMeasured.filter((item) => {
    const key = `${item.workload}\u0000${item.implementation}`;
    if (seenNotes.has(key)) return false;
    seenNotes.add(key);
    return true;
  });
  const versionsByToolchainWorkload = new Map();
  const versionsById = new Map();
  for (const result of previous.results) {
    const key = `${result.toolchainId}\u0000${result.toolchain}\u0000${result.workload}`;
    if (result.compiler && !versionsByToolchainWorkload.has(key)) versionsByToolchainWorkload.set(key, result.compiler);
    if (result.compiler) {
      const versions = versionsById.get(result.toolchainId) ?? new Set();
      versions.add(result.compiler);
      versionsById.set(result.toolchainId, versions);
    }
  }
  for (const result of previous.results) {
    if (!result.compiler) {
      const key = `${result.toolchainId}\u0000${result.toolchain}\u0000${result.workload}`;
      const versions = versionsById.get(result.toolchainId);
      result.compiler = versionsByToolchainWorkload.get(key) ?? (versions?.size === 1 ? [...versions][0] : '');
    }
  }
  for (const item of previous.notMeasured) {
    const key = `${item.toolchainId}\u0000${item.toolchain}\u0000${item.workload}`;
    const versions = versionsById.get(item.toolchainId);
    item.compilerVersion ||= versionsByToolchainWorkload.get(key) ?? (versions?.size === 1 ? [...versions][0] : '');
  }
  const overlapping = previous.results.filter((item) =>
    previous.notMeasured.some((note) => `${note.workload}\u0000${note.implementation}` === `${item.workload}\u0000${item.label}`));
  if (overlapping.length) {
    const overlappingKeys = new Set(overlapping.map((item) => `${item.workload}\u0000${item.label}`));
    previous.results = previous.results.filter((item) => !overlappingKeys.has(`${item.workload}\u0000${item.label}`));
    process.stdout.write(`Removed ${overlapping.length} stale measurement row(s) that also had an unmeasured note.\n`);
  }
  return previous;
}

function readPreviousResults() {
  if (!fs.existsSync(resultsTsvPath)) {
    throw new Error('benchmarks/results.tsv is missing; run `make benchmark-migrate-results` once to import the current report');
  }
  const lines = fs.readFileSync(resultsTsvPath, 'utf8').replace(/\r?\n$/, '').split(/\r?\n/);
  const header = lines.shift()?.split('\t') ?? [];
  if (header.join('\t') !== resultTsvColumns.join('\t')) {
    throw new Error('benchmarks/results.tsv has an unsupported header; expected the current result schema');
  }
  const previous = { results: [], notMeasured: [] };
  const number = (value) => value === '' ? null : Number(value);
  for (const [index, line] of lines.entries()) {
    if (!line) continue;
    const cells = line.split('\t');
    if (cells.length !== resultTsvColumns.length) {
      throw new Error(`benchmarks/results.tsv row ${index + 2} has ${cells.length} cells; expected ${resultTsvColumns.length}`);
    }
    const row = Object.fromEntries(resultTsvColumns.map((column, cellIndex) => [column, cells[cellIndex]]));
    const common = {
      workload: row.workload,
      group: row.group,
      toolchainId: row.toolchain_id,
      toolchain: row.toolchain,
      measuredOn: row.measured_on,
      hostCpu: row.host_cpu,
      source: row.source,
    };
    if (row.status === 'measured') {
      previous.results.push({
        ...common,
        label: normalizeResultLabel(row.workload, row.implementation),
        compiler: row.version,
        compileSeconds: number(row.compile_seconds),
        duration: { median: number(row.real_median_seconds), min: number(row.real_min_seconds), max: number(row.real_max_seconds) },
        cpu: { median: number(row.cpu_median_seconds), min: number(row.cpu_min_seconds), max: number(row.cpu_max_seconds) },
        memoryMiB: { median: number(row.peak_ram_median_mib), min: number(row.peak_ram_min_mib), max: number(row.peak_ram_max_mib) },
        binaryKiB: number(row.binary_kib),
      });
    } else if (row.status === 'failed' || row.status === 'skipped') {
      previous.notMeasured.push({
        ...common,
        implementation: normalizeResultLabel(row.workload, row.implementation),
        reason: row.reason,
        status: row.status,
        compilerVersion: row.version,
      });
    } else {
      throw new Error(`benchmarks/results.tsv row ${index + 2} has unsupported status ${JSON.stringify(row.status)}`);
    }
  }
  const overLimit = previous.results.filter((row) => row.duration.max > sampleTimeoutMs / 1000);
  if (overLimit.length) {
    const overLimitKeys = new Set(overLimit.map((row) => `${row.workload}\u0000${row.label}`));
    previous.results = previous.results.filter((row) => !overLimitKeys.has(`${row.workload}\u0000${row.label}`));
    for (const row of overLimit) {
      previous.notMeasured.push({
        workload: row.workload,
        group: row.group,
        implementation: row.label,
        reason: `exceeded the ${sampleTimeoutMs / 1000}-second sample limit`,
        status: 'skipped',
        toolchain: row.toolchain,
        toolchainId: row.toolchainId,
        compilerVersion: row.compiler,
        measuredOn: row.measuredOn,
        hostCpu: row.hostCpu,
      });
    }
    process.stdout.write(`Removed ${overLimit.length} saved measurement(s) whose recorded maximum exceeded the current ${sampleTimeoutMs / 1000}-second sample limit.\n`);
  }
  const keys = new Set();
  for (const row of [...previous.results, ...previous.notMeasured]) {
    const key = `${row.workload}\u0000${row.label ?? row.implementation}`;
    if (keys.has(key)) throw new Error(`benchmarks/results.tsv contains duplicate implementation ${key.replace('\u0000', ' / ')}`);
    keys.add(key);
  }
  return previous;
}

function writeResultsTsv(resultRows, notMeasuredRows, fallbackDate = new Date().toISOString().slice(0, 10)) {
  const todayCpu = os.cpus()[0]?.model?.trim() ?? 'unknown CPU';
  const records = [];
  const append = (item, status) => {
    const label = item.label ?? item.implementation;
    const toolchain = item.toolchain ?? toolchainDisplayForLabel(label);
    const row = {
      workload: item.workload,
      group: item.group ?? resultGroup(item.workload, label),
      status,
      implementation: label,
      reason: status === 'measured' ? '' : item.reason ?? '',
      toolchain_id: item.toolchainId ?? toolchainIdForDisplay(toolchain),
      toolchain,
      version: status === 'measured' ? item.compiler ?? '' : item.compilerVersion ?? item.compiler ?? '',
      compile_seconds: status === 'measured' ? item.compileSeconds : null,
      real_median_seconds: status === 'measured' ? item.duration.median : null,
      real_min_seconds: status === 'measured' ? item.duration.min : null,
      real_max_seconds: status === 'measured' ? item.duration.max : null,
      cpu_median_seconds: status === 'measured' ? item.cpu.median : null,
      cpu_min_seconds: status === 'measured' ? item.cpu.min : null,
      cpu_max_seconds: status === 'measured' ? item.cpu.max : null,
      peak_ram_median_mib: status === 'measured' ? item.memoryMiB.median : null,
      peak_ram_min_mib: status === 'measured' ? item.memoryMiB.min : null,
      peak_ram_max_mib: status === 'measured' ? item.memoryMiB.max : null,
      binary_kib: status === 'measured' ? item.binaryKiB : null,
      measured_on: item.measuredOn ?? fallbackDate,
      host_cpu: item.hostCpu ?? todayCpu,
      source: item.source ?? '',
    };
    records.push(row);
  };
  for (const row of resultRows) append(row, 'measured');
  for (const item of notMeasuredRows) append(item, item.status === 'failed' ? 'failed' : 'skipped');
  records.sort((left, right) =>
    Object.keys(workloadInfo).indexOf(left.workload) - Object.keys(workloadInfo).indexOf(right.workload) ||
    left.group.localeCompare(right.group) || left.status.localeCompare(right.status) || left.implementation.localeCompare(right.implementation));
  const seen = new Set();
  for (const row of records) {
    const key = `${row.workload}\u0000${row.implementation}`;
    if (seen.has(key)) throw new Error(`Refusing to write duplicate result or failure row for ${row.workload} / ${row.implementation}`);
    seen.add(key);
  }
  const values = records.map((row) => resultTsvColumns.map((column) => {
    const value = row[column];
    return String(value ?? '').replace(/[\t\r\n]+/g, ' ').trim();
  }).join('\t'));
  const text = `${resultTsvColumns.join('\t')}\n${values.join('\n')}\n`;
  fs.mkdirSync(path.dirname(resultsTsvPath), { recursive: true });
  const temporary = `${resultsTsvPath}.tmp`;
  fs.writeFileSync(temporary, text);
  fs.renameSync(temporary, resultsTsvPath);
}

function compileMissingForWorkload(workload, plans) {
  const completedCompileKeys = new Set();
  for (const row of results.filter((item) => item.workload === workload && item.compileSeconds !== null)) {
    const plan = plans.find((item) => item.workload === workload && resultLabel(item) === row.label);
    if (plan?.compileCacheKey) completedCompileKeys.add(plan.compileCacheKey);
  }
  for (const row of results.filter((item) => item.workload === workload && item.compileSeconds === null)) {
    const plan = plans.find((item) => item.workload === workload && resultLabel(item) === row.label && item.compileArgs);
    if (!plan || !(plan.compilerLabel ?? installed.get(plan.command))) continue;
    if (plan.compileCacheKey && completedCompileKeys.has(plan.compileCacheKey)) continue;
    try {
      if (plan.classDir) fs.mkdirSync(plan.classDir, { recursive: true });
      const compileStarted = performance.now();
      commandResult(plan.command, plan.compileArgs, plan.cwd, plan.compileEnv ? { env: { ...offlineEnv, ...plan.compileEnv } } : {});
      row.compileSeconds = (performance.now() - compileStarted) / 1000;
      if (plan.compileCacheKey) completedCompileKeys.add(plan.compileCacheKey);
      process.stdout.write(`Compile-only ${workload}: ${row.label} ${row.compileSeconds.toFixed(3)}s; timed program was not run\n`);
    } catch (error) {
      process.stdout.write(`Compile time unavailable for ${workload}: ${row.label}: ${error.message}\n`);
    }
  }
}

function deduplicateSharedCompileMeasurements(plans) {
  const groups = new Map();
  for (const plan of plans) {
    if (!plan.compileCacheKey) continue;
    const label = resultLabel(plan);
    const group = groups.get(plan.compileCacheKey) ?? [];
    if (!group.some((item) => item.label === label)) group.push({ workload: plan.workload, label });
    groups.set(plan.compileCacheKey, group);
  }
  for (const group of groups.values()) {
    const present = group
      .map(({ workload, label }) => results.find((row) => row.workload === workload && row.label === label))
      .filter((row) => row && row.compileSeconds !== null);
    for (const duplicate of present.slice(1)) duplicate.compileSeconds = null;
  }
}

async function loadGoBaselines(workloads = ['assoc', 'assoc-small']) {
  for (const workload of workloads) {
    if (baselineOutput.has(workload)) continue;
    const directory = path.join(root, workload);
    const binary = makeOutputPath(workload, 'go-baseline') + '-bin';
    commandResult('go', ['build', '-o', binary, 'map.go'], directory, { env: { ...offlineEnv, GO111MODULE: 'off' } });
    const output = commandResult(binary, [], directory).stdout ?? '';
    baselineOutput.set(workload, output);
  }
}

function updateReadme(fallbackDate) {
  const readmePath = path.join(root, 'README.md');
  const readme = fs.readFileSync(readmePath, 'utf8');
  let sectionIndex = readme.indexOf('## Comparative language benchmarks');
  if (sectionIndex < 0) sectionIndex = readme.indexOf('## Goose language');
  if (sectionIndex < 0) throw new Error('README Goose-results section was not found; leaving README unchanged');
  const date = results.map((row) => row.measuredOn).filter(Boolean).sort().at(-1) ?? fallbackDate;
  const hostCpus = [...new Set([...results, ...failed, ...skipped].map((row) => row.hostCpu).filter(Boolean))].sort();
  const hostCpu = hostCpus.length === 1 ? hostCpus[0] : hostCpus.length ? hostCpus.join('; ') : 'unknown CPU';
  const missingToolchains = ['julia', 'nim', 'crystal'].filter((name) => !installed.get(name));
  const optionalToolchainNote = missingToolchains.length
    ? 'Julia, Nim, and Crystal can be installed from upstream checksum-verified archives into the user account without sudo.'
    : 'Julia, Nim, and Crystal are installed from upstream checksum-verified archives under the user account without sudo, with command links in `~/go/bin`.';
  const section = [
    '## Comparative language benchmarks',
    '',
    `Measurements were last refreshed ${date} on ${hostCpu}. Compile time is one separate build measurement taken outside the timed runs; it is blank for programs without a separate build, including Goose JIT where compilation is included in the timed run. Each program was started in a fresh process ${repetitions} times, with a 60-second limit per sample; samples that exceed it are listed under Failures. Tables are sorted by median real time; parenthesized values show min–max. Each workload has separate linear runtime and median peak-RSS charts. \`/usr/bin/time\` reports CPU seconds, real seconds, and peak RSS; RAM is converted from KiB to MiB. Binary size is rounded up to whole KiB and is blank when no standalone binary is emitted. Variants finishing under 5 ms are omitted as incomplete or no-op workloads.`,
    '',
    `The benchmark programs and pinned source dependencies were taken from this checkout. Go modules were fetched at the exact versions in \`assoc/go.mod\` through the official Go module proxy with checksum database verification, then verified offline against \`assoc/go.sum\`; subsequent Go builds ran with module downloads disabled. ${optionalToolchainNote} Goose used the local v2026.4 compiler. Goose JIT rows use \`goose --jit\` with TinyCC, so their measured time and peak RAM include compiler startup, compilation, and execution. Processes were capped at 32 GiB of virtual address space (256 GiB for Deno's V8 heap cage) and runs were sequential; Deno uses an 8 GiB V8 old-space limit and a checked 32 GiB peak-RSS ceiling.`,
    ...(missingToolchains.length ? ['', `Toolchains unavailable on this machine: ${missingToolchains.join(', ')}. Their checked-in source variants are listed under “Failures” where present.`] : []),
    '',
    'Toolchain versions are listed once here; implementation measurements and failure notes are maintained in `benchmarks/results.tsv`, which is the source of truth for this report. The next benchmark run refreshes saved variants whose installed interpreter or compiler version changed; `make benchmark-render` only rebuilds the report from saved measurements.',
    '',
    ...toolchainSummaryTable(),
    '',
    ...Object.keys(workloadInfo).flatMap((workload, index) => [tableFor(workload, date), ...(index < Object.keys(workloadInfo).length - 1 ? [''] : [])]),
    '',
    'These are local reference measurements of the checked-in implementations and toolchains, not a language ranking. Input sizes and implementations differ where noted. Run one workload at a time with `make benchmark-v WORKLOAD=assoc`, `make benchmark-toolchains WORKLOAD=assoc`, `make benchmark-goose-jit-parse`, or `make benchmark-zig-num-comb`; completed measurements are retained. Use `make benchmark-render` to rebuild tables and charts from `benchmarks/results.tsv` without running programs.',
    '',
  ].join('\n');
  const prefix = readme.slice(0, sectionIndex).replace(/\n*$/, '\n\n');
  const next = `${prefix}${section}`;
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
  const requestedWorkload = process.argv[3] ?? '';
  if (mode === 'migrate-results' || mode === 'migrate-results-head') {
    const useCommittedReadme = mode === 'migrate-results-head';
    const allowReseed = process.argv[4] === 'reseed' || useCommittedReadme;
    if (fs.existsSync(resultsTsvPath) && !allowReseed) throw new Error('benchmarks/results.tsv already exists; pass REIMPORT_RESULTS=reseed only to repeat the one-time README import');
    const legacyReadme = useCommittedReadme
      ? execFileSync('git', ['show', 'HEAD:README.md'], { cwd: root, encoding: 'utf8' })
      : undefined;
    const previous = readLegacyReadmeResults(legacyReadme);
    if (!previous.results.length) throw new Error('no measured README rows were found; refusing to create an empty results file');
    writeResultsTsv(previous.results, previous.notMeasured);
    process.stdout.write(`${useCommittedReadme ? 'Restored' : allowReseed ? 'Reseeded' : 'Imported'} ${previous.results.length} measurements and ${previous.notMeasured.length} failure notes from the ${useCommittedReadme ? 'committed HEAD README' : 'current README'} into benchmarks/results.tsv. No benchmark programs were run.\n`);
    return;
  }
  const selectiveModes = ['v', 'v-refresh', 'toolchains', 'zig', 'javascript', 'goose-jit', 'goose-hat-trie', 'goose-cedar-trie', 'goose-swiss', 'goose-haxmap', 'goose-judy', 'goose-assoc-small', 'goose-sort', 'timsort', 'goose-prime', 'prime-variants', 'prime-segmented-refresh', 'repair-workload', 'repair-variant', 'workload', 'workload-missing', 'workload-refresh', 'workload-refresh-variant'];
  if (!['all', 'goose', 'prime', 'prime-missing', 'assoc', ...selectiveModes, 'render'].includes(mode)) throw new Error('Usage: make benchmark-all | make benchmark-goose-jit WORKLOAD=<workload> | make benchmark-javascript-<workload> | make benchmark-parse | make benchmark-bigint | make benchmark-v WORKLOAD=<workload> | make benchmark-zig WORKLOAD=<workload> | make benchmark-render');
  if (selectiveModes.includes(mode) && !requestedWorkload) throw new Error(`${mode} requires WORKLOAD=<one workload>; run one workload at a time`);
  if (requestedWorkload && !Object.hasOwn(workloadInfo, requestedWorkload)) throw new Error(`unknown workload: ${requestedWorkload}`);
  if (mode === 'goose-hat-trie' && !['assoc', 'assoc-small'].includes(requestedWorkload)) throw new Error('Goose HAT-trie supports WORKLOAD=assoc or WORKLOAD=assoc-small');
  if (mode === 'goose-cedar-trie' && !['assoc', 'assoc-small'].includes(requestedWorkload)) throw new Error('Goose Cedar trie supports WORKLOAD=assoc or WORKLOAD=assoc-small');
  if (mode === 'goose-swiss' && !['assoc', 'assoc-small'].includes(requestedWorkload)) throw new Error('Goose Swiss table supports WORKLOAD=assoc or WORKLOAD=assoc-small');
  if (mode === 'goose-haxmap' && !['assoc', 'assoc-small'].includes(requestedWorkload)) throw new Error('Goose haxmap supports WORKLOAD=assoc or WORKLOAD=assoc-small');
  if (mode === 'goose-judy' && !['assoc', 'assoc-small'].includes(requestedWorkload)) throw new Error('Goose Judy array supports WORKLOAD=assoc or WORKLOAD=assoc-small');
  if (mode === 'goose-assoc-small' && requestedWorkload !== 'assoc-small') throw new Error('Goose associative map small benchmark requires WORKLOAD=assoc-small');
  if (mode === 'goose-sort' && requestedWorkload !== 'sort') throw new Error('Goose sorting requires WORKLOAD=sort');
  if (mode === 'timsort' && requestedWorkload !== 'sort') throw new Error('TimSort requires WORKLOAD=sort');
  if (mode === 'goose-prime' && requestedWorkload !== 'prime') throw new Error('Goose prime requires WORKLOAD=prime');
  if (mode === 'prime-variants' && requestedWorkload !== 'prime') throw new Error('Prime algorithm variants require WORKLOAD=prime');
  if (mode === 'prime-segmented-refresh' && requestedWorkload !== 'prime') throw new Error('Segmented-prime refresh requires WORKLOAD=prime');
  const date = new Date().toISOString().slice(0, 10);
  const priorForMode = ['all', 'goose', 'prime', 'prime-missing', 'assoc', ...selectiveModes, 'render'].includes(mode) ? readPreviousResults() : null;
  let retainedSkipCount = 0;
  const requestedToolchains = new Set(['julia', 'nim', 'crystal']);
  const requestedVariant = process.argv[4] ?? '';
  const timsortPaths = { cpp: 'sort/timsort.cpp', go: 'sort/timsort.go', rust: 'sort/timsort.rs' };
  if (mode === 'timsort' && requestedVariant && ![...Object.keys(timsortPaths), 'goose'].includes(requestedVariant)) {
    throw new Error(`unknown TimSort variant: ${requestedVariant}; expected cpp, go, rust, or goose`);
  }
  const repairRows = ['repair-workload', 'repair-variant'].includes(mode)
    ? (priorForMode?.notMeasured ?? []).filter((item) => item.workload === requestedWorkload && (mode !== 'repair-variant' || item.implementation === requestedVariant))
    : [];
  const repairLabels = new Set(repairRows.map((item) => item.implementation));
  if (mode === 'repair-variant' && !requestedVariant) throw new Error('repair-variant requires an exact implementation label');
  if (['repair-workload', 'repair-variant'].includes(mode) && repairRows.length === 0) {
    throw new Error(`No recorded unmeasured variants remain for ${requestedWorkload}`);
  }
  const alreadyRecorded = (plan) => {
    const label = resultLabel(plan);
    const toolchainId = toolchainIdForPlan(plan);
    const version = compilerVersionForPlan(plan) ?? '';
    return Boolean(
      priorForMode?.results.some((row) => row.workload === plan.workload && row.label === label && toolchainVersionMatches(row, toolchainId, version)) ||
      priorForMode?.notMeasured.some((row) => row.workload === plan.workload && row.implementation === label && toolchainVersionMatches(row, toolchainId, version) &&
        (mode === 'workload-missing' || isTerminalSkip(row))),
    );
  };
  const planKey = (plan) => `${plan.workload}\u0000${plan.unavailable ? plan.relativePath : resultLabel(plan)}`;
  const stalePlanKeysFor = (previous, plans) => {
    if (!previous) return new Set();
    const old = new Map();
    for (const row of previous.results) old.set(`${row.workload}\u0000${row.label}`, { toolchainId: row.toolchainId, version: row.compiler });
    for (const row of previous.notMeasured) old.set(`${row.workload}\u0000${row.implementation}`, { toolchainId: row.toolchainId, version: row.compilerVersion ?? '' });
    const stale = new Set();
    for (const plan of plans) {
      const key = planKey(plan);
      const previousVersion = old.get(key);
      if (!previousVersion) continue;
      const nextVersion = compilerVersionForPlan(plan) ?? '';
      if (!toolchainVersionMatches(previousVersion, toolchainIdForPlan(plan), nextVersion)) stale.add(key);
    }
    return stale;
  };
  if (priorForMode) {
    for (const row of priorForMode.results) {
      if (row.workload === 'assoc' && row.source === 'assoc/map.go' && row.firstOutput !== undefined) baselineOutput.set('assoc', row.firstOutput);
      if (row.workload === 'assoc-small' && row.source === 'assoc-small/map.go' && row.firstOutput !== undefined) baselineOutput.set('assoc-small', row.firstOutput);
    }
  }
  const assocGoLabels = new Set(['Go · hash map', 'Go · haxmap', 'Go · swiss']);
  const planned = mode === 'all' || mode === 'prime' || mode === 'prime-missing' || mode === 'assoc' || mode === 'workload-missing'
    ? mainPlans().filter((plan) => (mode === 'all' && !alreadyRecorded(plan)) ||
      (mode === 'prime' && plan.workload === 'prime') ||
      (mode === 'prime-missing' && ['prime/prime.php', 'prime/prime.js'].includes(plan.relativePath)) ||
      (mode === 'assoc' && plan.workload === 'assoc' && plan.relativePath.startsWith('assoc/go-')) ||
      (mode === 'workload-missing' && plan.workload === requestedWorkload && !alreadyRecorded(plan)))
  : mode === 'zig'
    ? mainPlans().filter((plan) => plan.workload === requestedWorkload && plan.command === 'zig' && !alreadyRecorded(plan))
  : mode === 'v' || mode === 'v-refresh' || mode === 'toolchains'
    ? mainPlans().filter((plan) => plan.workload === requestedWorkload && (mode === 'v' || mode === 'v-refresh' ? plan.command === 'v' : requestedToolchains.has(plan.command)) && (mode === 'v-refresh' || !alreadyRecorded(plan)))
  : mode === 'javascript'
    ? mainPlans().filter((plan) => plan.workload === requestedWorkload && ['node', 'deno'].includes(plan.command) && !alreadyRecorded(plan))
  : mode === 'workload' || mode === 'workload-refresh'
    ? mainPlans().filter((plan) => plan.workload === requestedWorkload && (mode === 'workload-refresh' || !alreadyRecorded(plan)))
  : mode === 'workload-refresh-variant'
    ? mainPlans().filter((plan) => plan.workload === requestedWorkload && resultLabel(plan) === requestedVariant)
  : ['repair-workload', 'repair-variant'].includes(mode)
    ? mainPlans().filter((plan) => plan.workload === requestedWorkload && repairLabels.has(resultLabel(plan)))
   : mode === 'prime-variants'
     ? mainPlans().filter((plan) => plan.workload === 'prime' &&
       (/^prime\/prime[-_]segmented\./.test(plan.relativePath) || ['prime/prime.cs', 'prime/prime.vb'].includes(plan.relativePath)) &&
       !alreadyRecorded(plan))
   : mode === 'prime-segmented-refresh'
     ? mainPlans().filter((plan) => plan.workload === 'prime' && /^prime\/prime[-_]segmented\./.test(plan.relativePath))
   : mode === 'timsort'
     ? mainPlans().filter((plan) => plan.workload === 'sort' && Object.values(timsortPaths).includes(plan.relativePath) && (!requestedVariant || plan.relativePath === timsortPaths[requestedVariant]))
    : [];
  if (mode === 'v-refresh' && planned.length === 0) {
    throw new Error(`No V implementation found for ${requestedWorkload}; refusing to replace existing results`);
  }
  if (mode === 'prime-segmented-refresh' && planned.length === 0) {
    throw new Error('No segmented-prime implementations found; refusing to replace existing results');
  }
  let goosePath = ['all', 'goose', 'goose-jit', 'prime', 'goose-hat-trie', 'goose-cedar-trie', 'goose-swiss', 'goose-haxmap', 'goose-judy', 'goose-assoc-small', 'goose-sort', 'timsort', 'goose-prime', 'prime-variants', 'v', 'toolchains', 'workload', 'workload-refresh', 'workload-refresh-variant'].includes(mode) && !(mode === 'timsort' && requestedVariant && requestedVariant !== 'goose') ? await findFile('/tmp/kokizzu-goose-v2026.4', 'goose') : null;
  if (goosePath) {
    const localGooseVersion = probe(goosePath, ['version']);
    if (!localGooseVersion?.includes('2026.4')) {
      recordSkip({ workload: 'all', implementation: 'Goose', reason: `local compiler version did not match v2026.4 (${localGooseVersion ?? 'no version output'}); no download attempted` });
      goosePath = null;
    }
  }
  const gooseBenchmarks = goosePath ? goosePlans(goosePath) : [];
  const gooseJitBenchmarks = goosePath ? gooseJitPlans(goosePath) : [];
  const selectedGoose = mode === 'all' || mode === 'goose'
    ? gooseBenchmarks.filter((plan) => !alreadyRecorded(plan))
    : mode === 'workload' || mode === 'workload-refresh' ? gooseBenchmarks.filter((plan) => plan.workload === requestedWorkload && (mode === 'workload-refresh' || !alreadyRecorded(plan)))
    : mode === 'workload-missing' ? gooseBenchmarks.filter((plan) => plan.workload === requestedWorkload && !alreadyRecorded(plan))
    : mode === 'workload-refresh-variant' ? gooseBenchmarks.filter((plan) => plan.workload === requestedWorkload && resultLabel(plan) === requestedVariant)
    : mode === 'prime' ? gooseBenchmarks.filter((plan) => plan.workload === 'prime')
    : mode === 'goose-hat-trie' ? gooseBenchmarks.filter((plan) => plan.workload === requestedWorkload && plan.relativePath.startsWith('assoc/assoc-hat-trie.goose'))
      : mode === 'goose-cedar-trie' ? gooseBenchmarks.filter((plan) => plan.workload === requestedWorkload && plan.relativePath.startsWith('assoc/assoc-cedar-trie.goose'))
      : mode === 'goose-swiss' ? gooseBenchmarks.filter((plan) => plan.workload === requestedWorkload && plan.relativePath === 'assoc/assoc-swiss.goose')
      : mode === 'goose-haxmap' ? gooseBenchmarks.filter((plan) => plan.workload === requestedWorkload && plan.relativePath === 'assoc/assoc-haxmap.goose')
      : mode === 'goose-judy' ? gooseBenchmarks.filter((plan) => plan.workload === requestedWorkload && plan.relativePath === 'assoc/assoc-judy.goose')
      : mode === 'goose-assoc-small' ? gooseBenchmarks.filter((plan) => plan.workload === requestedWorkload && plan.relativePath === 'assoc-small/assoc.goose')
      : mode === 'goose-prime' ? gooseBenchmarks.filter((plan) => plan.workload === 'prime' && plan.relativePath === 'prime/prime-segmented.goose')
        : mode === 'prime-variants' ? gooseBenchmarks.filter((plan) => plan.workload === 'prime' && plan.relativePath === 'prime/prime-division.goose' && !alreadyRecorded(plan))
        : mode === 'goose-sort' ? gooseBenchmarks.filter((plan) => plan.workload === 'sort' && plan.relativePath.startsWith('sort/sort.goose:') && !alreadyRecorded(plan))
       : mode === 'timsort' && (!requestedVariant || requestedVariant === 'goose') ? gooseBenchmarks.filter((plan) => plan.workload === 'sort' && plan.relativePath === 'sort/sort.goose:timsort') : [];
  const selectedGooseJit = mode === 'all' || mode === 'goose'
       ? gooseJitBenchmarks.filter((plan) => !alreadyRecorded(plan))
    : mode === 'prime'
      ? gooseJitBenchmarks.filter((plan) => plan.workload === 'prime')
    : mode === 'goose-jit'
      ? gooseJitBenchmarks.filter((plan) => plan.workload === requestedWorkload && !alreadyRecorded(plan))
      : mode === 'workload' || mode === 'workload-refresh'
        ? gooseJitBenchmarks.filter((plan) => plan.workload === requestedWorkload && (mode === 'workload-refresh' || !alreadyRecorded(plan)))
        : mode === 'workload-missing'
          ? gooseJitBenchmarks.filter((plan) => plan.workload === requestedWorkload && !alreadyRecorded(plan))
        : mode === 'workload-refresh-variant'
          ? gooseJitBenchmarks.filter((plan) => plan.workload === requestedWorkload && resultLabel(plan) === requestedVariant)
        : [];
  const knownPlans = [...mainPlans(), ...gooseBenchmarks, ...gooseJitBenchmarks];
  const stalePlanKeys = mode === 'render' ? new Set() : stalePlanKeysFor(priorForMode, knownPlans);
  const requestedPlanKeys = new Set([...planned, ...selectedGoose, ...selectedGooseJit].map(planKey));
  const stalePlans = knownPlans.filter((plan) => stalePlanKeys.has(planKey(plan)) && requestedPlanKeys.has(planKey(plan)));
  const selectedPlans = new Map();
  for (const plan of [...planned, ...selectedGoose, ...selectedGooseJit, ...stalePlans]) selectedPlans.set(planKey(plan), plan);
  const allPlans = [...selectedPlans.values()];
  const selectedPlanKeys = new Set(allPlans.map((plan) =>
    `${plan.workload}\u0000${plan.unavailable ? plan.relativePath : resultLabel(plan)}`));
  if (stalePlans.length) {
    process.stdout.write(`Toolchain version changes detected; refreshing ${stalePlans.length} saved variant(s) across their workloads.\n`);
  }
  const scopedWorkload = selectiveModes.includes(mode)
    ? requestedWorkload
    : ['prime', 'prime-missing', 'prime-variants'].includes(mode) ? 'prime' : mode === 'assoc' ? 'assoc' : null;
  const outOfScopePlans = scopedWorkload
    ? allPlans.filter((plan) => plan.workload !== scopedWorkload)
    : [];
  const unexpectedOutOfScopePlans = outOfScopePlans.filter((plan) => !stalePlanKeys.has(planKey(plan)));
  if (unexpectedOutOfScopePlans.length) {
    throw new Error(`Refusing to run ${mode} with plans outside ${scopedWorkload}: ${unexpectedOutOfScopePlans.map((plan) => `${plan.workload}/${resultLabel(plan)}`).join(', ')}`);
  }
  if (mode === 'workload-missing' && allPlans.length === 0) {
    throw new Error(`No unrecorded implementation variants found for ${requestedWorkload}`);
  }
  if (mode === 'workload-refresh-variant' && allPlans.length === 0) {
    throw new Error(`No implementation found for ${requestedWorkload}: ${requestedVariant}`);
  }
  if (['goose', 'prime', 'prime-missing', 'assoc', ...selectiveModes, 'render'].includes(mode)) {
    const prior = priorForMode;
    const invalidPrimeLabels = new Set(['PHP · prime', 'JavaScript / Bun · prime']);
    results.push(...prior.results.filter((item) => !selectedPlanKeys.has(`${item.workload}\u0000${item.label}`) && (mode === 'workload-refresh-variant'
      ? !(item.workload === requestedWorkload && item.label === requestedVariant)
      : mode === 'workload-refresh'
      ? item.workload !== requestedWorkload
      : mode === 'prime-segmented-refresh'
      ? !(item.workload === 'prime' && item.label.includes('(segmented sieve)'))
      : ['repair-workload', 'repair-variant'].includes(mode)
      ? !(item.workload === requestedWorkload && repairLabels.has(item.label))
        : mode === 'zig' ? !(item.workload === requestedWorkload && item.label.startsWith('Zig ·'))
       : mode === 'prime'
      ? item.workload !== 'prime'
        : mode === 'prime-missing'
          ? !invalidPrimeLabels.has(item.label)
          : mode === 'assoc'
            ? !assocGoLabels.has(item.label)
              : mode === 'goose-cedar-trie'
                ? !(item.workload === requestedWorkload && item.label.startsWith('Goose · Cedar trie'))
                : mode === 'goose-swiss'
                  ? !(item.workload === requestedWorkload && item.label.startsWith('Goose · Swiss table'))
                  : mode === 'goose-haxmap'
                    ? !(item.workload === requestedWorkload && item.label.startsWith('Goose · haxmap'))
                    : mode === 'goose-judy'
                      ? !(item.workload === requestedWorkload && item.label.startsWith('Goose · Judy array'))
                      : mode === 'goose-assoc-small'
                        ? !(item.workload === 'assoc-small' && item.label === 'Goose · Associative map (small)')
                        : mode === 'timsort'
                          ? !(item.workload === 'sort' && (requestedVariant
                            ? item.label.startsWith(({ cpp: 'C++ / GCC', go: 'Go', rust: 'Rust', goose: 'Goose' })[requestedVariant] + ' · TimSort')
                            : item.label.includes('TimSort')))
              : mode === 'goose-prime'
                ? !(item.workload === 'prime' && item.label === 'Goose · prime (segmented sieve)')
              : mode === 'v-refresh'
              ? !(item.workload === requestedWorkload && item.label.startsWith('V ·'))
              : true)));
    const goosePlanSelected = selectedGoose.length > 0 || selectedGooseJit.length > 0;
    const retainedSkips = prior.notMeasured.filter((item) =>
      !(goosePlanSelected && item.workload === 'all' && item.implementation === 'Goose') &&
      !selectedPlanKeys.has(`${item.workload}\u0000${item.implementation}`));
    skipped.push(...retainedSkips);
    retainedSkipCount = retainedSkips.length;
    if (mode === 'goose' || mode === 'goose-jit' || mode === 'goose-hat-trie' || mode === 'goose-cedar-trie' || mode === 'goose-swiss' || mode === 'goose-haxmap' || mode === 'goose-judy' || mode === 'goose-assoc-small') await loadGoBaselines();
  }
  if (['repair-workload', 'repair-variant'].includes(mode) && ['assoc', 'assoc-small'].includes(requestedWorkload)) {
    process.stdout.write(`Preparing the ${requestedWorkload} Go output baseline for correctness checks.\n`);
    await loadGoBaselines([requestedWorkload]);
  }
  process.stdout.write(mode === 'render'
    ? 'Rendering tables and charts from existing measurements; no implementations will run.\n'
    : `Starting ${allPlans.length} local implementation plans${scopedWorkload ? ` for ${scopedWorkload}` : ''}; ${repetitions} timed runs each; 32 GiB memory ceiling (Deno V8 old space capped at 8 GiB). Go module downloads are disabled.\n`);
  if (!goosePath && ['goose-jit', 'goose-hat-trie', 'goose-cedar-trie', 'goose-swiss', 'goose-haxmap', 'goose-judy', 'goose-assoc-small', 'goose-sort', 'goose-prime', 'prime-variants'].includes(mode) ||
      (!goosePath && mode === 'timsort' && (!requestedVariant || requestedVariant === 'goose'))) {
    throw new Error('The verified Goose v2026.4 compiler is required for this requested benchmark');
  }
  if (!goosePath && ['all', 'goose', 'prime'].includes(mode)) recordSkip({ workload: 'all', implementation: 'Goose', reason: 'verified local compiler not found; no download attempted' });
  const sortWorkloadOrder = Object.keys(workloadInfo);
  allPlans.sort((left, right) => (['repair-workload', 'repair-variant'].includes(mode) && requestedWorkload === 'assoc'
      ? Number(left.relativePath !== 'assoc/map.go') - Number(right.relativePath !== 'assoc/map.go')
      : 0) || sortWorkloadOrder.indexOf(left.workload) - sortWorkloadOrder.indexOf(right.workload) ||
    Number(Boolean(left.sourcePath?.endsWith('.goose'))) - Number(Boolean(right.sourcePath?.endsWith('.goose'))) ||
    left.relativePath.localeCompare(right.relativePath) || String(left.suffix).localeCompare(String(right.suffix)));

  for (const plan of allPlans) {
    if (plan.unavailable) {
      recordSkip({ workload: plan.workload, implementation: plan.relativePath, reason: plan.unavailable });
      continue;
    }
    const sourceName = path.basename(plan.sourcePath);
    const needsAssocBaseline = sourceName === 'assoc.goose' || sourceName === 'assoc-hat-trie.goose' || sourceName === 'assoc-cedar-trie.goose' || sourceName === 'assoc-swiss.goose' || sourceName === 'assoc-haxmap.goose' || sourceName === 'assoc-judy.goose' ||
      (['repair-workload', 'repair-variant'].includes(mode) && ['assoc', 'assoc-small'].includes(plan.workload));
    if (needsAssocBaseline && !baselineOutput.has(plan.workload)) {
      failed.push({ workload: plan.workload, implementation: resultLabel(plan), reason: 'Go baseline did not run, so Goose output cannot be validated' });
      continue;
    }
    const expected = needsAssocBaseline ? baselineOutput.get(plan.workload) : expectedWorkloadOutput(plan.workload, plan);
    await measure(plan, expected);
  }
  if (selectiveModes.includes(mode) && !['v-refresh', 'javascript', 'goose-jit', 'goose-prime', 'prime-variants', 'prime-segmented-refresh', 'repair-workload', 'repair-variant'].includes(mode)) {
    const knownPlans = mainPlans();
    if (goosePath) knownPlans.push(...goosePlans(goosePath));
    compileMissingForWorkload(requestedWorkload, knownPlans);
  }
  deduplicateSharedCompileMeasurements(mainPlans());
  const failedKeys = new Set([...failed, ...skipped].map((item) =>
    `${item.workload}\u0000${normalizeResultLabel(item.workload, item.implementation)}`));
  const staleResultRows = results.filter((item) => failedKeys.has(`${item.workload}\u0000${item.label}`));
  if (staleResultRows.length) {
    const staleKeys = new Set(staleResultRows.map((item) => `${item.workload}\u0000${item.label}`));
    for (let index = results.length - 1; index >= 0; index -= 1) {
      if (staleKeys.has(`${results[index].workload}\u0000${results[index].label}`)) results.splice(index, 1);
    }
    process.stdout.write(`Removed ${staleResultRows.length} stale measurement row(s) that also failed or timed out.\n`);
  }
  const shouldUpdateReport = mode === 'render' || measuredThisRun.length > 0 || failed.length > 0 || currentSkips.length > 0 ||
    Boolean(priorForMode && results.length !== priorForMode.results.length);
  if (shouldUpdateReport) {
    writeResultsTsv(results, [...failed, ...skipped], date);
    const reportDate = results.map((row) => row.measuredOn).filter(Boolean).sort().at(-1) ?? date;
    generateCharts(reportDate);
    updateReadme(reportDate);
  }
  const reportSummary = mode === 'render' && requestedWorkload
    ? `${requestedWorkload} tables and charts regenerated from saved measurements`
    : shouldUpdateReport ? 'README and per-workload SVG charts updated' : 'no new work; existing README and charts retained';
  const skippedThisRun = currentSkips;
  process.stdout.write(`\nMeasured ${measuredThisRun.length} implementations in this run; failed ${failed.length}; skipped this run ${skippedThisRun.length}; ${results.length} measured rows retained in the README. ${reportSummary}.\n`);
  if (failed.length) {
    process.stdout.write('\nFailed variants:\n');
    for (const item of failed) process.stdout.write(`- ${item.workload}: ${item.implementation}: ${item.reason}\n`);
  }
  if (skippedThisRun.length) {
    process.stdout.write('\nSkipped variants:\n');
    for (const item of skippedThisRun) process.stdout.write(`- ${item.workload}: ${item.implementation}: ${item.reason}\n`);
  }
  if (retainedSkipCount) {
    process.stdout.write(`\nRetained ${retainedSkipCount} prior not-measured notes for variants not attempted in this run.\n`);
  }
}

try {
  await main();
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
