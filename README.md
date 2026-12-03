# Benchmark Sources in http://kokizzu.blogspot.com/ 

* assoc: http://kokizzu.blogspot.com/2015/02/string-associative-array-benchmark.html
* assoc-small: http://kokizzu.blogspot.com/2015/02/small-string-associative-benchmark.html
* num-comb: http://kokizzu.blogspot.com/2015/02/numeric-combsort-benchmark-updated.html
* prime: http://kokizzu.blogspot.com/2015/03/prime-number-generator-benchmark.html
* sort: http://kokizzu.blogspot.com/2015/01/introsort-vs-combsort-vs-shellsort-vs.html
* str-comb: http://kokizzu.blogspot.com/2015/02/string-combsort-benchmark-updated.html
* assoc-small, num-comb, str-comb: https://kokizzu.blogspot.com/2020/12/string-associative-array-and-combsort.html
* assoc, num-comb, str-comb: http://kokizzu.blogspot.com/2021/12/string-associative-array-and-combsort.html
* assoc, num-comb: https://kokizzu.blogspot.com/2022/02/c-vs-go-in-simple-benchmark.html
* ser-deser: http://kokizzu.blogspot.com/2022/12/map-to-struct-and-struct-to-map-golang.html
* wsbench: https://kokizzu.blogspot.com/2023/06/simple-websocket-echo-benchmark.html

