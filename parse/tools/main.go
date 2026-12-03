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
	bigintCount     = 1000
)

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

	seeds := make([]uint64, conversionCount+bigintCount*4)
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
	for i := 0; i < bigintCount*4; i += 4 {
		left := new(big.Int).SetUint64(seeds[conversionCount+i])
		left.Lsh(left, 64)
		left.Or(left, new(big.Int).SetUint64(seeds[conversionCount+i+1]))
		right := new(big.Int).SetUint64(seeds[conversionCount+i+2])
		right.Lsh(right, 64)
		right.Or(right, new(big.Int).SetUint64(seeds[conversionCount+i+3]))
		right.SetBit(right, 0, 1) // every divisor is non-zero
		fmt.Fprintf(&bigints, "%s\t%s\n", left.String(), right.String())
	}
	bigintBytes := []byte(bigints.String())
	write(filepath.Join(dataDir, "bigint.tsv"), bigintBytes)

	manifest := fmt.Sprintf("algorithm=gotro S.XXH3 / github.com/zeebo/xxh3 v1.1.0 HashString(decimal(previous))\nstart=1\nconversion_values=%d\nbigint_pairs=%d\nint32_modulus=214748\nint64_modulus=922337203685477\nfloat_scaled_modulus=1000001\nsha256_conversions=%s\nsha256_bigint=%s\n",
		conversionCount, bigintCount, digest(conversionBytes), digest(bigintBytes))
	write(filepath.Join(dataDir, "manifest.txt"), []byte(manifest))
	fmt.Printf("generated %d conversion rows and %d bigint pairs with gotro-compatible XXH3 chain\n%s", conversionCount, bigintCount, manifest)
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
