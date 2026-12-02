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
