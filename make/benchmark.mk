.PHONY: benchmark-audit benchmark-all benchmark-missing-assoc benchmark-missing-num-comb benchmark-missing-parse benchmark-missing-bigint benchmark-goose benchmark-goose-jit benchmark-goose-jit-assoc benchmark-goose-jit-assoc-small benchmark-goose-jit-num-comb benchmark-goose-jit-prime benchmark-goose-jit-parse benchmark-goose-jit-bigint benchmark-goose-jit-sort benchmark-goose-jit-str-comb benchmark-goose-check benchmark-goose-hat-trie benchmark-goose-hat-trie-assoc benchmark-goose-hat-trie-assoc-small benchmark-goose-cedar-trie-assoc benchmark-goose-cedar-trie-assoc-small benchmark-goose-swiss-assoc benchmark-goose-swiss-assoc-small benchmark-goose-haxmap-assoc benchmark-goose-haxmap-assoc-small benchmark-goose-judy-assoc benchmark-goose-judy-assoc-small benchmark-goose-assoc-small benchmark-goose-prime benchmark-goose-sort benchmark-timsort benchmark-timsort-cpp benchmark-timsort-go benchmark-timsort-rust benchmark-timsort-goose benchmark-repair-assoc benchmark-repair-assoc-small benchmark-repair-assoc-js

benchmark-audit:
	bun scripts/benchmark-audit.mjs

benchmark-all:
	bun scripts/benchmark-all.mjs

benchmark-missing-assoc:
	bun scripts/benchmark-all.mjs workload-missing assoc

benchmark-missing-num-comb:
	bun scripts/benchmark-all.mjs workload-missing num-comb

.PHONY: benchmark-refresh-num-comb
benchmark-refresh-num-comb:
	bun scripts/benchmark-all.mjs workload-refresh num-comb

.PHONY: benchmark-refresh-goose-num-comb
benchmark-refresh-goose-num-comb:
	bun scripts/benchmark-all.mjs workload-refresh-variant num-comb "Goose · comb sort"

benchmark-missing-parse:
	bun scripts/benchmark-all.mjs workload-missing parse

benchmark-missing-bigint:
	bun scripts/benchmark-all.mjs workload-missing bigint

.PHONY: benchmark-missing-sort
benchmark-missing-sort:
	bun scripts/benchmark-all.mjs workload-missing sort

benchmark-goose:
	bun scripts/benchmark-all.mjs goose

benchmark-goose-jit: benchmark-goose-jit-assoc benchmark-goose-jit-assoc-small benchmark-goose-jit-num-comb benchmark-goose-jit-prime benchmark-goose-jit-parse benchmark-goose-jit-bigint benchmark-goose-jit-sort benchmark-goose-jit-str-comb

benchmark-goose-jit-assoc:
	bun scripts/benchmark-all.mjs goose-jit assoc

benchmark-goose-jit-assoc-small:
	bun scripts/benchmark-all.mjs goose-jit assoc-small

benchmark-goose-jit-num-comb:
	bun scripts/benchmark-all.mjs goose-jit num-comb

benchmark-goose-jit-prime:
	bun scripts/benchmark-all.mjs goose-jit prime

benchmark-goose-jit-parse:
	bun scripts/benchmark-all.mjs goose-jit parse

benchmark-goose-jit-bigint:
	bun scripts/benchmark-all.mjs goose-jit bigint

benchmark-goose-jit-sort:
	bun scripts/benchmark-all.mjs goose-jit sort

benchmark-goose-jit-str-comb:
	bun scripts/benchmark-all.mjs goose-jit str-comb

.PHONY: benchmark-zig benchmark-zig-assoc benchmark-zig-assoc-small benchmark-zig-num-comb benchmark-zig-prime benchmark-zig-parse benchmark-zig-bigint benchmark-zig-sort benchmark-zig-str-comb
benchmark-zig: benchmark-zig-assoc benchmark-zig-assoc-small benchmark-zig-num-comb benchmark-zig-prime benchmark-zig-parse benchmark-zig-bigint benchmark-zig-sort benchmark-zig-str-comb

benchmark-zig-assoc:
	bun scripts/benchmark-all.mjs zig assoc

benchmark-zig-assoc-small:
	bun scripts/benchmark-all.mjs zig assoc-small

benchmark-zig-num-comb:
	bun scripts/benchmark-all.mjs zig num-comb

benchmark-zig-prime:
	bun scripts/benchmark-all.mjs zig prime

