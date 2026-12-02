.PHONY: repo-state repo-stage repo-stage-judy repo-stage-report repo-stage-cornelk repo-stage-repair-assoc-small repo-stage-prime-check repo-stage-v-prime repo-stage-v-sort repo-stage-goose-cedar repo-stage-goose-swiss repo-stage-goose-haxmap repo-stage-goose-judy repo-stage-goose-assoc-small repo-stage-timsort repo-stage-chart-colors repo-review repo-review-worktree repo-plan-worktree repo-preserve-worktree repo-plan-sum-merge repo-restore-worktree repo-clean-worktree-checkpoint repo-plan-goose-moves repo-move-goose repo-commit repo-commit-hat-trie repo-commit-prime repo-commit-prime-check repo-commit-v-prime repo-commit-v-sort repo-commit-goose-cedar repo-commit-goose-swiss repo-commit-goose-haxmap repo-commit-goose-judy repo-commit-goose-assoc-small repo-commit-timsort repo-commit-chart-colors repo-commit-judy repo-commit-report repo-commit-repair-assoc repo-commit-repair-assoc-small repo-fetch repo-merge repo-push

repo-state:
	node scripts/repo.mjs state

repo-stage:
	node scripts/repo.mjs stage

repo-stage-judy:
	node scripts/repo.mjs stage-judy

repo-stage-report:
	node scripts/repo.mjs stage-report

repo-stage-cornelk:
	node scripts/repo.mjs stage-cornelk-removal

repo-stage-repair-assoc-small:
	node scripts/repo.mjs stage-repair-assoc-small

repo-stage-prime-check:
	node scripts/repo.mjs stage-prime-check

repo-stage-v-prime:
	node scripts/repo.mjs stage-v-prime

repo-stage-v-sort:
	node scripts/repo.mjs stage-v-sort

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

repo-stage-chart-colors:
	node scripts/repo.mjs stage-chart-colors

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

repo-commit-hat-trie:
	node scripts/repo.mjs commit "Optimize Goose HAT-trie buckets"

repo-commit-prime:
	node scripts/repo.mjs commit "Optimize Goose prime generation"

repo-commit-prime-check:
	node scripts/repo.mjs commit "Verify Goose prime checkpoints"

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

repo-commit-chart-colors:
	node scripts/repo.mjs commit "Colorize benchmark charts by language"

repo-commit-judy:
	node scripts/repo.mjs commit "Fix Judy array zero-value handling"

repo-commit-report:
	node scripts/repo.mjs commit "Deduplicate HAT-trie and split sorting reports"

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

.PHONY: goose-inspect goose-inspect-measure-alias goose-toolchain goose-check goose-resources goose-bench goose-bench-assoc goose-bench-assoc-small

goose-inspect:
	node scripts/goose.mjs inspect

goose-inspect-measure-alias:
	node scripts/goose.mjs shell-aliases

goose-toolchain:
	node scripts/goose.mjs toolchain

goose-check:
	node scripts/goose.mjs check

goose-resources:
	node scripts/goose.mjs resources

goose-bench:
	node scripts/goose.mjs bench

goose-bench-assoc:
	node scripts/goose.mjs bench assoc

goose-bench-assoc-small:
	node scripts/goose.mjs bench assoc-small

.PHONY: benchmark-audit benchmark-all benchmark-goose benchmark-goose-check benchmark-goose-hat-trie benchmark-goose-hat-trie-assoc benchmark-goose-hat-trie-assoc-small benchmark-goose-cedar-trie-assoc benchmark-goose-cedar-trie-assoc-small benchmark-goose-swiss-assoc benchmark-goose-swiss-assoc-small benchmark-goose-haxmap-assoc benchmark-goose-haxmap-assoc-small benchmark-goose-judy-assoc benchmark-goose-judy-assoc-small benchmark-goose-assoc-small benchmark-goose-prime benchmark-goose-sort benchmark-timsort benchmark-timsort-cpp benchmark-timsort-go benchmark-timsort-rust benchmark-timsort-goose benchmark-repair-assoc benchmark-repair-assoc-small benchmark-repair-assoc-js

benchmark-audit:
	bun scripts/benchmark-audit.mjs

benchmark-all:
	bun scripts/benchmark-all.mjs

benchmark-goose:
	bun scripts/benchmark-all.mjs goose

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

benchmark-repair-assoc:
	bun scripts/benchmark-all.mjs repair-workload assoc

benchmark-repair-assoc-small:
	bun scripts/benchmark-all.mjs repair-workload assoc-small

benchmark-repair-assoc-js:
	bun scripts/benchmark-all.mjs repair-variant assoc "JavaScript / Bun · object map"

