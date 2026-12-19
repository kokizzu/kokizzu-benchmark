import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { connect } from "node:net";

export const host = "127.0.0.1:8888";
const memoryLimitMiB = 32 * 1024;
const maxCapturedOutputChars = 2 * 1024 * 1024;

export function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status}`);
  return result;
}

function appendBounded(current, chunk) {
  if (current.length >= maxCapturedOutputChars) return current;
  return current + chunk.slice(0, maxCapturedOutputChars - current.length);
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
  throw new Error(`WebSocket server did not become ready: ${lastError}`);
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

export async function smokeTest() {
  const socket = await connectWebSocket();
  try {
    const text = "go-wsbench-text-echo";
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

function startServer(binary, args, cwd) {
  const child = spawn(binary, args, { cwd, env: process.env, stdio: ["ignore", "pipe", "pipe"] });
  const logs = { stdout: "", stderr: "" };
  child.stdout.setEncoding("utf8").on("data", (chunk) => { logs.stdout = appendBounded(logs.stdout, chunk); });
  child.stderr.setEncoding("utf8").on("data", (chunk) => { logs.stderr = appendBounded(logs.stderr, chunk); });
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

export async function smokeServer({ serverBinary, serverArgs = [], serverCwd, serverName }) {
  const server = startServer(serverBinary, serverArgs, serverCwd);
  let serverExit;
  server.child.once("exit", (code, signal) => { serverExit = { code, signal }; });
  try {
    await smokeTest();
    if (serverExit) throw new Error(`${serverName} exited during smoke check: ${JSON.stringify(serverExit)} ${server.logs.stderr}`);
  } finally {
    await stopChild(server.child, () => Boolean(serverExit));
  }
}

export async function errorResponseSmoke({ serverBinary, serverArgs = [], serverCwd, serverName }) {
  const server = startServer(serverBinary, serverArgs, serverCwd);
  let serverExit;
  server.child.once("exit", (code, signal) => { serverExit = { code, signal }; });
  try {
    const deadline = Date.now() + 30000;
    let response;
    let lastError = "server did not respond";
    while (Date.now() < deadline) {
      try {
        response = await fetch(`http://${host}/ws`);
        break;
      } catch (error) {
        lastError = String(error);
        await delay(100);
      }
    }
    if (!response) throw new Error(`${serverName} error-path request failed: ${lastError}`);
    const body = await response.text();
    if (response.status !== 403 || body !== "returning an error") {
      throw new Error(`${serverName} error-path mismatch: status=${response.status} body=${JSON.stringify(body)}`);
    }
    process.stdout.write(`${serverName} error-before-upgrade smoke check passed: 403 and response body matched.\n`);
    if (serverExit) throw new Error(`${serverName} exited during error-path smoke check: ${JSON.stringify(serverExit)} ${server.logs.stderr}`);
  } finally {
    await stopChild(server.child, () => Boolean(serverExit));
  }
}

function socketReader(socket) {
  let buffer = Buffer.alloc(0);
  let failure;
  let wake;
  socket.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    wake?.();
  });
  socket.on("error", (error) => {
    failure = error;
    wake?.();
  });
  socket.on("close", () => {
    failure ??= new Error("WebSocket socket closed before the expected frame arrived");
    wake?.();
  });

  async function waitForData() {
    if (failure) throw failure;
    await new Promise((resolveData, rejectData) => {
      wake = () => {
        wake = undefined;
        if (failure) rejectData(failure);
        else resolveData();
      };
    });
  }

  return {
    async readBytes(size) {
      while (buffer.length < size) await waitForData();
      const value = buffer.subarray(0, size);
      buffer = buffer.subarray(size);
      return value;
    },
    async readUntil(delimiter) {
      while (true) {
        const end = buffer.indexOf(delimiter);
        if (end >= 0) {
          const value = buffer.subarray(0, end + delimiter.length);
          buffer = buffer.subarray(end + delimiter.length);
          return value;
        }
        await waitForData();
      }
    },
  };
}

