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
  { name: "assoc", source: "goose/assoc.goose", args: [], goBaseline: "assoc/map.go", buildArgs: ["--stack-reserve", "4G"] },
  { name: "assoc-small", source: "goose/assoc.goose", args: ["small"], goBaseline: "assoc-small/map.go" },
  { name: "num-comb", source: "goose/num-comb.goose", outputCheck: "sorted" },
  { name: "str-comb", source: "goose/str-comb.goose", outputCheck: "sorted" },
  { name: "prime", source: "goose/prime.goose", outputCheck: "no-error" },
];

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, encoding: "utf8", ...options });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status}`);
  return result;
}

async function inspect() {
  for (const path of ["Makefile", "scripts/repo.mjs", "README.md", "num-comb/comb.go", "str-comb/scomb.go", "prime/prime.go", "assoc/map.go", "assoc-small/map.go", "ser-deser/README.md", "ser-deser/json_test.go", "ser-deser/jsonlike_test.go", "ser-deser/msgp_test.go"]) {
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

async function bench() {
  const goose = await compiler();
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
    for (let repetition = 1; repetition <= repetitions; repetition++) {
      const start = process.hrtime.bigint();
      const result = spawnSync(binary, item.args ?? [], { cwd: root, encoding: "utf8" });
      samples.push(Number(process.hrtime.bigint() - start) / 1e9);
      if (result.stdout) process.stdout.write(result.stdout);
      if (result.stderr) process.stderr.write(result.stderr);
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
    const sortedSamples = [...samples].sort((a, b) => a - b);
    results.push({
      benchmark: item.name,
      median: sortedSamples[Math.floor(sortedSamples.length / 2)],
      min: sortedSamples[0],
      max: sortedSamples.at(-1),
    });
  }
  process.stdout.write(`\nGoose measurements (${new Date().toISOString()}, median of ${repetitions} runs):\n`);
  for (const row of results) {
    process.stdout.write(`${row.benchmark}: median ${row.median.toFixed(3)} s; min ${row.min.toFixed(3)} s; max ${row.max.toFixed(3)} s\n`);
  }
}

const command = process.argv[2];
if (command === "inspect") await inspect();
else if (command === "toolchain") await toolchain();
else if (command === "check") await check();
else if (command === "resources") await resources();
else if (command === "bench") await bench();
else throw new Error("Usage: node scripts/goose.mjs inspect|toolchain|check|resources|bench");
