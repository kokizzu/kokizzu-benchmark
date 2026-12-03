import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const memoryLimitBytes = 32 * 1024 ** 3;
const sampleTimeoutMs = 10 * 60 * 1000;
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kokizzu-benchmark-v-verify-'));
const offlineEnv = { ...process.env, GO111MODULE: 'off', GOPROXY: 'off', GOSUMDB: 'off', GOTOOLCHAIN: 'local' };
const workloads = [
  { name: 'assoc', source: 'map.v', baseline: 'map.go', title: 'Associative map', measureMemory: true },
  { name: 'assoc-small', source: 'map.v', baseline: 'map.go', title: 'Associative map (small)', measureMemory: true },
  { name: 'num-comb', source: 'comb.v', baseline: 'comb.go', title: 'Numeric comb sort' },
  { name: 'str-comb', source: 'scomb.v', baseline: 'scomb.go', title: 'String comb sort' },
];

function findExecutable(name) {
  for (const directory of (process.env.PATH ?? '').split(path.delimiter)) {
    const candidate = path.join(directory, name);
    if (fs.existsSync(candidate)) return fs.realpathSync(candidate);
  }
  throw new Error(`${name} is not on PATH`);
}

function run(command, args, cwd, timeout = sampleTimeoutMs) {
  const result = spawnSync(command, args, {
    cwd,
    env: offlineEnv,
    encoding: 'utf8',
    timeout,
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed: ${result.error?.message ?? `${result.stderr ?? result.stdout ?? ''} (exit ${result.status})`}`);
  }
  return result;
}

function previousPeakMiB(workload, title, readme) {
  const marker = `### ${title}`;
  const start = readme.indexOf(marker);
  if (start < 0) return null;
  const end = readme.indexOf('\n### ', start + marker.length);
  const section = readme.slice(start, end < 0 ? undefined : end);
  const line = section.split(/\r?\n/).find((item) => item.startsWith('| V · built-in map |'));
  if (!line) return null;
  const headerLine = section.split(/\r?\n/).find((item) => item.startsWith('| Implementation |'));
  if (!headerLine) return null;
  const headers = headerLine.split('|').slice(1, -1).map((cell) => cell.trim());
  const memoryIndex = headers.indexOf('Peak RAM (MiB)');
  if (memoryIndex < 0) return null;
  const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
  return Number(cells[memoryIndex]?.match(/^([\d.]+)/)?.[1]) || null;
}

function measure(binary, cwd) {
  const timeArgs = ['-f', 'CPU: %Us\tReal: %es\tRAM: %MKB'];
  const timeoutArgs = ['--signal=TERM', '--kill-after=5s', `${sampleTimeoutMs / 1000}s`];
  const args = ['/usr/bin/timeout', ...timeoutArgs, '/usr/bin/time', ...timeArgs, binary];
  const checked = run('/usr/bin/prlimit', [`--as=${memoryLimitBytes}`, '--', ...args], cwd, sampleTimeoutMs + 10_000);
  const timing = /CPU:\s*([\d.]+)s\s+Real:\s*([\d.]+)s\s+RAM:\s*(\d+)KB\s*$/.exec(checked.stderr ?? '');
  if (!timing) throw new Error('RSS measurement was missing');
  return {
    stdout: checked.stdout ?? '',
    cpu: Number(timing[1]),
    real: Number(timing[2]),
    peakMiB: Number(timing[3]) / 1024,
    peakKiB: Number(timing[3]),
  };
}

try {
  const v = findExecutable('v');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  let outputMismatch = false;
  for (const workload of workloads) {
    const directory = path.join(root, workload.name);
    const source = path.join(directory, workload.source);
    const binary = path.join(tmpRoot, workload.name);
    run(v, ['-prod', '-o', binary, source], root);
    const baseline = run('go', ['run', workload.baseline], directory).stdout ?? '';
    const result = workload.measureMemory
      ? measure(binary, directory)
      : run('/usr/bin/prlimit', [`--as=${memoryLimitBytes}`, '--', binary], directory).stdout ?? '';
    const vOutput = typeof result === 'string' ? result : result.stdout;
    const matches = vOutput === baseline;
    if (!matches) outputMismatch = true;
    const previous = previousPeakMiB(workload.name, workload.title, readme);
    const measured = typeof result === 'string' ? '' : `; sample peak RSS ${result.peakMiB.toFixed(2)} MiB (${result.peakKiB} KiB)`;
    console.log(`${matches ? 'PASS' : 'FAIL'} ${workload.name}: ${matches ? 'V output matches Go' : 'V output differs from Go'}${previous === null || !workload.measureMemory ? '' : `; old README RSS ${previous.toFixed(2)} MiB`}${measured}`);
    if (!matches) console.log(`  V:  ${JSON.stringify(vOutput)}\n  Go: ${JSON.stringify(baseline)}`);
  }
  if (outputMismatch) process.exitCode = 1;
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
