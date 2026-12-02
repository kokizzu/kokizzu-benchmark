import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const [action, pidText] = process.argv.slice(2);
if (action === 'plan' || action === 'stop') {
  if (!/^\d+$/.test(pidText ?? '')) throw new Error('Usage: make benchmark-process-status ACTION=plan|stop PID=<pid>');
  const pid = Number(pidText);
  const cmdline = readFileSync(`/proc/${pid}/cmdline`).toString().split('\0').filter(Boolean);
  const executable = cmdline[0] ?? '';
  const allowedExecutables = new Set([
    'assoc-assoc-go-cornelkhashmap-hashmap.go-bin',
    'assoc-assoc-go-haxmap-haxmap.go-bin',
    'assoc-assoc-go-swiss-swiss.go-bin',
  ]);
  if (!allowedExecutables.has(basename(executable)) || !executable.startsWith('/tmp/kokizzu-benchmark-rerun-')) {
    throw new Error(`PID ${pid} is not a reviewed Go map benchmark process: ${cmdline.join(' ')}`);
  }
  if (action === 'plan') {
    console.log(`Planned action: send SIGTERM to PID ${pid}`);
    console.log(`Executable: ${executable}`);
    console.log(`Arguments: ${cmdline.slice(1).join(' ') || '(none)'}`);
  } else {
    process.kill(pid, 'SIGTERM');
    console.log(`Sent SIGTERM to reviewed benchmark PID ${pid}: ${executable}`);
  }
  process.exit(0);
}

const result = spawnSync('ps', ['-eo', 'pid,ppid,rss,vsz,etime,comm,args'], { encoding: 'utf8' });
if (result.error || result.status !== 0) throw new Error(`could not read process status: ${result.error?.message ?? result.stderr ?? ''}`);
const lines = (result.stdout ?? '').split(/\r?\n/);
const matches = lines.slice(1).filter((line) => /benchmark-all\.mjs assoc|benchmark-all\.mjs render|go-cornelkhashmap|go-haxmap|go-swiss|prlimit.*benchmark/i.test(line));
console.log('PID PPID RSS_KiB VSZ_KiB ELAPSED COMMAND');
for (const line of matches) console.log(line.trim());
if (!matches.length) console.log('No matching benchmark process is active.');
