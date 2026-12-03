# Vendored BigInt

Source: [dandclark/BigInt](https://github.com/dandclark/BigInt), pinned to master commit `a8211dd5b8a02259b00c1769f770fc785a4ddda4` (2026-10-02). The vendored source comes from that revision; the vendored upstream files were otherwise unchanged; trailing horizontal whitespace and extra blank lines at EOF were normalized for clean repository diffs. The upstream project is MIT licensed; see `LICENSE.txt`.

The C/GCC variant links the local `BigInt.c` source. The C/TCC variant includes that same source through `BigInt_tcc.c`, which uses the upstream documented `SAFE_MATH_FAIL_DEFINED` hook and supplies the 32-bit `UINT_MAX` value because TinyCC's preprocessor does not handle the upstream width-shift check. No package manager or network download is used during a benchmark run.
