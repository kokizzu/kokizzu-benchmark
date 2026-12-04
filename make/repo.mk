.PHONY: repo-state repo-stage repo-stage-json-fixtures repo-stage-json repo-stage-judy repo-stage-report repo-stage-results-source repo-stage-benchmark-routing repo-stage-cornelk repo-stage-repair-assoc-small repo-stage-prime-check repo-stage-prime-split repo-stage-prime-size repo-stage-v-prime repo-stage-v-sort repo-stage-goose-jit repo-stage-goose-cedar repo-stage-goose-swiss repo-stage-goose-haxmap repo-stage-goose-judy repo-stage-goose-assoc-small repo-stage-timsort repo-stage-chart-colors repo-stage-chart-labels repo-stage-javascript-support repo-review repo-review-worktree repo-plan-worktree repo-preserve-worktree repo-plan-sum-merge repo-restore-worktree repo-clean-worktree-checkpoint repo-plan-goose-moves repo-move-goose repo-commit repo-commit-json-fixtures repo-commit-json repo-commit-goose-json repo-commit-hat-trie repo-commit-prime repo-commit-prime-check repo-commit-prime-split repo-commit-prime-size repo-commit-v-prime repo-commit-v-sort repo-commit-goose-cedar repo-commit-goose-swiss repo-commit-goose-haxmap repo-commit-goose-judy repo-commit-goose-assoc-small repo-commit-timsort repo-commit-chart-colors repo-commit-chart-labels repo-commit-table-labels repo-commit-javascript-support repo-commit-judy repo-commit-report repo-commit-benchmark-routing repo-commit-noop-report repo-commit-repair-assoc repo-commit-repair-assoc-small repo-commit-bigint repo-fetch repo-merge repo-push

.PHONY: repo-stage-zig-bootstrap repo-commit-zig-bootstrap repo-stage-zig-num-comb repo-commit-zig-num-comb repo-stage-zig-assoc repo-commit-zig-assoc repo-stage-zig-assoc-small repo-commit-zig-assoc-small repo-stage-zig-prime repo-commit-zig-prime repo-stage-zig-parse repo-commit-zig-parse repo-stage-zig-bigint repo-commit-zig-bigint repo-stage-zig-sort repo-commit-zig-sort repo-stage-zig-str-comb repo-commit-zig-str-comb
.PHONY: repo-stage-benchmark-assoc repo-stage-benchmark-num-comb repo-stage-benchmark-parse repo-stage-benchmark-bigint
.PHONY: repo-commit-num-comb
.PHONY: repo-commit-goose-num-comb
.PHONY: repo-stage-sort-csharp repo-commit-sort-csharp

repo-state:
	node scripts/repo.mjs state

repo-stage:
	node scripts/repo.mjs stage

repo-stage-json-fixtures:
	node scripts/repo.mjs stage-json-fixtures

repo-stage-json:
	node scripts/repo.mjs stage-json

repo-stage-judy:
	node scripts/repo.mjs stage-judy

repo-stage-report:
	node scripts/repo.mjs stage-report

repo-stage-results-source:
	node scripts/repo.mjs stage-results-source

repo-stage-benchmark-routing:
	node scripts/repo.mjs stage-benchmark-routing

repo-stage-benchmark-assoc:
	node scripts/repo.mjs stage assoc

repo-stage-benchmark-num-comb:
	node scripts/repo.mjs stage num-comb

repo-stage-benchmark-parse:
	node scripts/repo.mjs stage parse

repo-stage-benchmark-bigint:
	node scripts/repo.mjs stage bigint

repo-stage-cornelk:
	node scripts/repo.mjs stage-cornelk-removal

repo-stage-repair-assoc-small:
	node scripts/repo.mjs stage-repair-assoc-small

repo-stage-prime-check:
	node scripts/repo.mjs stage-prime-check

repo-stage-prime-split:
	node scripts/repo.mjs stage-prime-split

repo-stage-prime-size:
	node scripts/repo.mjs stage-prime-size

repo-stage-v-prime:
	node scripts/repo.mjs stage-v-prime

repo-stage-v-sort:
	node scripts/repo.mjs stage-v-sort

repo-stage-goose-jit:
	node scripts/repo.mjs stage-goose-jit

repo-stage-zig-bootstrap:
	node scripts/repo.mjs stage-zig-bootstrap

repo-stage-zig-num-comb:
	node scripts/repo.mjs stage-zig-num-comb

repo-stage-zig-assoc:
	node scripts/repo.mjs stage-zig-assoc

repo-stage-zig-assoc-small:
	node scripts/repo.mjs stage-zig-assoc-small

repo-stage-zig-prime:
	node scripts/repo.mjs stage-zig-prime

repo-stage-zig-parse:
	node scripts/repo.mjs stage-zig-parse

repo-stage-zig-bigint:
	node scripts/repo.mjs stage-zig-bigint

repo-stage-zig-sort:
	node scripts/repo.mjs stage-zig-sort

repo-stage-zig-str-comb:
	node scripts/repo.mjs stage-zig-str-comb

repo-stage-goose-cedar:
	node scripts/repo.mjs stage-goose-cedar

repo-stage-goose-swiss:
	node scripts/repo.mjs stage-goose-swiss

repo-stage-goose-haxmap:
	node scripts/repo.mjs stage-goose-haxmap

repo-stage-goose-judy:
	node scripts/repo.mjs stage-goose-judy

repo-stage-goose-assoc-small:
	node scripts/repo.mjs stage-goose-assoc-small

repo-stage-timsort:
	node scripts/repo.mjs stage-timsort

repo-stage-sort-csharp:
	node scripts/repo.mjs stage-sort-csharp

repo-stage-chart-colors:
	node scripts/repo.mjs stage-chart-colors

