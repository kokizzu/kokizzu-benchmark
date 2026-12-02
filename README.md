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
implementations of the numeric comb sort, string comb sort, and prime
generation workloads in `goose/`. They preserve the original 10,000,000-item
sort inputs and the prime generator's odd-candidate limit and output cadence.
The string version stores each decimal string in an inline 16-byte buffer,
which is large enough for this workload's values and lets Goose sort the strings
by indexed access.

To check and run the optimized binaries:

```sh
make goose-toolchain
make goose-check
make goose-bench
```

`goose-bench` builds each program with Goose v2026.4 and runs each binary three
times. The table reports the median process runtime, with the minimum and
maximum of those three runs. Compilation is not included. All sort runs verify
their final order; the prime run prints every 100,000th generated prime.

Measured on 2026-12-02 with GCC 13.3.0:

| Workload | Input | Median | Min–max |
| --- | ---: | ---: | ---: |
| Numeric comb sort | 10,000,000 `f64` values | 0.747 s | 0.734–0.770 s |
| String comb sort | 10,000,000 decimal strings | 3.252 s | 3.188–3.633 s |
| Prime generation | odd candidates through first prime above 9,999,999 | 0.486 s | 0.480–0.496 s |

These are local reference measurements, not cross-language rankings. Re-run
the Make targets above on the machine and toolchain you want to compare.
