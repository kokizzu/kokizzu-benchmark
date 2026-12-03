package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/zeebo/xxh3"
)

const jsonRecordCount = 10_000

type jsonRecord struct {
	Active    bool        `json:"active"`
	Count     int32       `json:"count"`
	Fraction32 float32    `json:"fraction32"`
	Fraction64 float64    `json:"fraction64"`
	ID        int64       `json:"id"`
	Label     string      `json:"label"`
	Nested    jsonNested  `json:"nested"`
	Nullable  *int32      `json:"nullable"`
	Samples   [4]int64    `json:"samples"`
	Tags      [3]string   `json:"tags"`
}

type jsonNested struct {
	Enabled bool      `json:"enabled"`
	Label   string    `json:"label"`
	Ratio   float64   `json:"ratio"`
	Values  [3]int32  `json:"values"`
}

func generateJSONInputs() {
	dataDir := filepath.Join("..", "..", "json", "data")
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		fatal(err)
	}
	var records strings.Builder
	previous := "1"
	for index := 0; index < jsonRecordCount; index++ {
		seed := xxh3.HashString(previous)
		previous = strconv.FormatUint(seed, 10)
		value := jsonRecordFor(index, seed)
		encoded, err := json.Marshal(value)
		if err != nil {
			fatal(err)
		}
		records.WriteString(previous)
		records.WriteByte('\t')
		records.Write(encoded)
		records.WriteByte('\n')
	}
	data := []byte(records.String())
	write(filepath.Join(dataDir, "records.tsv"), data)
	manifest := fmt.Sprintf("algorithm=gotro S.XXH3 / github.com/zeebo/xxh3 v1.1.0 HashString(decimal(previous))\nstart=1\nrecords=%d\nrounds=100\nfields=bool,int32,float32,float64,int64,string,null,object,arrays\nsha256_records=%s\n", jsonRecordCount, digest(data))
	write(filepath.Join(dataDir, "manifest.txt"), []byte(manifest))
	fmt.Printf("generated %d nested JSON records with a gotro-compatible XXH3 chain\n%s", jsonRecordCount, manifest)
}

func jsonRecordFor(index int, seed uint64) jsonRecord {
	var nullable *int32
	if seed%4 != 0 {
		value := int32(seed % 65_536)
		nullable = &value
	}
	return jsonRecord{
		Active:     seed&1 != 0,
		Count:      int32(seed%2_000_001) - 1_000_000,
		Fraction32: float32(2*(seed%8)+1) / 16,
		Fraction64: float64(2*(seed%8)+1) / 32,
		ID:         int64(seed % 9_000_000_000_000_000),
		Label:      fmt.Sprintf("rec-%05d-%02d", index, seed%97),
		Nested: jsonNested{
			Enabled: seed&2 != 0,
			Label:   fmt.Sprintf("nest-%04d-%02d", seed%9_973, index%31),
			Ratio:   float64(2*(seed%8)+1) / 64,
			Values:  [3]int32{int32(seed % 997), int32(seed / 7 % 997), int32(seed / 73 % 997)},
		},
		Nullable: nullable,
		Samples: [4]int64{
			int64(seed % 100_000),
			int64(seed / 11 % 100_000),
			int64(seed / 113 % 100_000),
			int64(seed / 997 % 100_000),
		},
		Tags: [3]string{
			fmt.Sprintf("tag-%02d", seed%97),
			fmt.Sprintf("tag-%02d", index%31),
			fmt.Sprintf("tag-%02d", seed/17%89),
		},
	}
}
