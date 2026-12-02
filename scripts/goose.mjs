import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";

const root = resolve(import.meta.dirname, "..");
const tmpRoot = "/tmp/kokizzu-goose-v2026.4";
const archive = `${tmpRoot}.tar.gz`;
const gooseURL = "https://github.com/aardappel/goose/releases/download/v2026.4/goose-v2026.4-linux-x64.tar.gz";
const gooseSHA256 = "559ad7572df89fcd1273512d8679528bcdf876c252ec1f31608d3808b24125b3";
const workloads = [
  { name: "assoc", source: "assoc/assoc.goose", args: [], goBaseline: "assoc/map.go", buildArgs: ["--stack-reserve", "4G"] },
  { name: "assoc-small", source: "assoc/assoc.goose", args: ["small"], goBaseline: "assoc-small/map.go" },
  { name: "num-comb", source: "num-comb/num-comb.goose", outputCheck: "sorted" },
  { name: "str-comb", source: "str-comb/str-comb.goose", outputCheck: "sorted" },
  { name: "prime", source: "prime/prime.goose", outputCheck: "no-error" },
];

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, encoding: "utf8", ...options });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status}`);
  return result;
}

async function inspect() {
  for (const path of ["Makefile", "README.md", "scripts/goose.mjs", "scripts/repo.mjs", "num-comb/comb.go", "str-comb/scomb.go", "prime/prime.go", "assoc/map.go", "assoc-small/map.go", "ser-deser/README.md", "ser-deser/json_test.go", "ser-deser/jsonlike_test.go", "ser-deser/msgp_test.go"]) {
    process.stdout.write(`\n===== ${path} =====\n`);
    process.stdout.write(await readFile(join(root, path), "utf8"));
  }
  const goFiles = [];
  async function collect(dir, relative = "", depth = 0) {
    if (depth > 4) return;
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "vendor") continue;
      const rel = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isFile() && entry.name.endsWith(".go")) goFiles.push(rel);
      else if (entry.isDirectory()) await collect(join(dir, entry.name), rel, depth + 1);
    }
  }
  await collect(root);
  process.stdout.write(`\n===== Go source inventory (${goFiles.length}) =====\n${goFiles.sort().join("\n")}\n`);
  try {
    const memory = await readFile("/proc/meminfo", "utf8");
    const summary = memory.split("\n").filter((line) => /^(MemTotal|MemAvailable|SwapTotal|SwapFree):/.test(line));
    process.stdout.write(`\n===== host memory =====\n${summary.join("\n")}\n`);
  } catch {}
}

async function shellAliases() {
  const configPath = "/home/kyz/.zshrc";
  const config = await readFile(configPath, "utf8");
  const candidates = config.split("\n").filter((line) => /^\s*alias\b/i.test(line) && /\b(time|mem|ram|memory|measure|benchmark|bench|perf|stat)\b/i.test(line));
  process.stdout.write(`Timing and memory aliases in ${configPath}:\n`);
  process.stdout.write(candidates.length ? `${candidates.join("\n")}\n` : "(no matching alias definitions)\n");
}

async function findGoose(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = await findGoose(path);
      if (found) return found;
    } else if (entry.name === "goose") {
      const info = await stat(path);
      if (info.isFile()) return path;
    }
  }
  return null;
}

async function toolchain() {
  await mkdir(tmpRoot, { recursive: true });
  let executable = await findGoose(tmpRoot);
  if (!executable) {
    const response = await fetch(gooseURL, { redirect: "follow" });
    if (!response.ok || !response.body) throw new Error(`Goose release download failed: HTTP ${response.status}`);
    await pipeline(response.body, createWriteStream(archive));
    const bytes = await readFile(archive);
    const actual = createHash("sha256").update(bytes).digest("hex");
    if (actual !== gooseSHA256) throw new Error(`Goose archive checksum mismatch: ${actual}`);
    execFileSync("tar", ["-xzf", archive, "-C", tmpRoot], { stdio: "inherit" });
    executable = await findGoose(tmpRoot);
    if (!executable) throw new Error("Verified Goose archive did not contain a goose executable");
  }
  process.env.PATH = `${dirname(executable)}:${process.env.PATH ?? ""}`;
  run(executable, ["version"]);
  run(executable, ["toolchain"]);
}

async function compiler() {
  const executable = await findGoose(tmpRoot);
  if (!executable) throw new Error("Goose compiler missing; run `make goose-toolchain` first");
  return executable;
}

async function check() {
  const goose = await compiler();
  for (const item of workloads) run(goose, ["check", item.source]);
}

async function resources() {
  const memory = await readFile("/proc/meminfo", "utf8");
  const summary = memory.split("\n").filter((line) => /^(MemTotal|MemAvailable|SwapTotal|SwapFree):/.test(line));
  process.stdout.write(`${summary.join("\n")}\n`);
}

function summarize(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  return { median: sorted[Math.floor(sorted.length / 2)], min: sorted[0], max: sorted.at(-1) };
}

async function bench() {
  const goose = await compiler();
  const gccVersion = execFileSync("gcc", ["-dumpfullversion"], { cwd: root, encoding: "utf8" }).trim();
  const results = [];
  const repetitions = 3;
  const requested = process.argv[3];
  const selected = requested ? workloads.filter((item) => item.name === requested) : workloads;
  if (!selected.length) throw new Error(`Unknown workload: ${requested}`);
  for (const item of selected) {
    const binary = join(tmpRoot, item.name);
    run(goose, ["build", ...(item.buildArgs ?? []), "-o", binary, item.source]);
    let expectedOutput;
    if (item.goBaseline) {
      expectedOutput = execFileSync("go", ["run", item.goBaseline], { cwd: root, encoding: "utf8" });
    }
    const samples = [];
    const cpuSamples = [];
    const memorySamples = [];
    for (let repetition = 1; repetition <= repetitions; repetition++) {
      const result = spawnSync("/usr/bin/time", ["-f", "\nCPU: %Us\tReal: %es\tRAM: %MKB", binary, ...(item.args ?? [])], { cwd: root, encoding: "utf8" });
      const measurement = /CPU:\s*([\d.]+)s\s+Real:\s*([\d.]+)s\s+RAM:\s*(\d+)KB\s*$/.exec(result.stderr ?? "");
      if (!measurement) throw new Error(`${item.name} timing and RAM measurements missing from /usr/bin/time`);
      cpuSamples.push(Number(measurement[1]));
      samples.push(Number(measurement[2]));
      memorySamples.push(Number(measurement[3]) / 1024);
      if (result.stdout) process.stdout.write(result.stdout);
      const programStderr = (result.stderr ?? "").slice(0, measurement.index).trimEnd();
      if (programStderr) process.stderr.write(programStderr);
      if (result.status !== 0) throw new Error(`${item.name} exited with status ${result.status}`);
      if (expectedOutput !== undefined && result.stdout !== expectedOutput) {
        throw new Error(`${item.name} output differs from its Go baseline`);
      }
      if (item.outputCheck === "sorted" && result.stdout.includes("!")) {
        throw new Error(`${item.name} failed its sorted-order verification`);
      }
      if (item.outputCheck === "no-error" && result.stdout.includes("!")) {
        throw new Error(`${item.name} printed an error marker`);
      }
      const status = expectedOutput !== undefined ? "matches Go baseline" : item.outputCheck ? "verified" : "completed";
      process.stdout.write(`${item.name} run ${repetition}: ${status}\n`);
    }
    const sizeBytes = (await stat(binary)).size;
    results.push({
      benchmark: item.name,
      duration: summarize(samples),
      cpu: summarize(cpuSamples),
      peakRSS: summarize(memorySamples),
      binaryKiB: sizeBytes / 1024,
    });
  }
  process.stdout.write(`\nGoose v2026.4 + GCC ${gccVersion} measurements (${new Date().toISOString()}, median of ${repetitions} runs):\n`);
  for (const row of results) {
    process.stdout.write(`${row.benchmark}: real ${row.duration.median.toFixed(3)} s (${row.duration.min.toFixed(3)}–${row.duration.max.toFixed(3)}); CPU ${row.cpu.median.toFixed(3)} s (${row.cpu.min.toFixed(3)}–${row.cpu.max.toFixed(3)}); RAM ${row.peakRSS.median.toFixed(2)} MiB (${row.peakRSS.min.toFixed(2)}–${row.peakRSS.max.toFixed(2)}); binary ${row.binaryKiB.toFixed(2)} KiB\n`);
  }
}

const command = process.argv[2];
if (command === "inspect") await inspect();
else if (command === "shell-aliases") await shellAliases();
else if (command === "toolchain") await toolchain();
else if (command === "check") await check();
else if (command === "resources") await resources();
else if (command === "bench") await bench();
else throw new Error("Usage: node scripts/goose.mjs inspect|shell-aliases|toolchain|check|resources|bench");