For database benchmark moved [here](https://github.com/kokizzu/hugedbbench/)

## Comparative language benchmarks

Measured 2026-12-03 on AMD Ryzen 9 5950X 16-Core Processor. Compile time is one separate build measurement taken outside the timed runs; it is blank for programs without a separate build, including Goose JIT where compilation is included in the timed run. Each program was started in a fresh process 3 times, with a 60-second limit per sample; samples that exceed it are listed as not measured. Tables are sorted by median real time; parenthesized values show min–max. Each workload has separate logarithmic runtime and median peak-RSS charts. `/usr/bin/time` reports CPU seconds, real seconds, and peak RSS; RAM is converted from KiB to MiB. Binary size is rounded up to whole KiB and is blank when no standalone binary is emitted. Variants finishing under 5 ms are omitted as incomplete or no-op workloads.

The benchmark programs and pinned source dependencies were taken from this checkout. Go modules were fetched at the exact versions in `assoc/go.mod` through the official Go module proxy with checksum database verification, then verified offline against `assoc/go.sum`; subsequent Go builds ran with module downloads disabled. Julia, Nim, and Crystal are installed from upstream checksum-verified archives under the user account without sudo, with command links in `~/go/bin`. Goose used the local v2026.4 compiler. Goose JIT rows use `goose --jit` with TinyCC, so their measured time and peak RAM include compiler startup, compilation, and execution. Processes were capped at 32 GiB of virtual address space (256 GiB for Deno's V8 heap cage) and runs were sequential; Deno uses an 8 GiB V8 old-space limit and a checked 32 GiB peak-RSS ceiling.

### Associative map

12,000,000 entries (the large associative-map workload).

![Associative map runtime chart](benchmarks/charts/assoc.svg)
![Associative map peak memory chart](benchmarks/charts/assoc-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Goose · Judy array | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.160 | 5.030 (5.010–5.400) | 4.420 (4.410–4.730) | 1050.84 (1050.80–1051.58) | 78 |
| Zig · hash map | 0.17.1 | 11.383 | 8.010 (7.990–8.100) | 7.430 (7.400–7.530) | 951.35 (950.30–951.80) | 3717 |
| Goose | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.308 | 8.400 (8.120–8.980) | 7.400 (7.080–7.910) | 1942.82 (1942.10–1943.08) | 82 |
| Goose · JIT · Judy array | Goose v2026.4 --jit (TinyCC) |  | 9.840 (9.550–11.260) | 9.070 (8.920–10.380) | 1064.04 (1063.30–1065.11) |  |
| C++ / GCC · Judy array | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.631 | 10.380 (9.640–12.720) | 9.950 (9.270–11.850) | 583.95 (583.93–584.27) | 31 |
| PHP · assoc | PHP 8.3.6 (cli) (built: Nov 18 2026 23:42:07) (NTS) |  | 12.190 (11.960–12.230) | 10.660 (10.490–10.740) | 1419.42 (1418.88–1420.41) |  |
| Goose · HAT-trie | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.338 | 12.710 (12.680–13.890) | 12.280 (12.230–13.380) | 577.83 (577.33–578.08) | 82 |
| Java · hash map | javac 21.0.13.1 | 1.222 | 13.350 (13.250–13.590) | 43.900 (43.830–45.350) | 4601.67 (4347.61–4929.51) | 4 |
| C++ / GCC · Cedar trie | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.889 | 13.680 (13.650–13.780) | 13.060 (13.000–13.140) | 725.58 (725.35–725.65) | 32 |
| C# · built-in map | dotnet SDK 11.0.100 | 3.251 | 14.290 (13.460–14.760) | 13.360 (12.560–13.680) | 1894.60 (1894.11–1899.88) | 6 |
| Goose · JIT | Goose v2026.4 --jit (TinyCC) |  | 14.340 (13.760–20.800) | 13.230 (12.730–19.360) | 1955.43 (1955.34–1955.45) |  |
| Goose · Swiss table | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.300 | 14.740 (14.390–14.990) | 13.740 (13.460–14.030) | 1087.83 (1087.58–1087.83) | 82 |
| Go · swiss | go version go1.26.4 linux/amd64 | 1.192 | 15.060 (14.820–16.970) | 15.870 (15.620–17.630) | 1780.72 (1780.67–1781.80) | 2387 |
| C++ / GCC · HAT-trie | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.856 | 15.780 (15.770–15.870) | 15.400 (15.390–15.500) | 551.05 (550.77–551.51) | 36 |
| Goose · Cedar trie | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.244 | 16.660 (16.400–16.930) | 14.610 (14.480–14.950) | 3094.83 (3094.83–3095.58) | 82 |
| Crystal · hash map | Crystal 1.22.3 [3462c0774] (2026-11-13) | 12.123 | 19.710 (17.900–22.410) | 22.260 (20.650–24.050) | 2314.46 (2314.46–2322.17) | 1314 |
| Go · built-in map | go version go1.26.4 linux/amd64 | 0.768 | 21.450 (18.690–23.390) | 24.280 (22.150–26.270) | 1691.48 (1689.13–1693.04) | 2349 |
| Goose · JIT · Swiss table | Goose v2026.4 --jit (TinyCC) |  | 22.230 (17.310–22.640) | 21.200 (16.250–21.490) | 1100.27 (1100.12–1102.30) |  |
| C / GCC · uthash | gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.376 | 22.440 (22.000–23.250) | 20.570 (20.220–21.320) | 2749.86 (2749.82–2750.20) | 17 |
| Goose · JIT · HAT-trie | Goose v2026.4 --jit (TinyCC) |  | 22.920 (22.490–22.950) | 22.350 (21.900–22.410) | 590.41 (590.05–591.38) |  |
| C++ / GCC · unordered map | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.905 | 23.130 (22.810–23.780) | 21.970 (21.580–22.620) | 1613.23 (1612.82–1613.36) | 24 |
| Python / PyPy · dictionary | Python 2.7.18 (7.3.9+dfsg-1, Apr 01 2022, 21:40:34) |  | 25.540 (25.400–27.180) | 22.010 (21.980–23.300) | 3025.57 (3025.29–3025.79) |  |
| Goose · JIT · Cedar trie | Goose v2026.4 --jit (TinyCC) |  | 26.970 (26.900–27.440) | 24.870 (24.860–25.400) | 3107.53 (3107.36–3108.18) |  |
| Goose · haxmap | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.224 | 27.600 (25.330–27.970) | 26.600 (24.500–27.060) | 967.08 (966.08–967.33) | 82 |
| V · built-in map | V 0.5.2 ca8db7c | 0.210 | 27.730 (24.950–27.990) | 21.030 (19.000–21.310) | 2719.96 (2719.54–2720.35) | 771 |
| C / TCC · uthash | tcc version 0.9.27 (x86_64 Linux) | 0.068 | 27.820 (27.670–28.470) | 26.050 (26.040–26.740) | 2749.76 (2749.39–2750.04) | 12 |
| Dart · built-in map | Dart SDK version: 2.16.1 (stable) (Tue Feb 8 12:02:33 2022 +0100) on "linux_x64" | 15.920 | 27.880 (26.560–31.420) | 27.260 (26.110–30.420) | 1925.16 (1923.12–1931.95) | 5836 |
| Go · haxmap | go version go1.26.4 linux/amd64 | 1.051 | 31.150 (29.920–31.690) | 45.130 (44.800–45.810) | 2103.07 (2090.52–2206.61) | 2394 |
| Goose · JIT · haxmap | Goose v2026.4 --jit (TinyCC) |  | 31.870 (30.340–34.330) | 31.080 (29.450–33.380) | 979.29 (979.18–980.11) |  |
| C++ / GCC · built-in map | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.580 | 34.920 (34.900–35.470) | 33.730 (33.680–34.270) | 1782.00 (1781.95–1782.81) | 23 |
| Java · tree map | javac 21.0.13.1 | 0.646 | 36.230 (35.950–37.030) | 67.190 (60.290–68.620) | 3984.14 (3640.44–4025.36) | 4 |
| Julia · dict | julia version 1.13.4 |  | 36.410 (35.580–43.990) | 33.770 (32.860–39.840) | 3569.80 (3502.73–3645.39) |  |
| Nim · table | Nim Compiler Version 2.4.2 [Linux: amd64] | 2.366 | 37.230 (33.970–40.040) | 32.660 (30.080–35.580) | 4102.05 (4102.05–4103.80) | 87 |
| Lua / LuaJIT · table | LuaJIT 2.1.1703358377 -- Copyright (C) 2005-2023 Mike Pall. https://luajit.org/ |  | 48.920 (47.780–49.720) | 46.670 (45.570–47.520) | 2193.80 (2193.42–2193.88) |  |
| Python / CPython · dictionary | Python 3.12.3 |  | 52.370 (51.840–58.660) | 49.980 (49.420–54.890) | 3158.61 (3157.93–3158.62) |  |
| Ruby · hash map | ruby 2.7.6p219 (2022-04-12 revision c9c2245c0a) [x86_64-linux] |  | 62.090 (60.580–62.270) | 58.880 (57.550–59.250) | 2896.94 (2896.66–2897.47) |  |

<details>
<summary>Not measured (3)</summary>

- JavaScript / Deno · object map: error: Uncaught (in promise) RangeError: Too many properties to enumerate
- JavaScript / Bun · object map: previous run exceeded the 10-minute limit; not retried under the 60-second sample cap
- JavaScript / Node.js · object map: exceeded the 60-second sample limit; not measured

</details>

### Associative map (small)

1,230,000 entries.

![Associative map (small) runtime chart](benchmarks/charts/assoc-small.svg)
![Associative map (small) peak memory chart](benchmarks/charts/assoc-small-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Goose · Judy array | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.175 | 0.420 (0.390–0.440) | 0.360 (0.320–0.360) | 110.58 (110.08–110.83) | 78 |
| Zig · hash map | 0.17.1 | 12.407 | 0.730 (0.720–0.730) | 0.660 (0.660–0.660) | 113.05 (112.55–113.11) | 3717 |
| Goose | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.333 | 0.810 (0.790–0.830) | 0.740 (0.730–0.750) | 125.58 (125.08–125.62) | 82 |
| Goose · JIT · Judy array | Goose v2026.4 --jit (TinyCC) |  | 0.920 (0.910–0.920) | 0.840 (0.830–0.840) | 123.03 (121.90–123.95) |  |
| Goose · HAT-trie | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.310 | 1.050 (0.990–1.060) | 1.000 (0.950–1.020) | 54.08 (53.08–54.58) | 82 |
| Nim · table | Nim Compiler Version 2.4.2 [Linux: amd64] | 1.730 | 1.060 (1.050–1.110) | 0.940 (0.920–0.970) | 258.30 (257.30–258.55) | 87 |
| Crystal · hash map | Crystal 1.22.3 [3462c0774] (2026-11-13) | 9.977 | 1.100 (1.020–1.160) | 1.360 (1.260–1.400) | 276.89 (265.63–277.92) | 1314 |
| Java · hash map | javac 21.0.13.1 | 0.477 | 1.150 (1.150–1.180) | 2.860 (2.850–2.870) | 437.17 (431.40–453.57) | 3 |
| Goose · Swiss table | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.328 | 1.180 (1.170–1.180) | 1.050 (1.040–1.060) | 136.58 (135.83–137.08) | 82 |
| PHP · assoc | PHP 8.3.6 (cli) (built: Nov 18 2026 23:42:07) (NTS) |  | 1.200 (1.180–1.230) | 1.030 (1.020–1.040) | 193.44 (192.84–193.50) |  |
| Goose · JIT | Goose v2026.4 --jit (TinyCC) |  | 1.210 (1.190–1.250) | 1.130 (1.110–1.180) | 138.96 (138.54–139.01) |  |
| Goose · JIT · Swiss table | Goose v2026.4 --jit (TinyCC) |  | 1.310 (1.300–1.330) | 1.220 (1.190–1.220) | 150.21 (148.96–150.62) |  |
| Go · built-in map | go version go1.26.4 linux/amd64 | 1.529 | 1.340 (1.270–1.390) | 1.640 (1.540–1.880) | 193.93 (191.51–197.45) | 2349 |
| Goose · Cedar trie | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.282 | 1.480 (1.450–1.740) | 1.270 (1.240–1.490) | 344.83 (343.33–345.83) | 82 |
| JavaScript / Deno · object map | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) |  | 1.720 (1.710–1.740) | 1.560 (1.550–1.580) | 276.86 (276.17–278.91) |  |
| Goose · JIT · HAT-trie | Goose v2026.4 --jit (TinyCC) |  | 1.940 (1.940–1.970) | 1.890 (1.880–1.920) | 66.25 (65.64–66.27) |  |
| JavaScript / Node.js · object map | v24.18.0 |  | 1.940 (1.900–2.070) | 1.780 (1.750–1.870) | 311.56 (311.37–312.07) |  |
| C / GCC · uthash | gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.120 | 1.980 (1.920–2.060) | 1.800 (1.720–1.870) | 280.38 (280.29–280.64) | 17 |
| Julia · dict | julia version 1.13.4 |  | 2.000 (1.990–2.060) | 2.910 (2.890–2.940) | 495.35 (493.98–497.08) |  |
| Goose · haxmap | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.217 | 2.170 (2.160–2.340) | 2.090 (2.070–2.240) | 103.08 (102.08–103.08) | 82 |
| Python / PyPy · dictionary | Python 2.7.18 (7.3.9+dfsg-1, Apr 01 2022, 21:40:34) |  | 2.380 (2.170–2.410) | 2.040 (1.850–2.050) | 319.84 (319.37–320.43) |  |
| Goose · JIT · Cedar trie | Goose v2026.4 --jit (TinyCC) |  | 2.530 (2.470–2.570) | 2.320 (2.260–2.330) | 357.93 (356.02–358.11) |  |
| V · built-in map | V 0.5.2 ca8db7c | 0.261 | 2.620 (2.530–2.710) | 1.990 (1.940–2.110) | 286.23 (286.21–286.85) | 771 |
| C / TCC · uthash | tcc version 0.9.27 (x86_64 Linux) | 0.007 | 2.650 (2.600–2.670) | 2.450 (2.430–2.460) | 280.76 (280.48–280.93) | 12 |
| Dart · built-in map | Dart SDK version: 2.16.1 (stable) (Tue Feb 8 12:02:33 2022 +0100) on "linux_x64" | 2.665 | 2.660 (2.560–2.760) | 2.490 (2.410–2.590) | 259.86 (259.30–271.88) | 5813 |
| Goose · JIT · haxmap | Goose v2026.4 --jit (TinyCC) |  | 2.680 (2.570–2.740) | 2.590 (2.480–2.650) | 114.40 (114.29–114.68) |  |
| Lua / LuaJIT · table | LuaJIT 2.1.1703358377 -- Copyright (C) 2005-2023 Mike Pall. https://luajit.org/ |  | 3.790 (3.690–3.930) | 3.570 (3.470–3.700) | 279.36 (279.27–279.74) |  |
| JavaScript / Bun · object map | 1.0.6 |  | 4.600 (4.330–4.860) | 4.160 (3.890–4.390) | 636.94 (636.79–645.33) |  |
| Python / CPython · dictionary | Python 3.12.3 |  | 4.710 (4.650–4.760) | 4.510 (4.450–4.560) | 244.76 (244.41–245.70) |  |
| Ruby · hash map | ruby 2.7.6p219 (2022-04-12 revision c9c2245c0a) [x86_64-linux] |  | 5.990 (5.790–6.190) | 5.630 (5.460–5.800) | 366.37 (364.78–366.74) |  |

### Integer and floating-point conversion

Sixteen rounds of 10,000 deterministic values per width. Converts signed 32-bit and 64-bit integers and float32/float64 values to decimal strings, counts characters, parses the strings back, and verifies sums. Inputs use gotro XXH3-derived shared data.

![Integer and floating-point conversion runtime chart](benchmarks/charts/parse.svg)
![Integer and floating-point conversion peak memory chart](benchmarks/charts/parse-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Goose | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.756 | 0.020 (0.020–0.020) | 0.010 (0.010–0.010) | 3.09 (3.07–3.33) | 103 |
| C++ / GCC | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.449 | 0.030 (0.030–0.030) | 0.030 (0.030–0.030) | 4.59 (4.27–4.89) | 22 |
| Go | go version go1.26.4 linux/amd64 | 0.900 | 0.050 (0.050–0.050) | 0.050 (0.040–0.050) | 6.41 (5.85–6.91) | 2418 |
| Rust | rustc 1.93.1 (01f6ddf75 2026-02-11) | 0.323 | 0.060 (0.060–0.060) | 0.050 (0.050–0.060) | 3.85 (3.59–4.14) | 3876 |
| Nim | Nim Compiler Version 2.4.2 [Linux: amd64] | 0.890 | 0.060 (0.060–0.070) | 0.060 (0.050–0.070) | 4.11 (3.56–4.42) | 107 |
| C / GCC | gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.062 | 0.070 (0.070–0.070) | 0.070 (0.060–0.070) | 2.60 (2.39–2.60) | 16 |
| C / TCC | tcc version 0.9.27 (x86_64 Linux) | 0.007 | 0.070 (0.070–0.070) | 0.070 (0.060–0.070) | 2.59 (2.59–2.60) | 6 |
| Zig | 0.17.1 | 14.593 | 0.080 (0.070–0.080) | 0.070 (0.070–0.070) | 4.06 (4.06–4.37) | 3694 |
| Dart | Dart SDK version: 2.16.1 (stable) (Tue Feb 8 12:02:33 2022 +0100) on "linux_x64" | 2.548 | 0.100 (0.100–0.110) | 0.080 (0.070–0.090) | 43.58 (43.10–43.77) | 5883 |
| Crystal | Crystal 1.22.3 [3462c0774] (2026-11-13) | 14.306 | 0.110 (0.110–0.110) | 0.110 (0.110–0.120) | 6.09 (6.02–6.69) | 1807 |
| Goose · JIT | Goose v2026.4 --jit (TinyCC) |  | 0.120 (0.110–0.120) | 0.100 (0.100–0.110) | 16.34 (16.14–17.05) |  |
| JavaScript / Node.js | v24.18.0 |  | 0.130 (0.130–0.140) | 0.130 (0.120–0.140) | 73.09 (70.09–73.73) |  |
| Lua / LuaJIT | LuaJIT 2.1.1703358377 -- Copyright (C) 2005-2023 Mike Pall. https://luajit.org/ |  | 0.140 (0.130–0.140) | 0.130 (0.130–0.140) | 7.55 (7.52–7.96) |  |
| JavaScript / Deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) |  | 0.150 (0.140–0.230) | 0.160 (0.140–0.160) | 59.74 (58.19–60.14) |  |
| JavaScript / Bun | 1.0.6 |  | 0.160 (0.150–0.170) | 0.120 (0.120–0.140) | 102.61 (102.31–103.70) |  |
| C# | dotnet SDK 11.0.100 | 3.215 | 0.170 (0.170–0.170) | 0.130 (0.130–0.130) | 53.34 (53.32–53.90) | 7 |
| PHP | PHP 8.3.6 (cli) (built: Nov 18 2026 23:42:07) (NTS) |  | 0.200 (0.200–0.200) | 0.180 (0.170–0.180) | 26.44 (26.34–26.55) |  |
| Python / PyPy | Python 2.7.18 (7.3.9+dfsg-1, Apr 01 2022, 21:40:34) |  | 0.220 (0.210–0.230) | 0.190 (0.180–0.190) | 68.61 (68.00–69.29) |  |
| V | V 0.5.2 ca8db7c | 0.476 | 0.250 (0.250–0.270) | 0.250 (0.240–0.270) | 8.22 (8.08–8.47) | 1001 |
| Python / CPython | Python 3.12.3 |  | 0.280 (0.280–0.280) | 0.270 (0.270–0.270) | 16.98 (16.79–17.26) |  |
| Visual Basic | dotnet SDK 11.0.100 | 2.769 | 0.280 (0.250–0.300) | 0.220 (0.210–0.240) | 54.43 (52.90–54.49) | 7 |
| Java | javac 21.0.13.1 | 0.425 | 0.400 (0.390–0.420) | 1.320 (1.280–1.350) | 190.50 (178.92–191.76) | 3 |
| Ruby | ruby 2.7.6p219 (2022-04-12 revision c9c2245c0a) [x86_64-linux] |  | 0.540 (0.520–0.550) | 0.520 (0.500–0.520) | 25.55 (25.26–26.07) |  |
| Julia | julia version 1.13.4 |  | 1.210 (1.060–1.240) | 2.200 (2.010–2.230) | 275.52 (274.72–276.89) |  |

### JSON serialization and deserialization

10,000 deterministic nested records per round, repeated 100 rounds. Dynamic built-in maps (where available) and typed records are reported separately. Each serialized JSON value is checked against the shared fixture, and every decoded value is checked.

#### Dynamic map

![JSON · Dynamic map runtime chart](benchmarks/charts/json-map.svg)
![JSON · Dynamic map peak memory chart](benchmarks/charts/json-map-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Goose | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 1.416 | 1.480 (1.440–1.530) | 1.450 (1.420–1.510) | 28.84 (28.58–28.87) | 143 |
| Rust | cargo 1.93.1 (083ac5135 2025-12-15) | 4.626 | 2.220 (2.200–2.300) | 2.190 (2.180–2.280) | 30.63 (30.13–31.16) | 632 |
| C++ / GCC | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 1.472 | 2.520 (2.480–2.540) | 2.500 (2.460–2.510) | 22.34 (22.09–22.62) | 71 |
| JavaScript / Deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) |  | 2.760 (2.720–2.830) | 2.760 (2.700–2.830) | 90.47 (90.20–90.73) |  |
| JavaScript / Bun | 1.0.6 |  | 2.960 (2.790–3.180) | 2.930 (2.760–3.160) | 122.92 (121.51–123.07) |  |
| PHP | PHP 8.3.6 (cli) (built: Nov 18 2026 23:42:07) (NTS) |  | 3.840 (3.840–3.850) | 3.790 (3.790–3.810) | 53.39 (52.68–53.82) |  |
| Java | javac 21.0.13.1 | 0.590 | 4.590 (4.480–6.060) | 5.260 (5.060–6.660) | 649.75 (570.86–710.09) | 18 |
| JavaScript / Node.js | v24.18.0 |  | 4.900 (4.650–5.220) | 4.890 (4.630–5.200) | 99.95 (99.03–100.71) |  |
| Visual Basic | dotnet SDK 11.0.100 | 2.348 | 6.920 (6.890–7.130) | 7.260 (7.180–7.400) | 96.16 (93.79–96.72) | 15 |
| C# | dotnet SDK 11.0.100 | 2.949 | 7.120 (7.080–7.160) | 7.410 (7.380–7.430) | 97.64 (97.48–98.53) | 17 |
| Crystal | Crystal 1.22.3 [3462c0774] (2026-11-13) | 14.494 | 8.280 (7.610–9.890) | 12.540 (10.770–13.860) | 58.68 (57.88–58.73) | 1779 |
| Python / CPython | Python 3.12.3 |  | 10.440 (10.380–10.490) | 10.390 (10.300–10.430) | 29.71 (29.47–30.00) |  |
| Goose · JIT | Goose v2026.4 --jit (TinyCC) |  | 11.020 (10.850–11.180) | 10.910 (10.750–11.110) | 49.40 (49.34–50.17) |  |
| Dart | Dart SDK version: 2.16.1 (stable) (Tue Feb 8 12:02:33 2022 +0100) on "linux_x64" | 2.732 | 11.630 (11.610–11.650) | 11.510 (11.490–11.550) | 163.17 (162.31–163.87) | 5994 |
| Python / PyPy | Python 2.7.18 (7.3.9+dfsg-1, Apr 01 2022, 21:40:34) |  | 12.020 (12.000–12.310) | 11.860 (11.850–12.140) | 118.92 (118.42–119.52) |  |
| Nim | Nim Compiler Version 2.4.2 [Linux: amd64] | 2.063 | 13.500 (13.330–14.120) | 13.350 (13.170–13.970) | 95.84 (95.84–96.59) | 235 |
| Zig | 0.17.1 | 16.945 | 13.810 (13.700–14.050) | 7.030 (6.950–7.050) | 280.97 (280.94–280.97) | 4372 |
| Ruby | ruby 2.7.6p219 (2022-04-12 revision c9c2245c0a) [x86_64-linux] |  | 14.710 (14.680–15.180) | 14.580 (14.580–15.080) | 45.52 (44.54–45.58) |  |
| Julia | julia version 1.13.4 |  | 17.630 (16.640–24.530) | 18.460 (17.440–24.530) | 358.28 (354.73–365.50) |  |
| Go | go version go1.26.4 linux/amd64 | 2.299 | 20.410 (19.010–26.500) | 31.260 (30.470–34.160) | 50.71 (49.65–51.86) | 2929 |
| V | V 0.5.2 ca8db7c | 25.790 | 21.530 (21.090–21.770) | 21.320 (20.880–21.510) | 122.66 (121.86–122.66) | 1749 |
| Lua / LuaJIT | LuaJIT 2.1.1703358377 -- Copyright (C) 2005-2023 Mike Pall. https://luajit.org/ |  | 25.120 (24.930–25.720) | 24.930 (24.780–25.470) | 46.30 (45.61–46.57) |  |

#### Typed record

![JSON · Typed record runtime chart](benchmarks/charts/json-record.svg)
![JSON · Typed record peak memory chart](benchmarks/charts/json-record-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Goose | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 1.595 | 1.480 (1.450–1.490) | 1.450 (1.430–1.460) | 28.87 (28.62–29.11) | 143 |
| Rust | cargo 1.93.1 (083ac5135 2025-12-15) |  | 1.520 (1.510–1.640) | 1.500 (1.480–1.610) | 30.66 (30.66–30.85) | 632 |
| C++ / GCC | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 |  | 2.700 (2.640–2.760) | 2.670 (2.620–2.730) | 22.34 (22.34–22.59) | 71 |
| Zig | 0.17.1 |  | 2.850 (2.790–2.850) | 2.290 (2.250–2.290) | 165.38 (163.94–165.57) | 4372 |
| JavaScript / Deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) |  | 3.220 (3.090–3.970) | 3.210 (3.070–3.940) | 90.64 (89.57–91.09) |  |
| C# | dotnet SDK 11.0.100 | 2.357 | 3.800 (3.780–3.940) | 4.170 (4.140–4.270) | 93.50 (90.55–93.74) | 17 |
| Visual Basic | dotnet SDK 11.0.100 | 2.222 | 4.000 (3.930–4.110) | 4.360 (4.340–4.530) | 94.95 (94.48–95.23) | 15 |
| JavaScript / Bun | 1.0.6 |  | 4.440 (4.400–4.450) | 4.410 (4.370–4.430) | 122.09 (122.06–122.84) |  |
| JavaScript / Node.js | v24.18.0 |  | 4.540 (4.480–4.830) | 4.510 (4.470–4.820) | 99.84 (98.83–100.86) |  |
| PHP | PHP 8.3.6 (cli) (built: Nov 18 2026 23:42:07) (NTS) |  | 5.230 (5.120–5.460) | 5.180 (5.080–5.380) | 54.13 (53.33–54.76) |  |
| Crystal | Crystal 1.22.3 [3462c0774] (2026-11-13) |  | 6.090 (6.060–6.230) | 10.430 (10.050–10.990) | 44.47 (44.23–44.68) | 1780 |
| Goose · JIT | Goose v2026.4 --jit (TinyCC) |  | 6.230 (6.230–6.290) | 6.160 (6.160–6.250) | 49.74 (48.93–50.13) |  |
| Java | javac 21.0.13.1 |  | 6.580 (6.570–6.780) | 7.360 (7.340–7.460) | 379.87 (363.23–423.78) | 18 |
| Go | go version go1.26.4 linux/amd64 |  | 6.680 (6.670–6.930) | 8.610 (8.490–8.840) | 47.71 (47.40–47.94) | 2929 |
| Nim | Nim Compiler Version 2.4.2 [Linux: amd64] |  | 6.820 (6.810–7.030) | 6.730 (6.700–6.930) | 96.59 (96.09–96.59) | 235 |
| Dart | Dart SDK version: 2.16.1 (stable) (Tue Feb 8 12:02:33 2022 +0100) on "linux_x64" |  | 11.080 (10.890–11.440) | 10.950 (10.790–11.270) | 162.47 (162.34–163.22) | 5994 |
| V | V 0.5.2 ca8db7c |  | 11.190 (11.050–11.430) | 10.960 (10.860–11.200) | 123.56 (121.80–124.46) | 1749 |
| Python / PyPy | Python 2.7.18 (7.3.9+dfsg-1, Apr 01 2022, 21:40:34) |  | 11.470 (11.440–11.550) | 11.340 (11.330–11.390) | 108.70 (108.46–111.15) |  |
| Python / CPython | Python 3.12.3 |  | 12.790 (12.760–13.030) | 12.700 (12.640–12.920) | 29.21 (28.94–29.67) |  |
| C / GCC · JSON-GLib | gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.253 | 16.730 (16.670–17.160) | 16.690 (16.610–17.100) | 9.09 (8.60–9.86) | 27 |
| Ruby | ruby 2.7.6p219 (2022-04-12 revision c9c2245c0a) [x86_64-linux] |  | 19.490 (18.820–19.570) | 19.330 (18.700–19.410) | 45.54 (45.29–46.28) |  |
| Julia | julia version 1.13.4 |  | 26.090 (25.100–29.060) | 26.690 (25.690–29.140) | 365.21 (364.03–378.38) |  |
| Lua / LuaJIT | LuaJIT 2.1.1703358377 -- Copyright (C) 2005-2023 Mike Pall. https://luajit.org/ |  | 27.890 (25.840–31.540) | 27.510 (25.620–29.870) | 44.59 (43.66–45.50) |  |

### Big integer arithmetic

Sixteen rounds of 1,000 deterministic 128-bit operand pairs. Checksums verify arbitrary-precision addition, multiplication, quotient, and remainder.

![Big integer arithmetic runtime chart](benchmarks/charts/bigint.svg)
![Big integer arithmetic peak memory chart](benchmarks/charts/bigint-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Crystal | Crystal 1.22.3 [3462c0774] (2026-11-13) | 11.174 | 0.010 (0.010–0.020) | 0.010 (0.010–0.010) | 4.27 (4.27–4.30) | 1360 |
| Go | go version go1.26.4 linux/amd64 | 0.995 | 0.020 (0.010–0.020) | 0.010 (0.010–0.010) | 5.84 (5.36–6.59) | 2559 |
| Dart | Dart SDK version: 2.16.1 (stable) (Tue Feb 8 12:02:33 2022 +0100) on "linux_x64" | 3.351 | 0.030 (0.030–0.030) | 0.020 (0.020–0.020) | 18.96 (18.46–19.09) | 5876 |
| Rust | rustc 1.93.1 (01f6ddf75 2026-02-11) | 0.428 | 0.030 (0.030–0.030) | 0.020 (0.020–0.020) | 2.11 (1.81–2.20) | 3821 |
| JavaScript / Node.js | v24.18.0 |  | 0.040 (0.040–0.040) | 0.030 (0.030–0.040) | 55.66 (55.17–55.75) |  |
| C / GCC | gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.156 | 0.050 (0.050–0.050) | 0.050 (0.050–0.050) | 1.82 (1.81–1.82) | 21 |
| C++ / GCC | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.191 | 0.050 (0.050–0.050) | 0.050 (0.040–0.050) | 1.82 (1.82–1.82) | 21 |
| Python / CPython | Python 3.12.3 |  | 0.050 (0.040–0.060) | 0.040 (0.030–0.050) | 10.44 (10.19–10.72) |  |
| Nim | Nim Compiler Version 2.4.2 [Linux: amd64] | 2.242 | 0.050 (0.050–0.050) | 0.050 (0.040–0.050) | 1.82 (1.80–1.82) | 107 |
| JavaScript / Deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) |  | 0.050 (0.050–0.050) | 0.040 (0.030–0.040) | 45.39 (45.04–46.63) |  |
| Python / PyPy | Python 2.7.18 (7.3.9+dfsg-1, Apr 01 2022, 21:40:34) |  | 0.060 (0.060–0.070) | 0.030 (0.020–0.030) | 60.80 (60.77–61.29) |  |
| JavaScript / Bun | 1.0.6 |  | 0.070 (0.060–0.070) | 0.040 (0.040–0.050) | 63.27 (63.05–63.41) |  |
| Ruby | ruby 2.7.6p219 (2022-04-12 revision c9c2245c0a) [x86_64-linux] |  | 0.090 (0.080–0.090) | 0.060 (0.050–0.060) | 21.35 (20.80–21.43) |  |
| C# | dotnet SDK 11.0.100 | 4.138 | 0.090 (0.090–0.100) | 0.070 (0.060–0.070) | 36.65 (36.29–36.98) | 6 |
| Visual Basic | dotnet SDK 11.0.100 | 3.105 | 0.090 (0.080–0.090) | 0.060 (0.050–0.060) | 35.91 (35.54–36.18) | 6 |
| V | V 0.5.2 ca8db7c | 0.721 | 0.100 (0.100–0.110) | 0.100 (0.090–0.110) | 3.75 (3.73–3.77) | 1005 |
| Goose | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.356 | 0.110 (0.110–0.110) | 0.110 (0.110–0.110) | 1.81 (1.58–1.87) | 78 |
| C / TCC | tcc version 0.9.27 (x86_64 Linux) | 0.007 | 0.130 (0.130–0.140) | 0.130 (0.120–0.130) | 1.82 (1.56–1.87) | 10 |
| Zig | 0.17.1 | 15.491 | 0.180 (0.160–0.180) | 0.020 (0.020–0.030) | 9.34 (8.84–9.34) | 3876 |
| Java | javac 21.0.13.1 | 0.781 | 0.190 (0.190–0.200) | 0.520 (0.480–0.530) | 74.89 (73.88–78.64) | 3 |
| Lua / LuaJIT | LuaJIT 2.1.1703358377 -- Copyright (C) 2005-2023 Mike Pall. https://luajit.org/ |  | 0.430 (0.410–0.450) | 0.420 (0.400–0.440) | 4.64 (3.90–4.68) |  |
| Julia | julia version 1.13.4 |  | 0.550 (0.500–0.550) | 1.410 (1.360–1.440) | 235.53 (235.47–236.85) |  |
| Goose · JIT | Goose v2026.4 --jit (TinyCC) |  | 0.610 (0.590–0.630) | 0.600 (0.580–0.610) | 14.54 (14.07–14.93) |  |
| PHP | PHP 8.3.6 (cli) (built: Nov 18 2026 23:42:07) (NTS) |  | 1.070 (1.010–1.080) | 1.050 (1.000–1.070) | 18.39 (18.08–18.51) |  |

### Numeric comb sort

10,000,000 numeric values.

![Numeric comb sort runtime chart](benchmarks/charts/num-comb.svg)
![Numeric comb sort peak memory chart](benchmarks/charts/num-comb-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Goose | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.106 | 0.450 (0.410–0.500) | 0.400 (0.370–0.450) | 77.33 (77.14–77.33) | 78 |
| Go | go version go1.26.4 linux/amd64 | 0.841 | 0.520 (0.520–0.540) | 0.480 (0.470–0.500) | 78.76 (77.70–79.01) | 2342 |
| Rust | rustc 1.93.1 (01f6ddf75 2026-02-11) | 0.589 | 0.530 (0.530–0.540) | 0.490 (0.490–0.500) | 77.38 (77.18–77.43) | 3803 |
| JavaScript / Bun | 1.0.6 |  | 0.540 (0.540–0.630) | 0.500 (0.490–0.590) | 121.36 (121.29–121.45) |  |
| C# | dotnet SDK 11.0.100 | 2.766 | 0.540 (0.520–0.560) | 0.480 (0.470–0.500) | 96.86 (96.70–97.04) | 5 |
| C++ / GCC | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.099 | 0.560 (0.550–0.600) | 0.510 (0.500–0.560) | 78.75 (78.75–78.75) | 16 |
| C / GCC | gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.057 | 0.630 (0.620–0.640) | 0.580 (0.570–0.600) | 76.58 (76.30–77.05) | 16 |
| Crystal | Crystal 1.22.3 [3462c0774] (2026-11-13) | 10.316 | 0.650 (0.640–0.690) | 0.560 (0.550–0.580) | 134.06 (125.55–134.42) | 1294 |
| Java | javac 21.0.13.1 | 0.413 | 0.670 (0.640–0.680) | 0.620 (0.590–0.630) | 115.03 (113.83–115.90) | 1 |
| Zig | 0.17.1 | 13.398 | 0.770 (0.750–0.790) | 0.720 (0.700–0.750) | 77.30 (77.30–77.30) | 3666 |
| Nim | Nim Compiler Version 2.4.2 [Linux: amd64] | 1.341 | 0.820 (0.780–0.820) | 0.760 (0.720–0.770) | 76.80 (76.30–77.05) | 73 |
| Julia | julia version 1.13.4 |  | 0.970 (0.970–0.970) | 1.930 (1.900–1.990) | 294.61 (292.86–294.84) |  |
| C / TCC | tcc version 0.9.27 (x86_64 Linux) | 0.006 | 1.100 (1.010–1.200) | 1.050 (0.970–1.160) | 77.07 (76.34–77.34) | 4 |
| Dart | Dart SDK version: 2.16.1 (stable) (Tue Feb 8 12:02:33 2022 +0100) on "linux_x64" | 2.788 | 1.410 (1.400–1.430) | 1.360 (1.340–1.390) | 85.91 (84.65–86.50) | 5813 |
| JavaScript / Deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) |  | 1.480 (1.360–1.490) | 1.400 (1.280–1.400) | 112.11 (110.66–112.75) |  |
| JavaScript / Node.js | v24.18.0 |  | 1.490 (1.430–1.540) | 1.410 (1.350–1.470) | 125.80 (125.78–126.57) |  |
| Goose · JIT | Goose v2026.4 --jit (TinyCC) |  | 1.630 (1.630–1.690) | 1.590 (1.560–1.620) | 89.47 (88.67–89.62) |  |
| Python / PyPy | Python 2.7.18 (7.3.9+dfsg-1, Apr 01 2022, 21:40:34) |  | 2.240 (2.200–2.240) | 2.170 (2.140–2.180) | 133.63 (131.81–133.92) |  |
| V | V 0.5.2 ca8db7c | 0.331 | 2.250 (2.250–2.430) | 2.180 (2.180–2.340) | 78.43 (78.19–78.93) | 771 |
| Lua / LuaJIT | LuaJIT 2.1.1703358377 -- Copyright (C) 2005-2023 Mike Pall. https://luajit.org/ |  | 3.520 (3.420–3.550) | 3.410 (3.320–3.440) | 129.41 (129.16–130.43) |  |
| PHP | PHP 8.3.6 (cli) (built: Nov 18 2026 23:42:07) (NTS) |  | 7.900 (7.870–8.030) | 7.750 (7.720–7.860) | 170.14 (169.32–170.22) |  |
| Python / CPython | Python 3.12.3 |  | 23.910 (23.720–24.070) | 23.540 (23.360–23.710) | 390.68 (390.26–392.04) |  |
| Ruby | ruby 2.7.6p219 (2022-04-12 revision c9c2245c0a) [x86_64-linux] |  | 27.520 (27.430–27.820) | 27.280 (27.190–27.580) | 96.53 (95.78–97.07) |  |

### Prime generation

Odd-candidate search through the first prime above 24,999,999. Trial division and segmented sieve implementations are reported separately.

#### Trial division

![Prime generation · trial division runtime chart](benchmarks/charts/prime.svg)
![Prime generation · trial division peak memory chart](benchmarks/charts/prime-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Rust | rustc 1.93.1 (01f6ddf75 2026-02-11) | 0.157 | 1.380 (1.370–1.380) | 1.360 (1.350–1.370) | 6.18 (5.93–6.64) | 3804 |
| Zig | 0.17.1 | 19.486 | 1.420 (1.420–1.440) | 1.410 (1.400–1.410) | 12.30 (12.12–12.80) | 3676 |
| C++ / GCC | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.497 | 1.460 (1.420–1.530) | 1.410 (1.400–1.420) | 10.70 (10.11–11.08) | 17 |
| Crystal | Crystal 1.22.3 [3462c0774] (2026-11-13) | 13.159 | 1.490 (1.450–1.490) | 1.450 (1.430–1.470) | 17.70 (13.99–22.16) | 1293 |
| Visual Basic | dotnet SDK 11.0.100 | 2.457 | 1.500 (1.500–1.600) | 1.480 (1.470–1.570) | 40.27 (40.24–40.66) | 5 |
| JavaScript / Bun | 1.0.6 |  | 1.540 (1.510–1.580) | 1.500 (1.470–1.520) | 76.18 (76.15–76.70) |  |
| C# | dotnet SDK 11.0.100 | 2.853 | 1.570 (1.520–1.570) | 1.520 (1.490–1.540) | 40.12 (39.21–40.65) | 5 |
| Lua / LuaJIT | LuaJIT 2.1.1703358377 -- Copyright (C) 2005-2023 Mike Pall. https://luajit.org/ |  | 1.600 (1.550–1.640) | 1.570 (1.530–1.610) | 18.41 (18.39–18.44) |  |
| JavaScript / Node.js | v24.18.0 |  | 1.630 (1.620–1.640) | 1.580 (1.580–1.580) | 97.46 (96.60–97.79) |  |
| Goose | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.095 | 1.640 (1.630–1.670) | 1.620 (1.620–1.640) | 5.83 (5.58–6.31) | 78 |
| JavaScript / Deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) |  | 1.670 (1.650–1.710) | 1.620 (1.600–1.660) | 81.02 (80.29–81.04) |  |
| Go | go version go1.26.4 linux/amd64 | 0.848 | 1.710 (1.710–1.720) | 1.690 (1.670–1.730) | 43.95 (42.58–46.66) | 2342 |
| Nim | Nim Compiler Version 2.4.2 [Linux: amd64] | 0.579 | 1.730 (1.720–1.760) | 1.690 (1.680–1.720) | 33.30 (27.05–36.55) | 74 |
| Julia | julia version 1.13.4 |  | 1.770 (1.760–1.840) | 2.730 (2.730–2.750) | 225.71 (224.12–225.88) |  |
| Dart | Dart SDK version: 2.16.1 (stable) (Tue Feb 8 12:02:33 2022 +0100) on "linux_x64" | 3.361 | 2.000 (1.900–2.100) | 1.950 (1.850–2.040) | 41.14 (41.11–41.19) | 5812 |
| V | V 0.5.2 ca8db7c | 0.369 | 2.450 (2.430–2.490) | 2.440 (2.400–2.460) | 12.45 (12.43–12.93) | 771 |
| Java | javac 21.0.13.1 | 0.550 | 2.460 (2.360–2.480) | 2.480 (2.420–2.500) | 198.30 (197.93–206.83) | 1 |
| Python / PyPy | Python 2.7.18 (7.3.9+dfsg-1, Apr 01 2022, 21:40:34) |  | 2.750 (2.680–2.820) | 2.620 (2.530–2.680) | 80.28 (78.84–80.97) |  |
| Goose · JIT | Goose v2026.4 --jit (TinyCC) |  | 3.330 (3.320–3.380) | 3.300 (3.280–3.360) | 13.63 (13.49–13.71) |  |
| PHP | PHP 8.3.6 (cli) (built: Nov 18 2026 23:42:07) (NTS) |  | 18.190 (17.530–18.280) | 18.010 (17.340–18.070) | 48.82 (48.53–49.58) |  |
| Ruby | ruby 2.7.6p219 (2022-04-12 revision c9c2245c0a) [x86_64-linux] |  | 51.910 (47.460–53.290) | 51.490 (47.120–52.820) | 31.01 (30.29–31.07) |  |

#### Segmented sieve

![Prime generation · segmented sieve runtime chart](benchmarks/charts/prime-segmented.svg)
![Prime generation · segmented sieve peak memory chart](benchmarks/charts/prime-segmented-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| C++ / GCC | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.493 | 0.020 (0.020–0.020) | 0.020 (0.020–0.020) | 3.26 (3.05–3.32) | 17 |
| Zig | 0.17.1 | 20.838 | 0.020 (0.020–0.020) | 0.020 (0.020–0.020) | 1.87 (1.57–1.88) | 3681 |
| Rust | rustc 1.93.1 (01f6ddf75 2026-02-11) | 0.302 | 0.030 (0.020–0.030) | 0.020 (0.020–0.020) | 1.82 (1.82–1.82) | 3804 |
| Goose | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.107 | 0.030 (0.030–0.030) | 0.020 (0.020–0.030) | 1.82 (1.82–1.88) | 78 |
| Nim | Nim Compiler Version 2.4.2 [Linux: amd64] | 0.656 | 0.040 (0.040–0.040) | 0.040 (0.040–0.040) | 1.82 (1.82–1.82) | 79 |
| Go | go version go1.26.4 linux/amd64 | 1.128 | 0.040 (0.040–0.040) | 0.030 (0.030–0.040) | 2.33 (2.33–2.33) | 2342 |
| C# | dotnet SDK 11.0.100 | 4.156 | 0.070 (0.070–0.070) | 0.050 (0.050–0.050) | 27.46 (27.20–27.84) | 5 |
| Lua / LuaJIT | LuaJIT 2.1.1703358377 -- Copyright (C) 2005-2023 Mike Pall. https://luajit.org/ |  | 0.070 (0.070–0.070) | 0.070 (0.060–0.070) | 2.69 (2.63–2.70) |  |
| Crystal | Crystal 1.22.3 [3462c0774] (2026-11-13) | 12.957 | 0.080 (0.070–0.080) | 0.070 (0.060–0.070) | 3.18 (2.64–3.20) | 1296 |
| Dart | Dart SDK version: 2.16.1 (stable) (Tue Feb 8 12:02:33 2022 +0100) on "linux_x64" | 4.981 | 0.080 (0.070–0.090) | 0.070 (0.060–0.070) | 10.54 (10.52–10.56) | 5813 |
| Visual Basic | dotnet SDK 11.0.100 | 3.131 | 0.080 (0.070–0.080) | 0.050 (0.050–0.060) | 27.19 (26.98–27.43) | 5 |
| JavaScript / Bun | 1.0.6 |  | 0.090 (0.080–0.100) | 0.100 (0.100–0.110) | 49.91 (49.02–50.01) |  |
| JavaScript / Deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) |  | 0.100 (0.100–0.100) | 0.090 (0.080–0.100) | 37.21 (36.98–37.34) |  |
| V | V 0.5.2 ca8db7c | 0.669 | 0.100 (0.100–0.110) | 0.100 (0.100–0.100) | 2.43 (2.43–2.43) | 771 |
| Goose · JIT | Goose v2026.4 --jit (TinyCC) |  | 0.100 (0.100–0.100) | 0.090 (0.090–0.100) | 9.31 (9.18–9.64) |  |
| Java | javac 21.0.13.1 | 0.734 | 0.110 (0.100–0.140) | 0.120 (0.100–0.180) | 40.36 (40.34–41.12) | 2 |
| JavaScript / Node.js | v24.18.0 |  | 0.120 (0.120–0.130) | 0.120 (0.110–0.120) | 52.68 (52.23–52.96) |  |
| Python / PyPy | Python 2.7.18 (7.3.9+dfsg-1, Apr 01 2022, 21:40:34) |  | 0.170 (0.160–0.180) | 0.130 (0.120–0.130) | 77.61 (77.53–78.27) |  |
| Julia | julia version 1.13.4 |  | 0.410 (0.390–0.500) | 1.350 (1.330–1.370) | 206.23 (202.96–206.27) |  |
| PHP | PHP 8.3.6 (cli) (built: Nov 18 2026 23:42:07) (NTS) |  | 0.590 (0.540–0.600) | 0.560 (0.520–0.570) | 18.32 (18.30–18.53) |  |
| Ruby | ruby 2.7.6p219 (2022-04-12 revision c9c2245c0a) [x86_64-linux] |  | 1.290 (1.260–1.300) | 1.250 (1.230–1.270) | 20.81 (20.05–21.04) |  |
| Python / CPython | Python 3.12.3 |  | 3.290 (3.100–3.980) | 3.250 (3.070–3.770) | 9.94 (9.01–9.96) |  |


<details>
<summary>Not measured (1)</summary>

- Python / CPython · prime: exceeded the 60-second sample limit; not measured

</details>

### Sorting algorithms

Quadratic algorithms use 200,000 items; the other algorithms use 10,000,000 items. Results and charts are split by input size.

#### N=200,000

![Sorting algorithms · 200,000 items runtime chart](benchmarks/charts/sort-200k.svg)
![Sorting algorithms · 200,000 items peak memory chart](benchmarks/charts/sort-200k-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| C++ / GCC · binary insertion sort | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.295 | 0.520 (0.510–0.570) | 0.520 (0.510–0.570) | 3.27 (3.20–3.45) | 16 |
| C# · binary insertion sort | dotnet SDK 11.0.100 | 3.322 | 0.560 (0.550–0.560) | 0.540 (0.530–0.540) | 21.36 (20.96–21.46) | 5 |
| Goose · binary insertion sort | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.393 | 0.670 (0.640–0.680) | 0.660 (0.640–0.670) | 2.08 (2.08–2.08) | 83 |
| Zig · binary insertion sort | 0.17.1 | 15.677 | 1.030 (1.020–1.070) | 1.020 (1.010–1.060) | 2.32 (2.32–2.38) | 3813 |
| Goose · insertion sort | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.295 | 2.780 (2.750–2.860) | 2.760 (2.730–2.850) | 1.87 (1.83–2.08) | 83 |
| Zig · insertion sort | 0.17.1 |  | 3.280 (3.250–3.290) | 3.260 (3.240–3.280) | 2.32 (2.13–2.32) | 3813 |
| Zig · selection sort | 0.17.1 |  | 3.970 (3.970–4.010) | 3.950 (3.950–3.980) | 2.32 (2.32–2.38) | 3813 |
| C# · insertion sort | dotnet SDK 11.0.100 | 2.217 | 4.810 (4.780–4.990) | 4.770 (4.730–4.950) | 21.47 (20.36–21.91) | 5 |
| C++ / GCC · insertion sort | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.233 | 4.950 (4.520–5.060) | 4.930 (4.510–5.020) | 3.51 (3.50–3.53) | 16 |
| C# · selection sort | dotnet SDK 11.0.100 | 2.184 | 5.090 (4.960–5.220) | 5.060 (4.940–5.170) | 21.73 (21.00–22.45) | 5 |
| Goose · JIT · binary insertion sort | Goose v2026.4 --jit (TinyCC) |  | 14.970 (14.800–15.050) | 14.900 (14.760–14.990) | 15.68 (14.83–16.02) |  |
| Goose · JIT · insertion sort | Goose v2026.4 --jit (TinyCC) |  | 19.710 (19.540–20.730) | 19.510 (19.320–20.630) | 15.75 (15.70–16.33) |  |
| V · binary insertion sort | V 0.5.2 ca8db7c | 13.132 | 24.060 (23.920–24.570) | 23.860 (23.810–24.510) | 3.27 (3.22–3.27) | 1009 |
| Goose · JIT · selection sort | Goose v2026.4 --jit (TinyCC) |  | 29.870 (29.490–29.890) | 29.650 (29.180–29.660) | 15.59 (15.55–15.95) |  |
| C++ / GCC · selection sort | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.329 | 32.170 (31.380–32.530) | 32.010 (31.260–32.370) | 3.51 (3.50–3.53) | 16 |
| Goose · selection sort | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.315 | 33.100 (33.060–33.220) | 32.980 (32.900–33.090) | 2.08 (2.07–2.08) | 83 |
| Zig · bubble sort | 0.17.1 |  | 35.250 (35.220–35.350) | 35.130 (35.050–35.200) | 2.32 (2.32–2.32) | 3813 |
| C# · bubble sort | dotnet SDK 11.0.100 | 2.235 | 38.580 (38.150–38.640) | 38.370 (37.970–38.420) | 21.20 (21.04–21.52) | 5 |
| V · insertion sort | V 0.5.2 ca8db7c | 0.470 | 43.260 (42.750–47.200) | 42.920 (42.580–47.090) | 3.25 (3.02–3.28) | 1009 |
| C++ / GCC · bubble sort | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.274 | 95.800 (94.160–96.690) | 95.100 (93.730–96.010) | 3.50 (3.45–3.53) | 16 |
| Goose · bubble sort | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.450 | 98.300 (97.920–98.700) | 97.420 (97.270–97.690) | 2.08 (2.08–2.08) | 83 |

#### N=10,000,000

![Sorting algorithms · 10,000,000 items runtime chart](benchmarks/charts/sort.svg)
![Sorting algorithms · 10,000,000 items peak memory chart](benchmarks/charts/sort-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Zig · introsort | 0.17.1 |  | 0.600 (0.600–0.600) | 0.570 (0.570–0.580) | 39.07 (38.82–39.57) | 3813 |
| C++ / GCC · introsort | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.344 | 0.620 (0.620–0.630) | 0.600 (0.600–0.600) | 40.50 (40.46–40.75) | 17 |
| Goose · introsort | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.275 | 0.680 (0.680–0.690) | 0.650 (0.650–0.670) | 39.33 (39.33–39.58) | 83 |
| Zig · TimSort | 0.17.1 |  | 0.730 (0.710–0.750) | 0.690 (0.680–0.710) | 58.63 (58.57–58.81) | 3813 |
| C# · introsort | dotnet SDK 11.0.100 | 2.132 | 0.830 (0.790–0.840) | 0.790 (0.770–0.800) | 59.44 (59.21–59.81) | 5 |
| C++ / GCC · TimSort | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.303 | 0.900 (0.900–0.900) | 0.840 (0.840–0.850) | 78.20 (77.75–78.48) | 17 |
| Zig · merge sort | 0.17.1 |  | 0.900 (0.840–0.910) | 0.850 (0.790–0.850) | 77.57 (77.32–77.82) | 3813 |
| Zig · comb sort | 0.17.1 |  | 0.930 (0.910–0.940) | 0.900 (0.880–0.910) | 39.05 (38.82–39.82) | 3813 |
| Goose · TimSort | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.425 | 0.940 (0.910–0.950) | 0.890 (0.860–0.890) | 77.33 (76.83–77.58) | 83 |
| Rust · TimSort | rustc 1.93.1 (01f6ddf75 2026-02-11) | 0.207 | 0.940 (0.920–0.980) | 0.900 (0.880–0.940) | 58.36 (58.12–58.85) | 3801 |
| C++ / GCC · merge sort | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.627 | 0.960 (0.950–0.960) | 0.910 (0.900–0.910) | 69.11 (68.93–69.24) | 17 |
| C++ / GCC · comb sort | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.326 | 1.010 (0.990–1.020) | 0.990 (0.970–0.990) | 40.26 (39.71–40.71) | 16 |
| Go · TimSort | go version go1.26.4 linux/amd64 | 0.680 | 1.070 (1.060–1.080) | 1.020 (1.010–1.040) | 59.32 (59.07–59.32) | 1790 |
| C# · merge sort | dotnet SDK 11.0.100 | 2.269 | 1.070 (1.070–1.090) | 1.020 (1.010–1.040) | 96.98 (96.42–97.71) | 5 |
| C# · TimSort | dotnet SDK 11.0.100 | 2.544 | 1.070 (1.070–1.090) | 1.030 (1.030–1.050) | 80.64 (80.15–81.29) | 7 |
| C# · comb sort | dotnet SDK 11.0.100 | 2.525 | 1.090 (1.070–1.220) | 1.060 (1.040–1.180) | 58.64 (57.94–58.81) | 5 |
| Goose · comb sort | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.328 | 1.150 (1.120–1.180) | 1.100 (1.070–1.150) | 39.58 (39.08–39.58) | 83 |
| Zig · Shell sort | 0.17.1 |  | 1.190 (1.180–1.220) | 1.160 (1.150–1.180) | 39.57 (39.08–39.57) | 3813 |
| Goose · merge sort | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.350 | 1.220 (1.120–1.240) | 1.150 (1.050–1.180) | 77.34 (77.08–77.58) | 83 |
| C++ / GCC · Shell sort | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.449 | 1.290 (1.260–1.380) | 1.260 (1.240–1.350) | 40.50 (40.15–40.50) | 17 |
| C# · Shell sort | dotnet SDK 11.0.100 | 2.316 | 1.350 (1.350–1.390) | 1.320 (1.310–1.320) | 59.60 (59.52–59.90) | 5 |
| Goose · JIT · introsort | Goose v2026.4 --jit (TinyCC) |  | 1.400 (1.350–1.420) | 1.350 (1.310–1.380) | 53.04 (52.14–53.64) |  |
| Goose · Shell sort | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.281 | 1.520 (1.490–1.530) | 1.490 (1.470–1.490) | 39.33 (38.83–39.58) | 83 |
| C++ / GCC · heap sort | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.621 | 1.740 (1.550–1.850) | 1.710 (1.520–1.810) | 39.95 (39.75–40.75) | 16 |
| V · introsort | V 0.5.2 ca8db7c | 0.491 | 1.910 (1.890–1.930) | 1.880 (1.840–1.900) | 40.47 (40.19–40.48) | 1009 |
| Goose · JIT · merge sort | Goose v2026.4 --jit (TinyCC) |  | 2.340 (2.330–2.350) | 2.260 (2.250–2.290) | 91.32 (91.05–91.37) |  |
| Goose · JIT · TimSort | Goose v2026.4 --jit (TinyCC) |  | 2.370 (2.270–2.450) | 2.310 (2.220–2.390) | 90.49 (90.44–91.05) |  |
| C# · heap sort | dotnet SDK 11.0.100 | 2.349 | 2.410 (2.370–2.540) | 2.360 (2.320–2.470) | 58.19 (57.82–58.32) | 5 |
| Zig · heap sort | 0.17.1 |  | 2.690 (2.670–2.840) | 2.650 (2.640–2.790) | 39.32 (39.07–39.82) | 3813 |
| Goose · JIT · comb sort | Goose v2026.4 --jit (TinyCC) |  | 2.710 (2.700–2.750) | 2.670 (2.670–2.720) | 53.25 (51.77–53.57) |  |
| Goose · heap sort | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.353 | 3.320 (3.150–3.420) | 3.280 (3.060–3.380) | 39.58 (39.08–39.58) | 83 |
| Goose · JIT · Shell sort | Goose v2026.4 --jit (TinyCC) |  | 3.750 (3.630–3.910) | 3.710 (3.590–3.860) | 53.29 (52.71–53.38) |  |
| V · TimSort | V 0.5.2 ca8db7c | 0.491 | 4.050 (4.050–4.130) | 3.980 (3.950–4.040) | 78.75 (77.91–78.76) | 1009 |
| V · comb sort | V 0.5.2 ca8db7c | 0.496 | 4.430 (4.340–4.450) | 4.340 (4.260–4.350) | 40.50 (40.48–40.52) | 1009 |
| V · Shell sort | V 0.5.2 ca8db7c | 0.494 | 4.810 (4.730–4.940) | 4.740 (4.670–4.870) | 40.39 (40.22–40.48) | 1009 |
| V · merge sort | V 0.5.2 ca8db7c | 0.474 | 5.020 (4.960–5.080) | 4.950 (4.880–4.990) | 78.48 (77.89–78.73) | 1009 |
| Goose · JIT · heap sort | Goose v2026.4 --jit (TinyCC) |  | 7.270 (6.920–7.520) | 7.210 (6.880–7.460) | 52.75 (52.30–53.01) |  |
| V · heap sort | V 0.5.2 ca8db7c | 0.522 | 7.720 (7.540–8.020) | 7.670 (7.490–7.950) | 40.27 (39.77–40.52) | 1009 |


<details>
<summary>Not measured (3)</summary>

- V · bubble sort (N=200,000): exceeded the 60-second sample limit; not measured
- V · selection sort (N=200,000): exceeded the 60-second sample limit; not measured
- Goose · JIT · bubble sort (N=200,000): exceeded the 60-second sample limit; not measured

</details>

### String comb sort

10,000,000 decimal strings.

![String comb sort runtime chart](benchmarks/charts/str-comb.svg)
![String comb sort peak memory chart](benchmarks/charts/str-comb-memory.svg)

| Implementation | Interpreter / compiler | Compile time (s) | Real time (s) | CPU time (s) | Peak RAM (MiB) | Binary size (KiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Goose | Goose v2026.4 + gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.110 | 2.880 (2.720–2.900) | 2.780 (2.620–2.790) | 162.33 (162.08–162.58) | 78 |
| Go | go version go1.26.4 linux/amd64 | 0.774 | 3.180 (3.180–3.240) | 3.090 (3.040–3.120) | 233.39 (233.14–233.89) | 2342 |
| C++ / GCC | g++ (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.325 | 3.600 (3.370–3.720) | 3.430 (3.200–3.530) | 306.50 (306.22–307.50) | 17 |
| C / GCC | gcc (Ubuntu 13.3.0-6ubuntu2~24.04.1) 13.3.0 | 0.066 | 4.170 (4.150–4.220) | 3.970 (3.940–4.030) | 381.35 (381.10–382.60) | 16 |
| Nim | Nim Compiler Version 2.4.2 [Linux: amd64] | 1.609 | 4.230 (3.980–4.680) | 4.020 (3.790–4.450) | 307.55 (306.55–307.55) | 78 |
| Zig | 0.17.1 | 14.610 | 4.550 (4.530–4.580) | 4.380 (4.370–4.380) | 229.80 (229.55–229.81) | 3684 |
| C / TCC | tcc version 0.9.27 (x86_64 Linux) | 0.006 | 5.080 (4.990–5.240) | 4.840 (4.770–4.980) | 379.84 (379.59–380.41) | 5 |
| Java | javac 21.0.13.1 | 0.465 | 5.970 (5.350–6.030) | 6.820 (6.210–6.970) | 682.85 (649.79–689.04) | 2 |
| Crystal | Crystal 1.22.3 [3462c0774] (2026-11-13) | 10.418 | 6.470 (6.250–6.760) | 6.820 (6.690–7.510) | 449.92 (449.13–521.25) | 1295 |
| JavaScript / Bun | 1.0.6 |  | 6.620 (6.590–6.700) | 6.350 (6.340–6.430) | 597.26 (596.64–600.57) |  |
| Python / PyPy | Python 2.7.18 (7.3.9+dfsg-1, Apr 01 2022, 21:40:34) |  | 7.020 (6.940–7.090) | 6.690 (6.630–6.770) | 505.52 (505.29–506.34) |  |
| JavaScript / Node.js | v24.18.0 |  | 9.100 (7.850–10.410) | 8.660 (7.400–9.910) | 447.52 (446.61–448.77) |  |
| JavaScript / Deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) |  | 11.010 (10.390–11.140) | 10.520 (9.980–10.580) | 401.52 (401.06–401.91) |  |
| Julia | julia version 1.13.4 |  | 11.500 (11.380–11.580) | 12.170 (12.090–12.260) | 704.11 (697.70–705.57) |  |
| Dart | Dart SDK version: 2.16.1 (stable) (Tue Feb 8 12:02:33 2022 +0100) on "linux_x64" | 2.906 | 11.540 (11.400–11.700) | 11.540 (11.390–11.630) | 443.13 (417.33–495.76) | 5813 |
| V | V 0.5.2 ca8db7c | 0.365 | 12.300 (12.270–12.860) | 11.870 (11.870–12.450) | 543.94 (542.44–544.37) | 771 |
| Lua / LuaJIT | LuaJIT 2.1.1703358377 -- Copyright (C) 2005-2023 Mike Pall. https://luajit.org/ |  | 13.530 (13.440–13.620) | 12.960 (12.920–13.070) | 640.02 (639.42–640.74) |  |
| Goose · JIT | Goose v2026.4 --jit (TinyCC) |  | 16.220 (15.760–16.560) | 15.950 (15.530–16.280) | 173.62 (173.36–174.23) |  |
| PHP | PHP 8.3.6 (cli) (built: Nov 18 2026 23:42:07) (NTS) |  | 27.210 (26.990–28.610) | 26.830 (26.580–28.150) | 473.47 (473.01–473.72) |  |
| Python / CPython | Python 3.12.3 |  | 35.530 (35.480–35.600) | 35.010 (34.950–35.100) | 542.98 (542.20–543.50) |  |
| Ruby | ruby 2.7.6p219 (2022-04-12 revision c9c2245c0a) [x86_64-linux] |  | 57.690 (57.310–58.050) | 57.000 (56.560–57.260) | 688.77 (688.34–689.03) |  |

These are local reference measurements of the checked-in implementations and toolchains, not a language ranking. Input sizes and implementations differ where noted. Run one workload at a time with `make benchmark-v WORKLOAD=assoc`, `make benchmark-toolchains WORKLOAD=assoc`, `make benchmark-goose-jit-parse`, or `make benchmark-zig-num-comb`; completed measurements are retained. Use `make benchmark-render` to rebuild tables and charts from saved measurements without running programs.
