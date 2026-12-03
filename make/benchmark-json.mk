.PHONY: json-inputs benchmark-json benchmark-json-refresh-js-map benchmark-json-refresh-js-record benchmark-json-refresh-go-map benchmark-json-refresh-go-record benchmark-verify-json

json-inputs:
	node scripts/json-inputs.mjs

benchmark-json: json-inputs
	bun scripts/benchmark-all.mjs workload json

benchmark-json-refresh-js-map: json-inputs
	bun scripts/benchmark-all.mjs workload-refresh-variant json "JavaScript / Bun · JSON dynamic map"

benchmark-json-refresh-js-record: json-inputs
	bun scripts/benchmark-all.mjs workload-refresh-variant json "JavaScript / Bun · JSON typed record"

benchmark-json-refresh-go-map: json-inputs
	bun scripts/benchmark-all.mjs workload-refresh-variant json "Go · JSON dynamic map"

benchmark-json-refresh-go-record: json-inputs
	bun scripts/benchmark-all.mjs workload-refresh-variant json "Go · JSON typed record"

benchmark-verify-json:
	bun scripts/benchmark-verify.mjs json
