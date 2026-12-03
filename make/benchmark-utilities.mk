benchmark-verify: benchmark-results-verify
	bun scripts/benchmark-verify.mjs $(WORKLOAD)

benchmark-results-verify:
	bun scripts/benchmark-results-verify.mjs

benchmark-prime:
	bun scripts/benchmark-all.mjs prime

.PHONY: benchmark-results-verify benchmark-prime-size-plan benchmark-prime-size-apply benchmark-prime-size-verify
NEW_PRIME_TARGET ?= 24999999

benchmark-prime-size-plan:
	bun scripts/resize-prime-workload.mjs plan $(NEW_PRIME_TARGET)

benchmark-prime-size-apply:
	bun scripts/resize-prime-workload.mjs apply $(NEW_PRIME_TARGET)

benchmark-prime-size-verify:
	bun scripts/resize-prime-workload.mjs verify $(NEW_PRIME_TARGET)

.PHONY: benchmark-segmented-prime-size-plan benchmark-segmented-prime-size-apply benchmark-segmented-prime-size-verify benchmark-prime-segmented-refresh

benchmark-segmented-prime-size-plan:
	bun scripts/resize-prime-workload.mjs segmented-plan 199999999

benchmark-segmented-prime-size-apply:
	bun scripts/resize-prime-workload.mjs segmented-apply 199999999

benchmark-segmented-prime-size-verify:
	bun scripts/resize-prime-workload.mjs segmented-verify 199999999

benchmark-prime-segmented-refresh:
	bun scripts/benchmark-all.mjs prime-segmented-refresh prime

benchmark-prime-missing:
	bun scripts/benchmark-all.mjs prime-missing

benchmark-prime-variants:
	bun scripts/benchmark-all.mjs prime-variants prime

benchmark-dotnet-verify:
	node scripts/benchmark-dotnet.mjs verify

benchmark-render:
	bun scripts/benchmark-all.mjs render $(WORKLOAD)

.PHONY: benchmark-migrate-results benchmark-reseed-results benchmark-restore-results-from-head
benchmark-migrate-results:
	bun scripts/benchmark-all.mjs migrate-results '' $(REIMPORT_RESULTS)

benchmark-reseed-results:
	bun scripts/benchmark-all.mjs migrate-results '' reseed

benchmark-restore-results-from-head:
	bun scripts/benchmark-all.mjs migrate-results-head

.PHONY: benchmark-javascript-assoc benchmark-javascript-assoc-small benchmark-javascript-bigint benchmark-javascript-json benchmark-javascript-num-comb benchmark-javascript-parse benchmark-javascript-prime benchmark-javascript-str-comb
benchmark-javascript-assoc:
	bun scripts/benchmark-all.mjs javascript assoc

benchmark-javascript-assoc-small:
	bun scripts/benchmark-all.mjs javascript assoc-small

benchmark-javascript-bigint:
	bun scripts/benchmark-all.mjs javascript bigint

benchmark-javascript-json:
	bun scripts/benchmark-all.mjs javascript json

benchmark-javascript-num-comb:
	bun scripts/benchmark-all.mjs javascript num-comb

benchmark-javascript-parse:
	bun scripts/benchmark-all.mjs javascript parse

benchmark-javascript-prime:
	bun scripts/benchmark-all.mjs javascript prime

benchmark-javascript-str-comb:
	bun scripts/benchmark-all.mjs javascript str-comb

.PHONY: benchmark-render-prime
benchmark-render-prime:
	bun scripts/benchmark-all.mjs render prime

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

.PHONY: benchmark-v-refresh-bigint
benchmark-v-refresh-bigint:
	bun scripts/benchmark-all.mjs v-refresh bigint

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

.PHONY: benchmark-install-zig benchmark-zig-verify
benchmark-install-zig:
	bun scripts/benchmark-toolchains.mjs install-zig

benchmark-zig-verify:
	bun scripts/benchmark-toolchains.mjs verify-zig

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
