import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { accessSync, constants, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = process.env.HOME;
if (!home) throw new Error('HOME is required for user-local toolchain installation');
const mode = process.argv[2] ?? 'plan';
const installRoot = path.join(home, '.local', 'opt', 'kokizzu-benchmark-toolchains');
const binRoot = path.join(home, 'go', 'bin');
const juliaArchive = 'julia-1.13.4-linux-x86_64.tar.gz';
const nimArchive = 'nim-2.4.2-linux_x64.tar.xz';
const crystalArchive = 'crystal-1.22.3-1-linux-x86_64-bundled.tar.gz';
const zigTool = {
  name: 'zig', version: '0.17.1', archive: 'zig-x86_64-linux-0.17.1.tar.xz',
  url: 'https://ziglang.org/download/0.17.1/zig-x86_64-linux-0.17.1.tar.xz',
  indexUrl: 'https://ziglang.org/download/index.json', jsonVersion: '0.17.1', jsonTarget: 'x86_64-linux',
  binary: ['zig'], args: ['version'],
};
const tools = [
  {
    name: 'julia', version: '1.13.4', archive: juliaArchive,
    url: `https://julialang-s3.julialang.org/bin/linux/x64/1.13/${juliaArchive}`,
    checksumUrl: 'https://julialang-s3.julialang.org/bin/checksums/julia-1.13.4.sha256',
    binary: ['bin', 'julia'], args: ['--version'],
  },
  {
    name: 'nim', version: '2.4.2', archive: nimArchive,
    url: `https://nim-lang.org/download/${nimArchive}`,
    checksumUrl: `https://nim-lang.org/download/${nimArchive}.sha256`,
    binary: ['bin', 'nim'], args: ['--version'],
  },
  {
    name: 'crystal', version: '1.22.3', archive: crystalArchive,
    url: `https://github.com/crystal-lang/crystal/releases/download/1.22.3/${crystalArchive}`,
    apiUrl: 'https://api.github.com/repos/crystal-lang/crystal/releases/tags/1.22.3',
    assetName: crystalArchive,
    binary: ['bin', 'crystal'], args: ['version'], stripComponents: 2,
  },
];

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8', timeout: 10 * 60 * 1000, maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed: ${result.error?.message ?? result.stderr ?? result.stdout ?? `exit ${result.status}`}`);
  }
  return result.stdout ?? '';
}

function findExecutable(name) {
  for (const directory of (process.env.PATH ?? '').split(path.delimiter)) {
    const candidate = path.join(directory, name);
    if (existsSync(candidate)) return realpathSync(candidate);
  }
  return null;
}

function inspectVCheckout() {
  const executable = findExecutable('v');
  if (!executable) throw new Error('V compiler is not on PATH');
  const checkout = path.dirname(executable);
  const remote = run('git', ['-C', checkout, 'remote', 'get-url', 'origin']).trim();
  const branch = run('git', ['-C', checkout, 'branch', '--show-current']).trim();
  const dirty = run('git', ['-C', checkout, 'status', '--porcelain']).trim();
  const officialRemotes = new Set([
    'git@github.com:vlang/v.git',
    'ssh://git@github.com/vlang/v',
    'ssh://git@github.com/vlang/v.git',
    'https://github.com/vlang/v.git',
    'https://github.com/vlang/v',
  ]);
  if (!officialRemotes.has(remote) || branch !== 'master' || dirty) {
    throw new Error(`Refusing to update V checkout unless it is clean on official master (remote=${remote}, branch=${branch}, dirty=${dirty ? 'yes' : 'no'})`);
  }
  accessSync(checkout, constants.W_OK);
  return { executable, checkout };
}

function currentVersion(tool, binaryPath) {
  if (!existsSync(binaryPath)) return null;
  const result = spawnSync(binaryPath, tool.args, { encoding: 'utf8', timeout: 10_000 });
  if (result.error || result.status !== 0) {
    throw new Error(`${binaryPath} ${tool.args.join(' ')} failed: ${result.error?.message ?? result.stderr ?? result.stdout ?? `exit ${result.status}`}`);
  }
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
  const reported = output.split(/\r?\n/).find(Boolean)?.trim() ?? null;
  if (!reported) throw new Error(`${binaryPath} ${tool.args.join(' ')} exited ${result.status} without version output (signal=${result.signal ?? 'none'}, stdout=${JSON.stringify(result.stdout ?? '')}, stderr=${JSON.stringify(result.stderr ?? '')})`);
  return reported;
}

