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

# Go WebSocket server and NBIO comparison
.PHONY: wsbench-go-tidy wsbench-go-check wsbench-go-compare wsbench-go-clean-plan wsbench-go-clean-apply

wsbench-go-tidy:
	bun scripts/wsbench-go.mjs tidy

wsbench-go-check:
	bun scripts/wsbench-go.mjs check

wsbench-go-compare:
	bun scripts/wsbench-go.mjs compare

wsbench-go-clean-plan:
	bun scripts/wsbench-go.mjs clean-plan

wsbench-go-clean-apply:
	bun scripts/wsbench-go.mjs clean-apply
