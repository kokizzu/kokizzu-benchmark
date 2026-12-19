import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { runWebSocketLoad } from "./wsbench-common.mjs";

const root = resolve(import.meta.dirname, "..");
const source = "wsbench/goose-ws-server.goose";
const gooseRoot = "/tmp/kokizzu-goose-v2026.4";
const buildRoot = "/tmp/kokizzu-wsbench-goose";
const liburingRoot = "/tmp/kokizzu-wsbench-liburing";
const liburingExtract = `${liburingRoot}/extract`;
const serverBinary = `${buildRoot}/goose-ws-server`;
const clientBinary = `${buildRoot}/gorilla-client`;
const packageRefs = ["github.com/kaitk/goose-http@v0.5.10", "github.com/kaitk/goose-hash@v0.0.4"];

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

async function runLoadTest() {
  const gooseVersion = run(await compiler(), ["version"]).stdout.trim();
  const goVersion = run("go", ["version"], { cwd: `${root}/wsbench` }).stdout.trim();
  run("go", ["build", "-o", clientBinary, "go-gorilla-client.go"], { cwd: `${root}/wsbench` });
  return runWebSocketLoad({
    serverBinary,
    serverCwd: root,
    serverName: "Goose server",
    serverVersion: `${gooseVersion}; goose-http v0.5.10; goose-hash v0.0.4`,
    clientBinary,
    clientCwd: `${root}/wsbench`,
    clientVersion: `${goVersion}; Gorilla WebSocket v1.5.3`,
  });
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
