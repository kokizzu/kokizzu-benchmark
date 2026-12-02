
# Simple Echo WebSocket Benchmark

This is a simple echo WebSocket benchmark for Bun/Node.js (uWebSockets), Go (nbio), and Goose (goose-http).

benchmark plan:
- 10,000 clients
- each client sends one binary message and one text message, then sleeps for 100 ms
- print cumulative requests per second (RPS) and latency

## setup

```
# go
go mod tidy
go run go-nbio-server.go

# bun
curl -fsSL https://bun.sh/install | bash # for macOS, Linux, and WSL
bun bun-ws.js

# node
bun install uNetworking/uWebSockets.js#v20.27.0
node node-uws.js

# goose (Goose compiler v2026.4; latest goose-http release)
make goose-toolchain
make wsbench-goose-fetch
make wsbench-goose-liburing # stages liburing-dev under /tmp; no system install
make wsbench-goose-check
make wsbench-goose-build
make wsbench-goose-test # text/binary smoke test, then a bounded 10,000-client run

# benchmark
go run go-gorilla-client.go localhost:8888
```

## result

```
go 1.20.5 nbio 1.3.16

rps: 253713.94 avg/max latency = 12.56ms/257.27ms elapsed 1.2
rps: 365052.46 avg/max latency = 13.24ms/257.27ms elapsed 2.2
rps: 403104.54 avg/max latency = 13.67ms/257.27ms elapsed 3.1
rps: 423652.09 avg/max latency = 13.70ms/257.27ms elapsed 4.2
rps: 437158.96 avg/max latency = 13.73ms/257.27ms elapsed 5.1
rps: 447771.98 avg/max latency = 13.68ms/257.27ms elapsed 6.1
rps: 456172.38 avg/max latency = 13.66ms/257.27ms elapsed 7.2
rps: 461172.48 avg/max latency = 13.61ms/257.27ms elapsed 8.2
rps: 465496.54 avg/max latency = 13.58ms/257.27ms elapsed 9.1
rps: 469874.77 avg/max latency = 13.55ms/257.27ms elapsed 10.2

134 (116-163) MB RAM
14-15 core usage

---

bun 0.6.9

rps: 91396.93 avg/max latency = 5.09ms/366.15ms elapsed 1.3
rps: 104604.91 avg/max latency = 12.34ms/366.15ms elapsed 2.2
rps: 114923.59 avg/max latency = 16.67ms/366.15ms elapsed 3.2
rps: 117396.76 avg/max latency = 20.56ms/366.15ms elapsed 4.2
rps: 118688.09 avg/max latency = 25.10ms/366.15ms elapsed 5.2
rps: 120622.57 avg/max latency = 28.70ms/366.15ms elapsed 6.2
rps: 121481.34 avg/max latency = 31.56ms/366.15ms elapsed 7.2
rps: 121616.55 avg/max latency = 34.50ms/366.15ms elapsed 8.2
rps: 122385.94 avg/max latency = 37.89ms/366.15ms elapsed 9.2
rps: 123589.91 avg/max latency = 40.67ms/366.15ms elapsed 10.2

55 MB RAM
1.02 core usage

---

node 18.16.0

rps: 56705.35 avg/max latency = 46.29ms/295.33ms elapsed 1.3
rps: 78918.92 avg/max latency = 58.86ms/295.33ms elapsed 2.3
rps: 93022.63 avg/max latency = 65.17ms/295.33ms elapsed 3.3
rps: 99804.09 avg/max latency = 68.52ms/295.33ms elapsed 4.3
rps: 104115.35 avg/max latency = 70.17ms/295.33ms elapsed 5.3
rps: 107737.82 avg/max latency = 70.92ms/295.33ms elapsed 6.3
rps: 109919.20 avg/max latency = 71.64ms/295.33ms elapsed 7.3
rps: 111882.40 avg/max latency = 72.00ms/295.33ms elapsed 8.3
rps: 113203.59 avg/max latency = 72.46ms/295.33ms elapsed 9.3
rps: 114449.91 avg/max latency = 72.62ms/295.33ms elapsed 10.3

59 MB RAM
1.0 core usage
```

## Goose result (2026-12-03)

Implementation: [Goose v2026.4](https://github.com/aardappel/goose/releases/tag/v2026.4), [goose-http v0.5.10](https://github.com/kaitk/goose-http/releases/tag/v0.5.10) at commit `375a334636acabe194084e6a9a53090f28cd67e0`, and [goose-hash v0.0.4](https://github.com/kaitk/goose-hash/tree/v0.0.4) at commit `ab31df5c62681a76673ae69cb28a2b6f95ba4422`. The compiler reported runtime `dce889723a23`; the C compiler was GCC 13.3.0. The load client was Go 1.26.10 with Gorilla WebSocket v1.5.3.

The server uses `http::serve`, binds only to `127.0.0.1:8888`, and allows 10,000 connections per worker. Goose HTTP uses io_uring when the host allows it and falls back to its ring emulation otherwise; this run did not require or record which path the host selected. The library describes itself as experimental, so expect its API to change between releases.

`make wsbench-goose-test` first checks text and binary echo, then starts the existing Gorilla client with 10,000 goroutines for 13 seconds. The test collects the last five of 12 one-second cumulative samples. The final run reports 188,901.43 mean RPS, 1.33 ms mean cumulative latency, and 430.04 ms maximum latency observed. The Goose server peaked at 47.5 MiB RSS and averaged 3.23 CPU cores. RSS for the server and client is watched together; the run stops if their combined RSS passes 32 GiB. This result is a single run on this host; the older Go/Bun/Node figures above were retained as historical results.

| Elapsed | Cumulative RPS | Cumulative average latency | Maximum latency observed |
| ---: | ---: | ---: | ---: |
| 1.3 s | 146,665.52 | 4.28 ms | 430.04 ms |
| 2.3 s | 167,146.37 | 2.63 ms | 430.04 ms |
| 3.3 s | 175,537.17 | 2.13 ms | 430.04 ms |
| 4.3 s | 180,260.60 | 1.79 ms | 430.04 ms |
| 5.3 s | 183,752.35 | 1.55 ms | 430.04 ms |
| 6.3 s | 185,919.87 | 1.39 ms | 430.04 ms |
| 7.3 s | 186,832.22 | 1.47 ms | 430.04 ms |
| 8.3 s | 187,549.02 | 1.41 ms | 430.04 ms |
| 9.3 s | 188,239.23 | 1.38 ms | 430.04 ms |
| 10.3 s | 189,021.02 | 1.33 ms | 430.04 ms |
| 11.3 s | 189,583.88 | 1.29 ms | 430.04 ms |
| 12.3 s | 190,114.01 | 1.26 ms | 430.04 ms |



## optional

to increase connection limit, see: https://github.com/lesismal/go-websocket-benchmark
