.PHONY: json-inputs benchmark-json benchmark-verify-json

json-inputs:
	node scripts/json-inputs.mjs

benchmark-json: json-inputs
	bun scripts/benchmark-all.mjs workload json

benchmark-verify-json:
	bun scripts/benchmark-verify.mjs json