async function getExpectedDigest(tool) {
  if (tool.indexUrl) {
    const response = await fetch(tool.indexUrl, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`Official toolchain index returned HTTP ${response.status}`);
    const index = await response.json();
    const release = index[tool.jsonVersion];
    const asset = release?.[tool.jsonTarget];
    if (release?.version !== tool.version || asset?.tarball !== tool.url || !/^[0-9a-f]{64}$/i.test(asset?.shasum ?? '')) {
      throw new Error(`Official Zig index has no matching SHA-256 for ${tool.archive}`);
    }
    return asset.shasum.toLowerCase();
  }
  if (tool.apiUrl) {
    const response = await fetch(tool.apiUrl, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`GitHub release metadata returned HTTP ${response.status}`);
    const release = await response.json();
    if (release.tag_name !== tool.version || release.draft || release.prerelease || !release.immutable) {
      throw new Error(`Unexpected Crystal release metadata for ${tool.version}`);
    }
    const asset = release.assets?.find((item) => item.name === tool.assetName);
    if (!asset?.digest?.startsWith('sha256:') || asset.browser_download_url !== tool.url) {
      throw new Error(`Official Crystal release has no matching SHA-256 asset digest for ${tool.archive}`);
    }
    return asset.digest.slice('sha256:'.length);
  }
  const response = await fetch(tool.checksumUrl, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Official checksum file returned HTTP ${response.status}`);
  const body = await response.text();
  const line = body.split(/\r?\n/).find((item) => item.includes(tool.archive));
  const digest = line?.match(/[0-9a-f]{64}/i)?.[0]?.toLowerCase();
  if (!digest) throw new Error(`Official checksum file does not contain a SHA-256 for ${tool.archive}`);
  return digest;
}

async function download(url, destination) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10 * 60 * 1000) });
  if (!response.ok) throw new Error(`Download returned HTTP ${response.status}: ${url}`);
  writeFileSync(destination, Buffer.from(await response.arrayBuffer()), { flag: 'wx' });
}

function ensureSymlink(target, link) {
  mkdirSync(path.dirname(link), { recursive: true });
  try {
    const stat = lstatSync(link);
    if (stat.isSymbolicLink() && realpathSync(link) === target) return;
    throw new Error(`Refusing to replace existing path: ${link}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  symlinkSync(target, link);
}

async function installTool(tool) {
  const destination = path.join(installRoot, `${tool.name}-${tool.version}`);
  const binary = path.join(destination, ...tool.binary);
  const link = path.join(binRoot, tool.name);
  if (existsSync(destination)) {
    const version = currentVersion(tool, binary);
    if (!version?.includes(tool.version)) throw new Error(`Install path exists but is not ${tool.name} ${tool.version}: ${destination}`);
    ensureSymlink(binary, link);
    console.log(`${tool.name} ${tool.version} already installed at ${destination}`);
    return;
  }
  try { lstatSync(link); throw new Error(`Refusing to replace existing path: ${link}`); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }

  const downloadDir = path.join(installRoot, '.downloads');
  mkdirSync(downloadDir, { recursive: true });
  const downloadStage = mkdtempSync(path.join(downloadDir, `${tool.name}-download-`));
  const archivePath = path.join(downloadStage, tool.archive);
  const stage = mkdtempSync(path.join(installRoot, `.${tool.name}-stage-`));
  try {
    const expected = await getExpectedDigest(tool);
    await download(tool.url, archivePath);
    const actual = createHash('sha256').update(readFileSync(archivePath)).digest('hex');
    if (actual !== expected) throw new Error(`${tool.name} archive SHA-256 mismatch: expected ${expected}, got ${actual}`);
    const compressionFlag = tool.archive.endsWith('.xz') ? '-xJf' : '-xzf';
    run('/usr/bin/tar', [compressionFlag, archivePath, '-C', stage, `--strip-components=${tool.stripComponents ?? 1}`]);
    const stagedBinary = path.join(stage, ...tool.binary);
    if (!existsSync(stagedBinary)) {
      const listFlag = tool.archive.endsWith('.xz') ? '-tJf' : '-tzf';
      const entries = run('/usr/bin/tar', [listFlag, archivePath]).split(/\r?\n/).filter(Boolean).slice(0, 30);
      throw new Error(`${tool.name} archive does not contain expected ${tool.binary.join('/')}; first entries: ${entries.join(', ')}`);
    }
    const reported = currentVersion(tool, stagedBinary);
    if (!reported?.includes(tool.version)) throw new Error(`${tool.name} version check failed: ${reported ?? 'no version output'}`);
    renameSync(stage, destination);
    ensureSymlink(binary, link);
    console.log(`Installed ${tool.name} ${tool.version}: ${reported}`);
  } catch (error) {
    rmSync(stage, { recursive: true, force: true });
    throw error;
  } finally {
    rmSync(downloadStage, { recursive: true, force: true });
  }
}

if (mode === 'plan') {
  const v = inspectVCheckout();
  console.log(`V update: ${v.executable} (${v.checkout}), clean official master; no sudo required`);
  console.log(`User-local install root: ${installRoot}`);
  console.log(`Command links: ${binRoot}/julia, ${binRoot}/nim, ${binRoot}/crystal`);
  for (const tool of tools) console.log(`- ${tool.name} ${tool.version}: ${tool.url}`);
  const disk = spawnSync('df', ['-Pk', home], { encoding: 'utf8' });
  const availableKiB = Number((disk.stdout ?? '').trim().split(/\r?\n/).at(-1)?.trim().split(/\s+/)[3]);
  console.log(`Available disk space: ${Number.isFinite(availableKiB) ? `${(availableKiB / 1024 ** 2).toFixed(1)} GiB` : 'unknown'}`);
  process.exit(0);
}

if (mode === 'update-v') {
  const { executable, checkout } = inspectVCheckout();
  const before = run(executable, ['version'], { cwd: checkout }).trim().split(/\r?\n/)[0];
  if (before.includes('0.5.2')) {
    console.log(`V is already current: ${before}`);
    process.exit(0);
  }
  // `v up` must compile its vup.v helper with the installed compiler first;
  // older checkouts can fail there before reaching the update. This checkout
  // was verified clean on the official master branch above, so fast-forward
  // it directly, then use V's normal Makefile bootstrap to rebuild the binary.
  run('git', ['-C', checkout, 'pull', '--ff-only', 'origin', 'master'], { cwd: checkout });
  run('make', ['-C', checkout], { cwd: checkout });
  const after = run(executable, ['version'], { cwd: checkout }).trim().split(/\r?\n/)[0];
  if (!after.includes('0.5.2')) throw new Error(`V update did not reach official 0.5.2: ${after}`);
  console.log(`Updated V: ${before} -> ${after}`);
  process.exit(0);
}

if (mode === 'install') {
  if (process.platform !== 'linux' || process.arch !== 'x64') throw new Error(`Pinned user-local archives are for Linux x86_64, got ${process.platform} ${process.arch}`);
  mkdirSync(installRoot, { recursive: true });
  accessSync(installRoot, constants.W_OK);
  for (const tool of tools) await installTool(tool);
  console.log(`All compilers installed under ${installRoot}; commands are linked in ${binRoot}. Add ${binRoot} to PATH for interactive shells.`);
  process.exit(0);
}

if (mode === 'install-zig') {
  if (process.platform !== 'linux' || process.arch !== 'x64') throw new Error(`Pinned Zig archive is for Linux x86_64, got ${process.platform} ${process.arch}`);
  mkdirSync(installRoot, { recursive: true });
  accessSync(installRoot, constants.W_OK);
  await installTool(zigTool);
  console.log(`Zig ${zigTool.version} is installed under ${installRoot}; command link: ${binRoot}/zig`);
  process.exit(0);
}

if (mode === 'verify') {
  for (const tool of tools) {
    const binary = path.join(installRoot, `${tool.name}-${tool.version}`, ...tool.binary);
    const version = currentVersion(tool, binary);
    if (!version?.includes(tool.version)) throw new Error(`${tool.name} ${tool.version} is not installed`);
    console.log(version);
  }
  process.exit(0);
}

if (mode === 'verify-zig') {
  const binary = path.join(installRoot, `zig-${zigTool.version}`, ...zigTool.binary);
  const version = currentVersion(zigTool, binary);
  if (!version?.includes(zigTool.version)) throw new Error(`Zig ${zigTool.version} is not installed`);
  const link = path.join(binRoot, 'zig');
  if (!existsSync(link) || realpathSync(link) !== realpathSync(binary)) throw new Error(`Zig command link is missing or points elsewhere: ${link}`);
  console.log(version);
  process.exit(0);
}

throw new Error('Usage: make benchmark-toolchains-plan | make benchmark-update-v | make benchmark-install-toolchains | make benchmark-toolchains-verify | make benchmark-install-zig | make benchmark-zig-verify');