repo-stage-chart-labels:
	node scripts/repo.mjs stage-chart-labels

repo-stage-javascript-support:
	node scripts/repo.mjs stage-javascript-support

repo-plan-goose-moves:
	node scripts/repo.mjs plan-goose-moves

repo-move-goose:
	node scripts/repo.mjs move-goose

repo-review:
	node scripts/repo.mjs review

repo-review-worktree:
	node scripts/repo.mjs review-worktree

repo-plan-worktree:
	node scripts/repo.mjs plan-worktree

repo-preserve-worktree:
	node scripts/repo.mjs preserve-worktree

repo-plan-sum-merge:
	node scripts/repo.mjs plan-sum-merge

repo-restore-worktree:
	node scripts/repo.mjs restore-worktree

repo-clean-worktree-checkpoint:
	node scripts/repo.mjs clean-worktree-checkpoint

repo-commit:
	node scripts/repo.mjs commit "$(MESSAGE)"

repo-commit-bigint:
	node scripts/repo.mjs commit "Optimize Goose BigInt arithmetic"

.PHONY: repo-commit-bigint-libs
repo-commit-bigint-libs:
	node scripts/repo.mjs commit "Use upstream BigInt libraries for C and LuaJIT"

repo-commit-num-comb:
	node scripts/repo.mjs commit "Double numeric comb-sort input to 20 million"

repo-commit-goose-num-comb:
	node scripts/repo.mjs commit "Rebenchmark Goose numeric comb sort"

repo-commit-hat-trie:
	node scripts/repo.mjs commit "Optimize Goose HAT-trie buckets"

repo-commit-prime:
	node scripts/repo.mjs commit "Optimize Goose prime generation"

repo-commit-prime-check:
	node scripts/repo.mjs commit "Verify Goose prime checkpoints"

.PHONY: repo-commit-goose-prime-segmented-refresh
repo-commit-goose-prime-segmented-refresh:
	node scripts/repo.mjs commit "Refresh Goose segmented-sieve benchmark"

repo-commit-prime-split:
	node scripts/repo.mjs commit "Compare prime algorithms separately"

repo-commit-prime-size:
	node scripts/repo.mjs commit "Raise segmented prime benchmark to 200 million"

repo-commit-v-prime:
	node scripts/repo.mjs commit "Add V prime-generation benchmark"

repo-commit-v-sort:
	node scripts/repo.mjs commit "Add V sorting algorithm benchmarks"

repo-commit-goose-cedar:
	node scripts/repo.mjs commit "Add Goose Cedar trie benchmark"

repo-commit-goose-swiss:
	node scripts/repo.mjs commit "Add Goose Swiss table benchmark"

repo-commit-goose-haxmap:
	node scripts/repo.mjs commit "Add Goose haxmap benchmark"

repo-commit-goose-judy:
	node scripts/repo.mjs commit "Add Goose Judy array benchmark"

repo-commit-goose-assoc-small:
	node scripts/repo.mjs commit "Add Goose small associative-map source"

repo-commit-timsort:
	node scripts/repo.mjs commit "Add cross-language TimSort benchmark"

repo-commit-sort-csharp:
	node scripts/repo.mjs commit "Add C# sorting and linear chart scales"

repo-commit-chart-colors:
	node scripts/repo.mjs commit "Colorize benchmark charts by language"

repo-commit-chart-labels:
	node scripts/repo.mjs commit "Normalize labels across benchmark charts"

repo-commit-table-labels:
	node scripts/repo.mjs commit "Remove workload suffixes from benchmark tables"

repo-commit-javascript-support:
	node scripts/repo.mjs commit-javascript-support

repo-commit-zig-bootstrap:
	node scripts/repo.mjs commit "Add user-local Zig toolchain installer"

repo-commit-zig-num-comb:
	node scripts/repo.mjs commit "Add Zig numeric comb-sort benchmark"

repo-commit-zig-assoc:
	node scripts/repo.mjs commit "Add Zig associative-map benchmark"

repo-commit-zig-assoc-small:
	node scripts/repo.mjs commit "Add Zig small associative-map benchmark"

repo-commit-zig-prime:
	node scripts/repo.mjs commit "Add Zig prime-generation benchmarks"

repo-commit-zig-parse:
	node scripts/repo.mjs commit "Add Zig conversion benchmark"

repo-commit-zig-bigint:
	node scripts/repo.mjs commit "Add Zig BigInt benchmark"

repo-commit-zig-sort:
	node scripts/repo.mjs commit "Add Zig sorting benchmarks"

repo-commit-zig-str-comb:
	node scripts/repo.mjs commit "Add Zig string comb benchmark"

repo-commit-json-fixtures:
	node scripts/repo.mjs commit "Add deterministic JSON benchmark fixtures"

repo-commit-json:
	node scripts/repo.mjs commit "Add JSON serialization benchmarks"

repo-commit-goose-json:
	node scripts/repo.mjs commit "Add Goose JSON map and record benchmarks"

repo-commit-judy:
	node scripts/repo.mjs commit "Fix Judy array zero-value handling"

repo-commit-report:
	node scripts/repo.mjs commit "Keep unmeasured variants out of result tables"

repo-commit-benchmark-routing:
	node scripts/repo.mjs commit "Add safe missing-only benchmark runs"

repo-commit-noop-report:
	node scripts/repo.mjs commit "Skip chart regeneration after empty benchmark runs"

repo-commit-repair-assoc:
	node scripts/repo.mjs commit "Repair associative-map benchmark variants"

repo-commit-repair-assoc-small:
	node scripts/repo.mjs commit "Repair small associative-map benchmark variants"

repo-fetch:
	node scripts/repo.mjs fetch

repo-merge:
	node scripts/repo.mjs merge

repo-push:
	node scripts/repo.mjs push
