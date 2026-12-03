package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"os"
	"reflect"
	"strconv"
	"strings"
)

const recordsPerRound = 10_000
const rounds = 100

type nestedRecord struct {
	Enabled bool     `json:"enabled"`
	Label   string   `json:"label"`
	Ratio   float64  `json:"ratio"`
	Values  [3]int32 `json:"values"`
}

type record struct {
	Active     bool        `json:"active"`
	Count      int32       `json:"count"`
	Fraction32 float32     `json:"fraction32"`
	Fraction64 float64     `json:"fraction64"`
	ID         int64       `json:"id"`
	Label      string      `json:"label"`
	Nested     nestedRecord `json:"nested"`
	Nullable   *int32      `json:"nullable"`
	Samples    [4]int64    `json:"samples"`
	Tags       [3]string   `json:"tags"`
}

type input struct {
	expected string
	value    record
	mapValue map[string]any
}

func main() {
	if len(os.Args) != 2 || (os.Args[1] != "map" && os.Args[1] != "record") {
		panic("expected map or record mode")
	}
	mode := os.Args[1]
	items := readInputs()
	if len(items) != recordsPerRound {
		panic(fmt.Sprintf("expected %d fixture rows, got %d", recordsPerRound, len(items)))
	}
	jsonBytes := 0
	verified := 0
	for range rounds {
		for index, item := range items {
			var jsonText string
			if mode == "map" {
				source := item.mapValue
				jsonText = ""
				encoded, err := json.Marshal(source)
				must(err)
				jsonText = string(encoded)
				if jsonText != item.expected {
					panic(fmt.Sprintf("map serialization mismatch at row %d", index))
				}
				jsonBytes += len(jsonText)
				verified++
				wire := jsonText
				jsonText = ""
				target := map[string]any{}
				must(json.Unmarshal([]byte(wire), &target))
				if !reflect.DeepEqual(source, target) {
					panic(fmt.Sprintf("map deserialization mismatch at row %d", index))
				}
				verified++
			} else {
				source := item.value
				jsonText = ""
				encoded, err := json.Marshal(source)
				must(err)
				jsonText = string(encoded)
				if jsonText != item.expected {
					panic(fmt.Sprintf("record serialization mismatch at row %d", index))
				}
				jsonBytes += len(jsonText)
				verified++
				wire := jsonText
				jsonText = ""
				target := record{}
				must(json.Unmarshal([]byte(wire), &target))
				if !reflect.DeepEqual(source, target) {
					panic(fmt.Sprintf("record deserialization mismatch at row %d", index))
				}
				verified++
			}
		}
	}
	operations := len(items) * rounds
	if verified != operations*2 {
		panic("verification operation count mismatch")
	}
	fmt.Printf("kind=%s records=%d rounds=%d operations=%d json_bytes=%d verified=%d\n", mode, len(items), rounds, operations, jsonBytes, verified)
}

func readInputs() []input {
	file, err := os.Open("data/records.tsv")
	must(err)
	defer file.Close()
	items := make([]input, 0, recordsPerRound)
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		seedText, expected, ok := strings.Cut(scanner.Text(), "\t")
		if !ok {
			panic("invalid JSON fixture row")
		}
		seed, err := strconv.ParseUint(seedText, 10, 64)
		must(err)
		value := recordFor(seed, len(items))
		items = append(items, input{expected: expected, value: value, mapValue: mapFor(value)})
	}
	must(scanner.Err())
	return items
}

func recordFor(seed uint64, index int) record {
	var nullable *int32
	if seed%4 != 0 {
		value := int32(seed % 65_536)
		nullable = &value
	}
	return record{
		Active: seed&1 != 0, Count: int32(seed%2_000_001) - 1_000_000,
		Fraction32: float32(2*(seed%8)+1) / 16, Fraction64: float64(2*(seed%8)+1) / 32,
		ID: int64(seed % 9_000_000_000_000_000), Label: fmt.Sprintf("rec-%05d-%02d", index, seed%97),
		Nested: nestedRecord{
			Enabled: seed&2 != 0, Label: fmt.Sprintf("nest-%04d-%02d", seed%9_973, index%31),
			Ratio: float64(2*(seed%8)+1) / 64,
			Values: [3]int32{int32(seed % 997), int32(seed / 7 % 997), int32(seed / 73 % 997)},
		},
		Nullable: nullable,
		Samples: [4]int64{int64(seed % 100_000), int64(seed / 11 % 100_000), int64(seed / 113 % 100_000), int64(seed / 997 % 100_000)},
		Tags: [3]string{fmt.Sprintf("tag-%02d", seed%97), fmt.Sprintf("tag-%02d", index%31), fmt.Sprintf("tag-%02d", seed/17%89)},
	}
}

func mapFor(value record) map[string]any {
	return map[string]any{
		"active": value.Active, "count": float64(value.Count), "fraction32": float64(value.Fraction32),
		"fraction64": value.Fraction64, "id": float64(value.ID), "label": value.Label,
		"nested": map[string]any{
			"enabled": value.Nested.Enabled, "label": value.Nested.Label, "ratio": value.Nested.Ratio,
			"values": []any{float64(value.Nested.Values[0]), float64(value.Nested.Values[1]), float64(value.Nested.Values[2])},
		},
		"nullable": nullableValue(value.Nullable),
		"samples": []any{float64(value.Samples[0]), float64(value.Samples[1]), float64(value.Samples[2]), float64(value.Samples[3])},
		"tags": []any{value.Tags[0], value.Tags[1], value.Tags[2]},
	}
}

func nullableValue(value *int32) any {
	if value == nil {
		return nil
	}
	return float64(*value)
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}
