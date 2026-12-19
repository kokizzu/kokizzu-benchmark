import { createHash } from "node:crypto";
import { access, chmod, lstat, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { errorResponseSmoke, frameSmokeServer, run, runWebSocketLoad, smokeServer } from "./wsbench-common.mjs";

const root = resolve(import.meta.dirname, "..");
const wsbenchRoot = `${root}/wsbench`;
const clientSource = "go-gorilla-client.go";
const runCount = 3;
const serverDefinitions = [
  { name: "nbio", source: "go-nbio-server.go", version: "NBIO v1.6.8" },
  { name: "fib", source: "go-fib-server.go", version: "Fib v1.13.0" },
];

async function goBuildRoot() {
  const path = await mkdtemp(join(tmpdir(), "kokizzu-wsbench-go-"));
  await chmod(path, 0o700);
  return path;
}

function cleanupPaths() {
  const buildRoot = process.env.WSBENCH_GO_BUILD_ROOT;
  const scratchRoot = process.env.WSBENCH_GO_SCRATCH_ROOT;
  const planPath = process.env.WSBENCH_GO_CLEAN_PLAN;
  if (!buildRoot || !scratchRoot || !planPath) {
    throw new Error("Set WSBENCH_GO_BUILD_ROOT, WSBENCH_GO_SCRATCH_ROOT, and WSBENCH_GO_CLEAN_PLAN to the reviewed temporary paths.");
  }
  const paths = {
    buildRoot: resolve(buildRoot),
    scratchRoot: resolve(scratchRoot),
    planPath: resolve(planPath),
  };
  const tempRoot = resolve(tmpdir());
  if (dirname(paths.buildRoot) !== tempRoot || !/^kokizzu-wsbench-go-[a-z0-9]+$/i.test(basename(paths.buildRoot))) {
    throw new Error("Refusing to clean a build directory outside the expected task-owned /tmp prefix.");
  }
  if (dirname(paths.scratchRoot) !== tempRoot || !/^codex-fib-migration-[a-f0-9-]+$/i.test(basename(paths.scratchRoot))) {
    throw new Error("Refusing to clean a scratch directory outside the expected task-owned /tmp prefix.");
  }
  if (dirname(paths.planPath) !== tempRoot || !/^wsbench-go-cleanup-plan-[a-f0-9-]+\.json$/i.test(basename(paths.planPath))) {
    throw new Error("Refusing a cleanup plan outside the expected private /tmp path.");
  }
  if (paths.buildRoot === paths.scratchRoot || paths.planPath === paths.buildRoot || paths.planPath === paths.scratchRoot) {
    throw new Error("Cleanup targets must be distinct paths.");
  }
  return paths;
}

async function cleanupSnapshot(root) {
  const rootStat = await lstat(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
    throw new Error("Cleanup target is not a real directory: " + root);
  }
  const entries = [];
  async function visit(directory, relativeDirectory) {
    const names = (await readdir(directory)).sort();
    for (const name of names) {
      const path = join(directory, name);
      const info = await lstat(path);
      if (info.isSymbolicLink() || (!info.isDirectory() && !info.isFile())) {
        throw new Error("Unsupported entry in cleanup target: " + path);
      }
      const relativePath = relativeDirectory ? relativeDirectory + "/" + name : name;
      entries.push({
        path: relativePath,
        kind: info.isDirectory() ? "directory" : "file",
        bytes: info.size,
        modifiedMs: info.mtimeMs,
      });
      if (info.isDirectory()) await visit(path, relativePath);
    }
  }
  await visit(root, "");
  const bytes = entries.reduce((sum, entry) => sum + (entry.kind === "file" ? entry.bytes : 0), 0);
  const files = entries.filter((entry) => entry.kind === "file").length;
  const manifest = createHash("sha256").update(JSON.stringify(entries)).digest("hex");
  return { root, entries: entries.length, files, bytes, manifest };
}

async function planCleanup() {
  const paths = cleanupPaths();
  const targets = await Promise.all([paths.buildRoot, paths.scratchRoot].map(cleanupSnapshot));
  const plan = { version: 1, ...paths, targets };
  await writeFile(paths.planPath, JSON.stringify(plan, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  process.stdout.write("Reviewed cleanup selection:\n");
  for (const target of targets) {
    process.stdout.write("- " + target.root + " (" + target.files + " files, " + target.entries + " total entries, " + target.bytes + " bytes; manifest " + target.manifest + ")\n");
  }
  process.stdout.write("- " + paths.planPath + " (one-use plan receipt; removed after apply)\n");
  process.stdout.write("Apply this exact plan with make wsbench-go-clean-apply and the same WSBENCH_GO_* paths.\n");
}

async function applyCleanup() {
  const paths = cleanupPaths();
  const plan = JSON.parse(await readFile(paths.planPath, "utf8"));
  if (plan.version !== 1 || plan.buildRoot !== paths.buildRoot || plan.scratchRoot !== paths.scratchRoot || plan.planPath !== paths.planPath) {
    throw new Error("The cleanup plan does not match the current requested paths.");
  }
  for (const planned of plan.targets) {
    let current;
    try {
      current = await cleanupSnapshot(planned.root);
    } catch (error) {
      if (error?.code === "ENOENT") continue;
      throw error;
    }
    if (JSON.stringify(current) !== JSON.stringify(planned)) {
      throw new Error("Cleanup target changed after review; refusing to remove it: " + planned.root);
    }
  }
  for (const planned of plan.targets) await rm(planned.root, { recursive: true, force: true });
  for (const planned of plan.targets) {
    try {
      await lstat(planned.root);
      throw new Error("Cleanup target remains after removal: " + planned.root);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
  await rm(paths.planPath);
  process.stdout.write("Removed the reviewed temporary directories and one-use plan:\n");
  for (const planned of plan.targets) process.stdout.write("- " + planned.root + "\n");
  process.stdout.write("- " + paths.planPath + "\n");
}

function go(args) {
  return run("go", args, { cwd: wsbenchRoot });
}

async function updateModules() {
  go(["mod", "tidy"]);
}

async function build() {
  const reuseBuildRoot = process.env.WSBENCH_GO_BUILD_ROOT;
  const buildRoot = reuseBuildRoot ? resolve(reuseBuildRoot) : await goBuildRoot();
  const goVersion = go(["version"]).stdout.trim();
  const clientBinary = `${buildRoot}/gorilla-client`;
  if (!reuseBuildRoot) go(["build", "-o", clientBinary, clientSource]);

  const servers = new Map();
  for (const definition of serverDefinitions) {
    const binary = `${buildRoot}/${definition.name}-server`;
    if (!reuseBuildRoot) go(["build", "-o", binary, definition.source]);
    servers.set(definition.name, { ...definition, binary, goVersion });
  }
  if (reuseBuildRoot) {
    await Promise.all([clientBinary, ...[...servers.values()].map((server) => server.binary)].map((path) => access(path)));
    process.stdout.write("Reusing Go build artifacts: " + buildRoot + "\n");
  }
  process.stdout.write(`Go server and client binaries built with ${goVersion}.\n`);
  process.stdout.write(`Private build artifacts: ${buildRoot}\n`);
  return { buildRoot, clientBinary, goVersion, servers };
}

async function check() {
  const built = await build();
  for (const server of built.servers.values()) {
    await smokeServer({
      serverBinary: server.binary,
      serverCwd: wsbenchRoot,
      serverName: server.name,
    });
    await errorResponseSmoke({
      serverBinary: server.binary,
      serverArgs: ["-error-before-upgrade"],
      serverCwd: wsbenchRoot,
      serverName: server.name,
    });
  }
  await frameSmokeServer({
    serverBinary: built.servers.get("fib").binary,
    serverCwd: wsbenchRoot,
    serverName: "fib",
  });
  process.stdout.write("Both Go server paths passed text/binary echo and error-before-upgrade checks; Fib frame mode passed fragmented-message checks.\n");
}

async function compare() {
  const built = await build();
  const nbio = built.servers.get("nbio");
  const fib = built.servers.get("fib");
  const order = [nbio, fib, fib, nbio, nbio, fib];
  const results = [];
  const runNumbers = new Map();

  for (let index = 0; index < order.length; index++) {
    const server = order[index];
    const pair = Math.floor(index / 2) + 1;
    const serverRun = (runNumbers.get(server.name) ?? 0) + 1;
    runNumbers.set(server.name, serverRun);
    process.stdout.write(`\n=== Pair ${pair}, ${server.name} run ${serverRun}/${runCount} ===\n`);
    const result = await runWebSocketLoad({
      serverBinary: server.binary,
      serverCwd: wsbenchRoot,
      serverName: server.name,
      serverVersion: `${server.goVersion}; ${server.version}`,
      clientBinary: built.clientBinary,
      clientCwd: wsbenchRoot,
      clientVersion: `${built.goVersion}; Gorilla WebSocket v1.5.3`,
    });
    results.push({ pair, ...result });
  }

  const meanOf = (name, field) => results
    .filter((result) => result.serverName === name)
    .reduce((sum, result) => sum + result[field], 0) / runCount;
  process.stdout.write("\nThree-run summary (arithmetic mean of each run's last-five-sample metrics):\n");
  process.stdout.write("implementation\tmean RPS\tmean latency ms\tmax latency ms\tpeak RSS MiB\tCPU cores\twall seconds\n");
  for (const server of [nbio, fib]) {
    const rows = results.filter((result) => result.serverName === server.name);
    for (const row of rows) {
      process.stdout.write(`${server.name} pair ${row.pair}\t${row.meanRPS.toFixed(2)}\t${row.meanLatencyMs.toFixed(2)}\t${row.maxLatencyMs.toFixed(2)}\t${row.peakRSSMiB.toFixed(1)}\t${row.meanCpuCores.toFixed(2)}\t${row.wallSeconds.toFixed(1)}\n`);
    }
    process.stdout.write(`${server.name} mean\t${meanOf(server.name, "meanRPS").toFixed(2)}\t${meanOf(server.name, "meanLatencyMs").toFixed(2)}\t${meanOf(server.name, "maxLatencyMs").toFixed(2)}\t${meanOf(server.name, "peakRSSMiB").toFixed(1)}\t${meanOf(server.name, "meanCpuCores").toFixed(2)}\t${meanOf(server.name, "wallSeconds").toFixed(1)}\n`);
  }
  process.stdout.write(`\nWorkload: ${runCount} runs per implementation, alternating pair order; 10,000 clients; each sends binary and text messages then sleeps 100 ms; 13-second launch window.\n`);
  process.stdout.write("Private build artifacts are retained at the path printed above for review and cleanup.\n");
}

const command = process.argv[2];
if (command === "tidy") await updateModules();
else if (command === "check") await check();
else if (command === "compare") await compare();
else if (command === "clean-plan") await planCleanup();
else if (command === "clean-apply") await applyCleanup();
else throw new Error("Usage: wsbench-go.mjs tidy|check|compare|clean-plan|clean-apply");
