.PHONY: json-inputs benchmark-json benchmark-json-refresh-js-map benchmark-json-refresh-js-record benchmark-json-refresh-go-map benchmark-json-refresh-go-record benchmark-json-refresh-zig-map benchmark-json-refresh-zig-record benchmark-json-refresh-rust-map benchmark-json-refresh-rust-record benchmark-verify-json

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

benchmark-json-refresh-zig-map: json-inputs
	bun scripts/benchmark-all.mjs workload-refresh-variant json "Zig · JSON dynamic map"

benchmark-json-refresh-zig-record: json-inputs
	bun scripts/benchmark-all.mjs workload-refresh-variant json "Zig · JSON typed record"

benchmark-json-refresh-rust-map: json-inputs
	bun scripts/benchmark-all.mjs workload-refresh-variant json "Rust · JSON dynamic map"

benchmark-json-refresh-rust-record: json-inputs
	bun scripts/benchmark-all.mjs workload-refresh-variant json "Rust · JSON typed record"

benchmark-verify-json:
	bun scripts/benchmark-verify.mjs json
