.PHONY: repo-state repo-stage repo-review repo-commit repo-push

repo-state:
	node scripts/repo.mjs state

repo-stage:
	node scripts/repo.mjs stage

repo-review:
	node scripts/repo.mjs review

repo-commit:
	node scripts/repo.mjs commit

repo-push:
	node scripts/repo.mjs push
