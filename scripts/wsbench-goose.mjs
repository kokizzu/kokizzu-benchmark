import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdir, readFile, readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const source = "wsbench/goose-ws-server.goose";
const gooseRoot = "/tmp/kokizzu-goose-v2026.4";
const buildRoot = "/tmp/kokizzu-wsbench-goose";
const liburingRoot = "/tmp/kokizzu-wsbench-liburing";
const liburingExtract = `${liburingRoot}/extract`;
const serverBinary = `${buildRoot}/goose-ws-server`;
const clientBinary = `${buildRoot}/gorilla-client`;
const host = "127.0.0.1:8888";
const packageRefs = ["github.com/kaitk/goose-http@v0.5.10", "github.com/kaitk/goose-hash@v0.0.4"];
const memoryLimitMiB = 32 * 1024;

async function findGoose(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      const found = await findGoose(path);
      if (found) return found;
    } else if (entry.name === "goose") {
      return path;
    }
  }
  return null;
}

async function compiler() {
  const executable = await findGoose(gooseRoot);
  if (!executable) throw new Error("Goose v2026.4 missing; run `make goose-toolchain` first");
  return executable;
}

async function findPath(dir, name) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.name === name) return path;
    if (entry.isDirectory()) {
      const found = await findPath(path, name);
      if (found) return found;
    }
  }
  return null;
}

async function liburingEnv() {
  const includePath = `${liburingExtract}/usr/include`;
  const libPath = await findPath(liburingExtract, "liburing.so");
  try {
    await stat(`${includePath}/liburing.h`);
    if (!libPath) throw new Error("liburing.so linker file missing from staged package");
  } catch {
    throw new Error("liburing development files not staged; run `make wsbench-goose-liburing` first");
  }
  const libDir = libPath.slice(0, libPath.lastIndexOf("/"));
  return {
    ...process.env,
    CPATH: [includePath, process.env.CPATH].filter(Boolean).join(":"),
    LIBRARY_PATH: [libDir, process.env.LIBRARY_PATH].filter(Boolean).join(":"),
    LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(":"),
  };
}

async function stageLiburing() {
  if (process.platform !== "linux") throw new Error("The local liburing staging target is for Linux");
  await mkdir(liburingRoot, { recursive: true });
  let debs = (await readdir(liburingRoot)).filter((name) => name.endsWith(".deb"));
  if (!debs.length) {
    process.stdout.write("Downloading liburing-dev from the configured apt repository into /tmp (no system install).\n");
    execFileSync("apt-get", ["download", "liburing-dev"], { cwd: liburingRoot, stdio: "inherit" });
    debs = (await readdir(liburingRoot)).filter((name) => name.endsWith(".deb"));
  }
  if (debs.length !== 1) throw new Error(`Expected exactly one staged .deb, found ${debs.length}`);
  const debPath = `${liburingRoot}/${debs[0]}`;
  const metadata = Object.fromEntries(execFileSync("dpkg-deb", ["-f", debPath, "Package", "Version", "Architecture"], { encoding: "utf8" })
    .trim().split("\n").map((line) => {
      const colon = line.indexOf(":");
      return [line.slice(0, colon), line.slice(colon + 1).trim()];
    }));
  const { Package: name, Version: version, Architecture: architecture } = metadata;
  const expectedArchitecture = process.arch === "x64" ? "amd64" : process.arch === "arm64" ? "arm64" : process.arch;
  if (name !== "liburing-dev" || architecture !== expectedArchitecture) {
    throw new Error(`Unexpected staged package: ${name} ${version} ${architecture}; expected liburing-dev for ${expectedArchitecture}`);
  }
  await mkdir(liburingExtract, { recursive: true });
  if (!await findPath(liburingExtract, "liburing.h")) {
    execFileSync("dpkg-deb", ["-x", debPath, liburingExtract], { stdio: "inherit" });
  }
  await liburingEnv();
  process.stdout.write(`Staged ${name} ${version} (${architecture}) at ${liburingExtract}; no system files changed.\n`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, encoding: "utf8", ...options });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status}`);
  return result;
}

async function fetchPackages() {
  const goose = await compiler();
  process.stdout.write(`Fetching the pinned Goose packages (source only): ${packageRefs.join(", ")}\n`);
  run(goose, ["fetch", source]);
}

async function checkSource() {
  const goose = await compiler();
  run(goose, ["check", "--offline", source]);
  process.stdout.write("Goose WebSocket server typecheck passed offline.\n");
}

async function buildServer() {
  const goose = await compiler();
  await mkdir(buildRoot, { recursive: true });
  run(goose, ["build", "--offline", "-o", serverBinary, source], { env: await liburingEnv() });
  process.stdout.write(`Built ${serverBinary}\n`);
}

function delay(ms) {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
}

async function connectWebSocket(timeoutMs = 30000) {
  const started = Date.now();
  let lastError = "not listening yet";
  while (Date.now() - started < timeoutMs) {
    const socket = new WebSocket(`ws://${host}/ws`);
    const result = await new Promise((resolveResult) => {
      const timeout = setTimeout(() => resolveResult({ error: "open timeout" }), 750);
      socket.addEventListener("open", () => {
        clearTimeout(timeout);
        resolveResult({ socket });
      }, { once: true });
      socket.addEventListener("error", () => {
        clearTimeout(timeout);
        resolveResult({ error: "connection refused" });
      }, { once: true });
    });
    if (result.socket) return result.socket;
    lastError = result.error;
    socket.close();
    await delay(100);
  }
  throw new Error(`Goose WebSocket server did not become ready: ${lastError}`);
}