benchmark-zig-parse:
	bun scripts/benchmark-all.mjs zig parse

benchmark-zig-bigint:
	bun scripts/benchmark-all.mjs zig bigint

benchmark-zig-sort:
	bun scripts/benchmark-all.mjs zig sort

benchmark-zig-str-comb:
	bun scripts/benchmark-all.mjs zig str-comb

.PHONY: benchmark-blood-num-comb
benchmark-blood-num-comb:
	bun scripts/benchmark-all.mjs workload-refresh-variant num-comb "Blood · comb sort"

benchmark-goose-check:
	bun scripts/benchmark-goose-check.mjs

benchmark-goose-hat-trie:
	bun scripts/benchmark-all.mjs goose-hat-trie $(WORKLOAD)

benchmark-goose-hat-trie-assoc:
	bun scripts/benchmark-all.mjs goose-hat-trie assoc

benchmark-goose-hat-trie-assoc-small:
	bun scripts/benchmark-all.mjs goose-hat-trie assoc-small

benchmark-goose-cedar-trie-assoc:
	bun scripts/benchmark-all.mjs goose-cedar-trie assoc

benchmark-goose-cedar-trie-assoc-small:
	bun scripts/benchmark-all.mjs goose-cedar-trie assoc-small

benchmark-goose-swiss-assoc:
	bun scripts/benchmark-all.mjs goose-swiss assoc

benchmark-goose-swiss-assoc-small:
	bun scripts/benchmark-all.mjs goose-swiss assoc-small

benchmark-goose-haxmap-assoc:
	bun scripts/benchmark-all.mjs goose-haxmap assoc

benchmark-goose-haxmap-assoc-small:
	bun scripts/benchmark-all.mjs goose-haxmap assoc-small

benchmark-goose-judy-assoc:
	bun scripts/benchmark-all.mjs goose-judy assoc

benchmark-goose-judy-assoc-small:
	bun scripts/benchmark-all.mjs goose-judy assoc-small

benchmark-goose-assoc-small:
	bun scripts/benchmark-all.mjs goose-assoc-small assoc-small

benchmark-goose-sort:
	bun scripts/benchmark-all.mjs goose-sort sort

benchmark-timsort:
	bun scripts/benchmark-all.mjs timsort sort $(VARIANT)

benchmark-timsort-cpp:
	bun scripts/benchmark-all.mjs timsort sort cpp

benchmark-timsort-go:
	bun scripts/benchmark-all.mjs timsort sort go

benchmark-timsort-rust:
	bun scripts/benchmark-all.mjs timsort sort rust

benchmark-timsort-goose:
	bun scripts/benchmark-all.mjs timsort sort goose

benchmark-goose-prime:
	bun scripts/benchmark-all.mjs goose-prime prime

.PHONY: benchmark-goose-prime-segmented-refresh benchmark-goose-jit-prime-segmented-refresh
benchmark-goose-prime-segmented-refresh:
	bun scripts/benchmark-all.mjs workload-refresh-variant prime "Goose · prime (segmented sieve)"

benchmark-goose-jit-prime-segmented-refresh:
	bun scripts/benchmark-all.mjs workload-refresh-variant prime "Goose · JIT · prime (segmented sieve)"

benchmark-repair-assoc:
	bun scripts/benchmark-all.mjs repair-workload assoc

benchmark-repair-assoc-small:
	bun scripts/benchmark-all.mjs repair-workload assoc-small

benchmark-repair-assoc-js:
	bun scripts/benchmark-all.mjs repair-variant assoc "JavaScript / Bun · object map"

.PHONY: benchmark-verify benchmark-prime benchmark-prime-missing benchmark-render benchmark-assoc benchmark-assoc-deps-plan benchmark-fetch-assoc-deps benchmark-verify-assoc-deps benchmark-process-status benchmark-v benchmark-v-prime benchmark-v-sort benchmark-v-refresh benchmark-v-refresh-assoc benchmark-v-refresh-assoc-small benchmark-v-verify benchmark-toolchains benchmark-toolchains-plan benchmark-update-v benchmark-install-toolchains benchmark-toolchains-verify benchmark-checkpoint-assoc benchmark-checkpoint-assoc-small benchmark-checkpoint-num-comb benchmark-checkpoint-prime benchmark-checkpoint-sort benchmark-checkpoint-str-comb benchmark-verify-assoc benchmark-verify-assoc-small benchmark-verify-num-comb benchmark-verify-prime benchmark-verify-sort benchmark-verify-str-comb
