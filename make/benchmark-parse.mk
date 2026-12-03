.PHONY: parse-inputs parse-tools-tidy benchmark-parse benchmark-parse-refresh benchmark-bigint benchmark-bigint-refresh benchmark-goose-bigint-refresh benchmark-goose-jit-bigint-refresh benchmark-luajit-bigint-refresh benchmark-c-gcc-bigint-refresh benchmark-c-tcc-bigint-refresh benchmark-verify-parse benchmark-verify-bigint repo-stage-parse repo-stage-bigint

parse-inputs:
	node scripts/parse-inputs.mjs

parse-tools-tidy:
	node scripts/parse-inputs.mjs tidy

benchmark-parse:
	bun scripts/benchmark-all.mjs workload parse

benchmark-parse-refresh:
	bun scripts/benchmark-all.mjs workload-refresh parse

benchmark-bigint:
	bun scripts/benchmark-all.mjs workload bigint

benchmark-bigint-refresh:
	bun scripts/benchmark-all.mjs workload-refresh bigint

benchmark-goose-bigint-refresh:
	bun scripts/benchmark-all.mjs workload-refresh-variant bigint "Goose · bigint"

benchmark-goose-jit-bigint-refresh:
	bun scripts/benchmark-all.mjs workload-refresh-variant bigint "Goose · JIT · bigint"

benchmark-luajit-bigint-refresh:
	bun scripts/benchmark-all.mjs workload-refresh-variant bigint "Lua / LuaJIT · bigint"

benchmark-c-gcc-bigint-refresh:
	bun scripts/benchmark-all.mjs workload-refresh-variant bigint "C / GCC · bigint"

benchmark-c-tcc-bigint-refresh:
	bun scripts/benchmark-all.mjs workload-refresh-variant bigint "C / TCC · bigint"

benchmark-verify-parse:
	bun scripts/benchmark-verify.mjs parse

benchmark-verify-bigint:
	bun scripts/benchmark-verify.mjs bigint

repo-stage-parse:
	node scripts/repo.mjs stage-parse

repo-stage-bigint:
	node scripts/repo.mjs stage-bigint