function maskedClientFrame(opcode, fin, payload) {
  const bytes = Buffer.from(payload);
  if (bytes.length >= 126) throw new Error("fragmented-frame smoke payload must fit a short frame");
  const mask = randomBytes(4);
  const frame = Buffer.alloc(2 + mask.length + bytes.length);
  frame[0] = (fin ? 0x80 : 0) | opcode;
  frame[1] = 0x80 | bytes.length;
  mask.copy(frame, 2);
  for (let index = 0; index < bytes.length; index++) {
    frame[6 + index] = bytes[index] ^ mask[index % mask.length];
  }
  return frame;
}

async function readServerFrame(reader) {
  const header = await reader.readBytes(2);
  if (header[1] & 0x80) throw new Error("server WebSocket frame must not be masked");
  let length = header[1] & 0x7f;
  if (length === 126) length = (await reader.readBytes(2)).readUInt16BE(0);
  else if (length === 127) {
    const longLength = (await reader.readBytes(8)).readBigUInt64BE(0);
    if (longLength > 1024n * 1024n) throw new Error("server frame unexpectedly large: " + longLength);
    length = Number(longLength);
  }
  return {
    fin: Boolean(header[0] & 0x80),
    opcode: header[0] & 0x0f,
    payload: await reader.readBytes(length),
  };
}

async function fragmentedFrameSmoke() {
  const socket = connect({ host: "127.0.0.1", port: 8888 });
  const reader = socketReader(socket);
  const timeout = setTimeout(() => socket.destroy(new Error("fragmented-frame smoke check timed out")), 5000);
  try {
    await once(socket, "connect");
    const key = randomBytes(16).toString("base64");
    const expectedAccept = createHash("sha1")
      .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
      .digest("base64");
    socket.write([
      "GET /ws HTTP/1.1",
      "Host: 127.0.0.1:8888",
      "Upgrade: websocket",
      "Connection: Upgrade",
      "Sec-WebSocket-Key: " + key,
      "Sec-WebSocket-Version: 13",
      "",
      "",
    ].join("\r\n"));
    const response = (await reader.readUntil(Buffer.from("\r\n\r\n"))).toString("utf8");
    if (!response.startsWith("HTTP/1.1 101 ") || !response.toLowerCase().includes("sec-websocket-accept: " + expectedAccept.toLowerCase())) {
      throw new Error("WebSocket handshake mismatch: " + response);
    }

    socket.write(Buffer.concat([
      maskedClientFrame(0x1, false, "frame-"),
      maskedClientFrame(0x0, false, "wise"),
      maskedClientFrame(0x0, true, "echo"),
    ]));
    const frames = [
      await readServerFrame(reader),
      await readServerFrame(reader),
      await readServerFrame(reader),
    ];
    const actual = frames.map((frame) => (frame.fin ? "1" : "0") + ":" + frame.opcode + ":" + frame.payload.toString("utf8"));
    const expected = ["0:1:frame-", "0:0:wise", "1:0:echo"];
    if (actual.join("|") !== expected.join("|")) {
      throw new Error("Fragment echo mismatch: got " + actual.join("|") + ", want " + expected.join("|"));
    }
    process.stdout.write("Fib frame-mode smoke check passed: fragmented text echoed as Text + Continuation frames with matching FIN bits.\n");
  } finally {
    clearTimeout(timeout);
    socket.destroy();
  }
}

export async function frameSmokeServer({ serverBinary, serverCwd, serverName }) {
  const server = startServer(serverBinary, ["-UseOnDataFrame"], serverCwd);
  let serverExit;
  server.child.once("exit", (code, signal) => { serverExit = { code, signal }; });
  try {
    await smokeTest();
    await fragmentedFrameSmoke();
    if (serverExit) throw new Error(serverName + " frame-mode server exited during smoke check: " + JSON.stringify(serverExit) + " " + server.logs.stderr);
  } finally {
    await stopChild(server.child, () => Boolean(serverExit));
  }
}

