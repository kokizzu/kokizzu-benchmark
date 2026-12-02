module kokizzu-benchmark/parse/tools

go 1.25.0

require github.com/zeebo/xxh3 v1.1.0

require (
	github.com/klauspost/cpuid/v2 v2.2.10 // indirect
	golang.org/x/sys v0.41.0 // indirect
)

// Match gotro's already-cached, checksum-pinned transitive versions while
// keeping generation fully offline.
replace github.com/klauspost/cpuid/v2 => github.com/klauspost/cpuid/v2 v2.4.0

replace golang.org/x/sys => golang.org/x/sys v0.46.0