async function readEcho(socket, send) {
  const received = new Promise((resolveMessage, rejectMessage) => {
    const timeout = setTimeout(() => rejectMessage(new Error("WebSocket echo timed out")), 3000);
    socket.addEventListener("message", (event) => {
      clearTimeout(timeout);
      resolveMessage(event.data);
    }, { once: true });
    socket.addEventListener("error", () => {
      clearTimeout(timeout);
      rejectMessage(new Error("WebSocket failed during echo"));
    }, { once: true });
  });
  socket.send(send);
  return received;
}

async function smokeTest() {
  const socket = await connectWebSocket();
  try {
    const text = "goose-wsbench-text-echo";
    const textReply = await readEcho(socket, text);
    if (textReply !== text) throw new Error(`Text echo mismatch: ${String(textReply)}`);

    socket.binaryType = "arraybuffer";
    const binary = Uint8Array.from([0, 1, 127, 128, 254, 255]);
    const binaryReply = await readEcho(socket, binary);
    if (!(binaryReply instanceof ArrayBuffer)) throw new Error("Binary echo did not return an ArrayBuffer");
    const actual = [...new Uint8Array(binaryReply)];
    if (actual.join(",") !== [...binary].join(",")) throw new Error(`Binary echo mismatch: ${actual.join(",")}`);
    process.stdout.write("WebSocket echo smoke check passed: text and binary payloads round-tripped.\n");
  } finally {
    socket.close();
  }
}

async function processStat(pid) {
  try {
    const [rawStat, rawStatus] = await Promise.all([
      readFile(`/proc/${pid}/stat`, "utf8"),
      readFile(`/proc/${pid}/status`, "utf8"),
    ]);
    const closeParen = rawStat.lastIndexOf(")");
    const fields = rawStat.slice(closeParen + 2).trim().split(/\s+/);
    const cpuTicks = Number(fields[11]) + Number(fields[12]);
    const rssMatch = /^VmRSS:\s+(\d+)\s+kB/m.exec(rawStatus);
    return { cpuTicks, rssMiB: rssMatch ? Number(rssMatch[1]) / 1024 : 0 };
  } catch {
    return null;
  }
}

function startServer() {
  const child = spawn(serverBinary, [], { cwd: root, env: process.env, stdio: ["ignore", "pipe", "pipe"] });
  const logs = { stdout: "", stderr: "" };
  child.stdout.setEncoding("utf8").on("data", (chunk) => { logs.stdout += chunk; });
  child.stderr.setEncoding("utf8").on("data", (chunk) => { logs.stderr += chunk; });
  return { child, logs };
}

async function stopChild(child, hasExited) {
  if (!child || hasExited()) return;
  child.kill("SIGINT");
  await Promise.race([new Promise((resolveExit) => child.once("exit", resolveExit)), delay(3000)]);
  if (!hasExited()) {
    child.kill("SIGKILL");
    await new Promise((resolveExit) => child.once("exit", resolveExit));
  }
}

