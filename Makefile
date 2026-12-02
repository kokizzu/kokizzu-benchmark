.PHONY: repo-state repo-stage repo-review repo-commit repo-fetch repo-push

repo-state:
	node scripts/repo.mjs state

repo-stage:
	node scripts/repo.mjs stage

repo-review:
	node scripts/repo.mjs review

repo-commit:
	node scripts/repo.mjs commit

repo-fetch:
	node scripts/repo.mjs fetch

repo-push:
	node scripts/repo.mjs push

.PHONY: goose-inspect goose-toolchain goose-check goose-bench

goose-inspect:
	node scripts/goose.mjs inspect

goose-toolchain:
	node scripts/goose.mjs toolchain

goose-check:
	node scripts/goose.mjs check

goose-bench:
	node scripts/goose.mjs bench
