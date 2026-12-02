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
v2026.4 and runs each binary three times. The table reports median process
runtime, with the minimum and maximum of those runs. Compilation is not
included. Association output is compared with the matching Go program; the
sort runs verify final order; the prime run prints every 100,000th generated
prime.

Measured on 2026-12-02 with GCC 13.3.0:

| Workload | Input | Median | Min–max |
| --- | ---: | ---: | ---: |
| Associative map | 12,000,000 iterations | 12.749 s | 12.557–12.857 s |
| Associative map (small) | 1,230,000 iterations | 0.875 s | 0.858–0.891 s |
| Numeric comb sort | 10,000,000 `f64` values | 0.699 s | 0.606–0.701 s |
| Prime generation | odd candidates through first prime above 9,999,999 | 0.483 s | 0.477–0.530 s |
| String comb sort | 10,000,000 decimal strings | 2.998 s | 2.946–3.038 s |

These are local reference measurements, not cross-language rankings. Re-run
the Make targets above on the machine and toolchain you want to compare.
