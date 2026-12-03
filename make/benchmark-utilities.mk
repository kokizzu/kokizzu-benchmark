benchmark-verify:
	bun scripts/benchmark-verify.mjs $(WORKLOAD)

benchmark-prime:
	bun scripts/benchmark-all.mjs prime

benchmark-prime-missing:
	bun scripts/benchmark-all.mjs prime-missing

benchmark-prime-variants:
	bun scripts/benchmark-all.mjs prime-variants prime

benchmark-dotnet-verify:
	node scripts/benchmark-dotnet.mjs verify

benchmark-render:
	bun scripts/benchmark-all.mjs render $(WORKLOAD)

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