.PHONY: benchmark-verify benchmark-prime benchmark-prime-missing benchmark-render benchmark-assoc benchmark-assoc-deps-plan benchmark-fetch-assoc-deps benchmark-verify-assoc-deps benchmark-process-status benchmark-v benchmark-v-prime benchmark-v-sort benchmark-v-refresh benchmark-v-refresh-assoc benchmark-v-refresh-assoc-small benchmark-v-verify benchmark-toolchains benchmark-toolchains-plan benchmark-update-v benchmark-install-toolchains benchmark-toolchains-verify benchmark-checkpoint-assoc benchmark-checkpoint-assoc-small benchmark-checkpoint-num-comb benchmark-checkpoint-prime benchmark-checkpoint-sort benchmark-checkpoint-str-comb benchmark-verify-assoc benchmark-verify-assoc-small benchmark-verify-num-comb benchmark-verify-prime benchmark-verify-sort benchmark-verify-str-comb

.PHONY: wsbench-goose-fetch wsbench-goose-liburing wsbench-goose-check wsbench-goose-build wsbench-goose-test

wsbench-goose-fetch:
	bun scripts/wsbench-goose.mjs fetch

wsbench-goose-liburing:
	bun scripts/wsbench-goose.mjs liburing

wsbench-goose-check:
	bun scripts/wsbench-goose.mjs check

wsbench-goose-build:
	bun scripts/wsbench-goose.mjs build

wsbench-goose-test:
	bun scripts/wsbench-goose.mjs test

benchmark-verify:
	bun scripts/benchmark-verify.mjs $(WORKLOAD)

benchmark-prime:
	bun scripts/benchmark-all.mjs prime

benchmark-prime-missing:
	bun scripts/benchmark-all.mjs prime-missing

benchmark-render:
	bun scripts/benchmark-all.mjs render

benchmark-assoc:
	bun scripts/benchmark-all.mjs assoc

benchmark-assoc-deps-plan:
	bun scripts/benchmark-dependencies.mjs plan

benchmark-fetch-assoc-deps:
	bun scripts/benchmark-dependencies.mjs fetch

benchmark-verify-assoc-deps:
	bun scripts/benchmark-dependencies.mjs verify

benchmark-process-status:
	bun scripts/benchmark-status.mjs $(ACTION) $(PID)

benchmark-v:
	bun scripts/benchmark-all.mjs v $(WORKLOAD)

benchmark-v-prime:
	bun scripts/benchmark-all.mjs v prime

benchmark-v-sort:
	bun scripts/benchmark-all.mjs v sort

benchmark-v-refresh:
	bun scripts/benchmark-all.mjs v-refresh $(WORKLOAD)

benchmark-v-refresh-assoc:
	bun scripts/benchmark-all.mjs v-refresh assoc

benchmark-v-refresh-assoc-small:
	bun scripts/benchmark-all.mjs v-refresh assoc-small

benchmark-v-verify:
	bun scripts/benchmark-v-verify.mjs

benchmark-toolchains:
	bun scripts/benchmark-all.mjs toolchains $(WORKLOAD)

benchmark-toolchains-plan:
	bun scripts/benchmark-toolchains.mjs plan

benchmark-update-v:
	bun scripts/benchmark-toolchains.mjs update-v

benchmark-install-toolchains:
	bun scripts/benchmark-toolchains.mjs install

benchmark-toolchains-verify:
	bun scripts/benchmark-toolchains.mjs verify

benchmark-checkpoint-assoc:
	bun scripts/benchmark-checkpoint.mjs assoc

benchmark-checkpoint-assoc-small:
	bun scripts/benchmark-checkpoint.mjs assoc-small

benchmark-checkpoint-num-comb:
	bun scripts/benchmark-checkpoint.mjs num-comb

benchmark-checkpoint-prime:
	bun scripts/benchmark-checkpoint.mjs prime

benchmark-checkpoint-sort:
	bun scripts/benchmark-checkpoint.mjs sort

benchmark-checkpoint-str-comb:
	bun scripts/benchmark-checkpoint.mjs str-comb

benchmark-verify-assoc:
	bun scripts/benchmark-verify.mjs assoc

benchmark-verify-assoc-small:
	bun scripts/benchmark-verify.mjs assoc-small

benchmark-verify-num-comb:
	bun scripts/benchmark-verify.mjs num-comb

benchmark-verify-prime:
	bun scripts/benchmark-verify.mjs prime

benchmark-verify-sort:
	bun scripts/benchmark-verify.mjs sort

benchmark-verify-str-comb:
	bun scripts/benchmark-verify.mjs str-comb