export async function runWebSocketLoad({
  serverBinary,
  serverArgs = [],
  serverCwd,
  serverName,
  serverVersion,
  clientBinary,
  clientCwd,
  clientVersion,
  clientArgs = [host],
  runForMs = 13000,
}) {
  const testStartedAt = Date.now();
  const server = startServer(serverBinary, serverArgs, serverCwd);
  let client;
  let serverExit;
  let clientExit;
  server.child.once("exit", (code, signal) => { serverExit = { code, signal }; });
  try {
    await smokeTest();
    if (serverExit) throw new Error(`${serverName} exited before load test: ${JSON.stringify(serverExit)} ${server.logs.stderr}`);

    client = spawn(clientBinary, clientArgs, {
      cwd: clientCwd,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let clientOutput = "";
    let clientErrors = "";
    client.stdout.setEncoding("utf8").on("data", (chunk) => { clientOutput = appendBounded(clientOutput, chunk); });
    client.stderr.setEncoding("utf8").on("data", (chunk) => { clientErrors = appendBounded(clientErrors, chunk); });
    client.once("exit", (code, signal) => { clientExit = { code, signal }; });

    const startAt = Date.now();
    const tickStart = await processStat(server.child.pid);
    let peakRSS = tickStart?.rssMiB ?? 0;
    let lastStat = tickStart;
    let lastSampleAt = startAt;
    let cpuCoreSeconds = 0;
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
        throw new Error(`${serverName} plus load client passed the ${memoryLimitMiB} MiB RSS guard`);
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
    if (serverExit) throw new Error(`${serverName} exited during load: ${JSON.stringify(serverExit)} ${server.logs.stderr}`);

    const rpsRows = [...clientOutput.matchAll(/rps:\s*([\d.]+)\s+avg\/max latency = ([\d.]+)ms\/([\d.]+)ms elapsed ([\d.]+)s/g)]
      .map((match) => ({ rps: Number(match[1]), averageMs: Number(match[2]), maximumMs: Number(match[3]), elapsed: Number(match[4]) }));
    if (rpsRows.length < 3) throw new Error(`Gorilla client produced fewer than three measurements. stdout=${clientOutput}\nstderr=${clientErrors}`);
    const stableRows = rpsRows.slice(-5);
    const mean = (key) => stableRows.reduce((sum, row) => sum + row[key], 0) / stableRows.length;
    const elapsedSeconds = Math.max(0.001, (lastSampleAt - startAt) / 1000);
    const meanCpuCores = cpuCoreSeconds / elapsedSeconds;
    const wallSeconds = (Date.now() - testStartedAt) / 1000;
    const result = {
      serverName,
      serverVersion,
      clientVersion,
      lateWindowSamples: stableRows.length,
      totalSamples: rpsRows.length,
      meanRPS: mean("rps"),
      meanLatencyMs: mean("averageMs"),
      maxLatencyMs: Math.max(...stableRows.map((row) => row.maximumMs)),
      peakRSSMiB: peakRSS,
      meanCpuCores,
      launchWindowSeconds: elapsedSeconds,
      wallSeconds,
      samples: rpsRows,
    };
    process.stdout.write(`\n${serverName}: ${serverVersion}\n`);
    process.stdout.write(`${clientVersion}; 10,000-client Go load client\n`);
    process.stdout.write(`Late-window mean: last ${stableRows.length} of ${rpsRows.length} one-second cumulative samples; client launch window ${elapsedSeconds.toFixed(1)} s\n`);
    process.stdout.write(`Mean RPS ${mean("rps").toFixed(2)}; mean latency ${mean("averageMs").toFixed(2)} ms; max latency observed ${result.maxLatencyMs.toFixed(2)} ms\n`);
    process.stdout.write(`Server peak RSS ${peakRSS.toFixed(1)} MiB; average CPU ${meanCpuCores.toFixed(2)} cores; trial wall time ${wallSeconds.toFixed(1)} s\n`);
    process.stdout.write("Go Gorilla client samples:\n");
    for (const row of rpsRows) {
      process.stdout.write(`rps: ${row.rps.toFixed(2)} avg/max latency = ${row.averageMs.toFixed(2)}ms/${row.maximumMs.toFixed(2)}ms elapsed ${row.elapsed.toFixed(1)}s\n`);
    }
    if (clientErrors.trim()) process.stderr.write(clientErrors);
    return result;
  } finally {
    await stopChild(client, () => Boolean(clientExit));
    await stopChild(server.child, () => Boolean(serverExit));
  }
}
