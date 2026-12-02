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
