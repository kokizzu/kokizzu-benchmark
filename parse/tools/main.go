package main

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math/big"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/zeebo/xxh3"
)

const (
	conversionCount = 10000
	bigintGroups    = 5
)

var bigintSizes = [...]struct {
	bits  int
	pairs int
}{
	{bits: 128, pairs: 256},
	{bits: 256, pairs: 128},
	{bits: 512, pairs: 64},
	{bits: 1024, pairs: 32},
	{bits: 2048, pairs: 16},
}

func main() {
	if len(os.Args) > 1 && os.Args[1] == "json" {
		generateJSONInputs()
		return
	}

	root := filepath.Clean("..")
	dataDir := filepath.Join(root, "data")
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		fatal(err)
	}

	bigintPairCount := 0
	bigintSeedCount := 0
	for _, group := range bigintSizes {
		bigintPairCount += group.pairs
		bigintSeedCount += group.pairs * 2 * (group.bits / 64)
	}
	seeds := make([]uint64, conversionCount+bigintSeedCount)
	previous := "1"
	for i := range seeds {
		seeds[i] = xxh3.HashString(previous)
		previous = strconv.FormatUint(seeds[i], 10)
	}

	var conversions strings.Builder
	for _, seed := range seeds[:conversionCount] {
		fmt.Fprintf(&conversions, "%d\t%d\t%d\n",
			seed%214748,
			seed%922337203685477,
			seed%1000001,
		)
	}
	conversionBytes := []byte(conversions.String())
	write(filepath.Join(dataDir, "conversions.tsv"), conversionBytes)

	var bigints strings.Builder
	seedIndex := conversionCount
	for _, group := range bigintSizes {
		wordCount := group.bits / 64
		for pair := 0; pair < group.pairs; pair++ {
			left := new(big.Int)
			right := new(big.Int)
			for word := 0; word < wordCount; word++ {
				left.Lsh(left, 64)
				left.Or(left, new(big.Int).SetUint64(seeds[seedIndex]))
				seedIndex++
			}
			for word := 0; word < wordCount; word++ {
				right.Lsh(right, 64)
				right.Or(right, new(big.Int).SetUint64(seeds[seedIndex]))
				seedIndex++
			}
			left.SetBit(left, group.bits-1, 1)
			right.SetBit(right, group.bits-1, 1)
			right.SetBit(right, 0, 1) // exact-width, non-zero divisors
			fmt.Fprintf(&bigints, "%s\t%s\n", left.String(), right.String())
		}
	}
	bigintBytes := []byte(bigints.String())
	write(filepath.Join(dataDir, "bigint.tsv"), bigintBytes)

	manifest := fmt.Sprintf("algorithm=gotro S.XXH3 / github.com/zeebo/xxh3 v1.1.0 HashString(decimal(previous))\nstart=1\nconversion_values=%d\nbigint_pairs=%d\nbigint_groups=128:256,256:128,512:64,1024:32,2048:16\nbigint_seed_words=%d\nint32_modulus=214748\nint64_modulus=922337203685477\nfloat_scaled_modulus=1000001\nsha256_conversions=%s\nsha256_bigint=%s\n",
		conversionCount, bigintPairCount, bigintSeedCount, digest(conversionBytes), digest(bigintBytes))
	write(filepath.Join(dataDir, "manifest.txt"), []byte(manifest))
	fmt.Printf("generated %d conversion rows and %d bigint pairs across %d widths with gotro-compatible XXH3 chain\n%s", conversionCount, bigintPairCount, bigintGroups, manifest)
}

func digest(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func write(path string, data []byte) {
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		fatal(err)
	}
	if err := os.Rename(tmp, path); err != nil {
		fatal(err)
	}
}

func fatal(err error) {
	fmt.Fprintln(os.Stderr, err)
	os.Exit(1)
}
