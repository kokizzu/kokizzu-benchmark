.PHONY: repo-state repo-stage repo-review repo-review-worktree repo-commit repo-fetch repo-merge repo-push

repo-state:
	node scripts/repo.mjs state

repo-stage:
	node scripts/repo.mjs stage

repo-review:
	node scripts/repo.mjs review

repo-review-worktree:
	node scripts/repo.mjs review-worktree

repo-commit:
	node scripts/repo.mjs commit

repo-fetch:
	node scripts/repo.mjs fetch

repo-merge:
	node scripts/repo.mjs merge

repo-push:
	node scripts/repo.mjs push

.PHONY: goose-inspect goose-toolchain goose-check goose-resources goose-bench goose-bench-assoc goose-bench-assoc-small

goose-inspect:
	node scripts/goose.mjs inspect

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