async function runLoadTest() {
  const gooseVersion = run(await compiler(), ["version"]).stdout.trim();
  const goVersion = run("go", ["version"], { cwd: `${root}/wsbench` }).stdout.trim();
  run("go", ["build", "-o", clientBinary, "go-gorilla-client.go"], { cwd: `${root}/wsbench` });
  const server = startServer();
  let client;
  let serverExit;
  let clientExit;
  server.child.once("exit", (code, signal) => { serverExit = { code, signal }; });
  try {
    await smokeTest();
    if (serverExit) throw new Error(`Goose server exited before load test: ${JSON.stringify(serverExit)} ${server.logs.stderr}`);

    client = spawn(clientBinary, [host], {
      cwd: `${root}/wsbench`,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let clientOutput = "";
    let clientErrors = "";
    client.stdout.setEncoding("utf8").on("data", (chunk) => { clientOutput += chunk; });
    client.stderr.setEncoding("utf8").on("data", (chunk) => { clientErrors += chunk; });
    client.once("exit", (code, signal) => { clientExit = { code, signal }; });

    const startAt = Date.now();
    const tickStart = await processStat(server.child.pid);
    let peakRSS = tickStart?.rssMiB ?? 0;
    let lastStat = tickStart;
    let lastSampleAt = startAt;
    let cpuCoreSeconds = 0;
    const runForMs = 13000;
    while (Date.now() - startAt < runForMs && !clientExit && !serverExit) {
      await delay(100);
      const now = Date.now();
      const sample = await processStat(server.child.pid);
      const clientSample = clientExit ? null : await processStat(client.pid);
      if (sample) {
        peakRSS = Math.max(peakRSS, sample.rssMiB);
        if (lastStat) cpuCoreSeconds += Math.max(0, sample.cpuTicks - lastStat.cpuTicks) / 100;
        lastStat = sample;
        lastSampleAt = now;
      }
      const combinedRSS = (sample?.rssMiB ?? 0) + (clientSample?.rssMiB ?? 0);
      if (combinedRSS > memoryLimitMiB) {
        client.kill("SIGTERM");
        throw new Error(`Goose server plus load client passed the ${memoryLimitMiB} MiB RSS guard`);
      }
    }
    if (!clientExit) client.kill("SIGINT");
    const exit = await new Promise((resolveExit) => {
      if (clientExit) return resolveExit(clientExit);
      const timeout = setTimeout(() => client.kill("SIGKILL"), 3000);
      client.once("exit", (code, signal) => {
        clearTimeout(timeout);
        clientExit = { code, signal };
        resolveExit(clientExit);
      });
    });
    if (exit.code !== 0 && exit.signal !== "SIGINT" && exit.signal !== "SIGKILL") {
      throw new Error(`Gorilla client failed (${JSON.stringify(exit)}): ${clientErrors}`);
    }
    if (serverExit) throw new Error(`Goose server exited during load: ${JSON.stringify(serverExit)} ${server.logs.stderr}`);

    const rpsRows = [...clientOutput.matchAll(/rps:\s*([\d.]+)\s+avg\/max latency = ([\d.]+)ms\/([\d.]+)ms elapsed ([\d.]+)s/g)]
      .map((match) => ({ rps: Number(match[1]), averageMs: Number(match[2]), maximumMs: Number(match[3]), elapsed: Number(match[4]) }));
    if (rpsRows.length < 3) throw new Error(`Gorilla client produced fewer than three measurements. stdout=${clientOutput}\nstderr=${clientErrors}`);
    const stableRows = rpsRows.slice(-5);
    const mean = (key) => stableRows.reduce((sum, row) => sum + row[key], 0) / stableRows.length;
    const elapsedSeconds = Math.max(0.001, (lastSampleAt - startAt) / 1000);
    const meanCpuCores = cpuCoreSeconds / elapsedSeconds;
    process.stdout.write(`\n${gooseVersion}; goose-http v0.5.10; goose-hash v0.0.4\n`);
    process.stdout.write(`${goVersion}; Gorilla WebSocket v1.5.3; 10,000-client Go load client\n`);
    process.stdout.write(`Late-window mean: last ${stableRows.length} of ${rpsRows.length} one-second cumulative samples; client launch window ${elapsedSeconds.toFixed(1)} s\n`);
    process.stdout.write(`Mean RPS ${mean("rps").toFixed(2)}; mean latency ${mean("averageMs").toFixed(2)} ms; max latency observed ${Math.max(...stableRows.map((row) => row.maximumMs)).toFixed(2)} ms\n`);
    process.stdout.write(`Goose server peak RSS ${peakRSS.toFixed(1)} MiB; average CPU ${meanCpuCores.toFixed(2)} cores\n`);
    process.stdout.write("\nGo Gorilla client samples:\n");
    for (const row of rpsRows) {
      process.stdout.write(`rps: ${row.rps.toFixed(2)} avg/max latency = ${row.averageMs.toFixed(2)}ms/${row.maximumMs.toFixed(2)}ms elapsed ${row.elapsed.toFixed(1)}s\n`);
    }
    if (clientErrors.trim()) process.stderr.write(clientErrors);
  } finally {
    await stopChild(client, () => Boolean(clientExit));
    await stopChild(server.child, () => Boolean(serverExit));
  }
}

const command = process.argv[2];
if (command === "fetch") await fetchPackages();
else if (command === "liburing") await stageLiburing();
else if (command === "check") await checkSource();
else if (command === "build") await buildServer();
else if (command === "test") {
  await buildServer();
  await runLoadTest();
} else {
  throw new Error("Usage: wsbench-goose.mjs fetch|liburing|check|build|test");
}
