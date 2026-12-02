import { spawnSync } from 'node:child_process';

const operation = process.argv[2] ?? 'verify';
if (operation !== 'verify') throw new Error('usage: make benchmark-dotnet-verify');

const result = spawnSync('dotnet', ['--list-sdks'], { encoding: 'utf8', timeout: 5000 });
if (result.error) throw new Error(`dotnet SDK not available: ${result.error.message}`);
if (result.status !== 0) throw new Error((result.stderr || result.stdout || 'dotnet --list-sdks failed').trim());

const versions = (result.stdout ?? '').split(/\r?\n/)
  .map((line) => line.trim().match(/^(\d+\.\d+\.\d+(?:-[\w.-]+)?)/)?.[1])
  .filter(Boolean);
const dotnet11 = versions.filter((version) => version.startsWith('11.'))
  .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
if (!dotnet11.length) {
  console.error('FAIL .NET 11 SDK is not installed; no downloads were attempted.');
  process.exitCode = 1;
} else {
  console.log(`PASS .NET 11 SDK available: ${dotnet11.at(-1)} (no package dependencies required)`);
}
