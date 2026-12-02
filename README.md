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

## Goose language

This repository also includes [Goose](https://github.com/aardappel/goose)
implementations of the associative-map, numeric comb sort, string comb sort,
and prime generation workloads in `goose/`. The association program runs the
12,000,000-item workload by default; pass `small` to run the 1,230,000-item
variant. Both match the corresponding Go program's output. The sort programs
preserve the original 10,000,000-item inputs, and the prime program preserves
the odd-candidate limit and output cadence. The string sort stores each decimal
string in an inline 16-byte buffer, large enough for this workload's values and
allowing indexed comparison in Goose.

To check and run the optimized binaries:

```sh
make goose-toolchain
make goose-check
make goose-bench
```

For either association workload alone, use `make goose-bench-assoc` or
`make goose-bench-assoc-small`. `goose-bench` builds each program with Goose
v2026.4 and GCC, then runs each binary three times. Compilation is not included
in duration. Measurements use GNU `time` with the same `%U` CPU, `%e` real, and
`%M` RAM fields as the local `time` alias. Real duration and CPU time are in
seconds; peak resident memory is converted from KiB to MiB; binary size is the
compiled executable's byte size converted to KiB. Duration, CPU, and memory
show the median and min–max across the three runs. Association output is
compared with the matching Go program; sort output is checked for final order;
the prime run prints every 100,000th generated prime.

Measured on 2026-12-02:

| Language | Compiler / version | Workload | Input | Duration (real, s) | CPU time (s) | Peak memory (MiB) | Binary size (KiB) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| Goose | Goose v2026.4 + GCC 13.3.0 | Associative map | 12,000,000 iterations | 9.450 (8.880–9.580) | 8.350 (7.900–8.490) | 1,942.61 (1,942.33–1,942.81) | 81.84 |
| Goose | Goose v2026.4 + GCC 13.3.0 | Associative map (small) | 1,230,000 iterations | 0.790 (0.700–0.850) | 0.710 (0.630–0.770) | 126.06 (124.33–126.09) | 81.84 |
| Goose | Goose v2026.4 + GCC 13.3.0 | Numeric comb sort | 10,000,000 `f64` values | 0.550 (0.510–0.570) | 0.510 (0.470–0.530) | 77.33 (77.08–77.57) | 77.44 |
| Goose | Goose v2026.4 + GCC 13.3.0 | Prime generation | odd candidates through first prime above 9,999,999 | 0.490 (0.490–0.500) | 0.490 (0.470–0.490) | 5.58 (5.33–6.59) | 77.43 |
| Goose | Goose v2026.4 + GCC 13.3.0 | String comb sort | 10,000,000 decimal strings | 3.040 (2.980–3.330) | 2.920 (2.860–2.940) | 162.08 (162.08–162.58) | 77.44 |

These are local reference measurements, not cross-language rankings. Re-run
the Make targets above on the machine and toolchain you want to compare.
