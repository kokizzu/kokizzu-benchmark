import os
import json2

const record_count = 10000
const rounds = 100

struct NestedRecord {
	enabled bool
	label string
	ratio f64
	values [3]i32
}

struct RecordValue {
	active bool
	count i32
	fraction32 f32
	fraction64 f64
	id i64
	label string
	nested NestedRecord
	nullable json2.Any
	samples [4]i64
	tags [3]string
}

struct Input {
	expected string
	map_value map[string]json2.Any
	record_value RecordValue
}

fn read_inputs() []Input {
	rows := os.read_lines('data/records.tsv') or { panic(err) }
	mut items := []Input{cap: record_count}
	for row in rows {
		tab := row.index('\t') or { panic('invalid JSON fixture row') }
		expected := row[tab + 1..]
		value := json2.decode[map[string]json2.Any](expected) or { panic(err) }
		record_value := json2.decode[RecordValue](expected) or { panic(err) }
		items << Input{
			expected: expected
			map_value: value
			record_value: record_value
		}
	}
	return items
}

fn records_equal(a RecordValue, b RecordValue) bool {
	return a.active == b.active && a.count == b.count && a.fraction32 == b.fraction32 &&
		a.fraction64 == b.fraction64 && a.id == b.id && a.label == b.label &&
		a.nested.enabled == b.nested.enabled && a.nested.label == b.nested.label &&
		a.nested.ratio == b.nested.ratio && a.nested.values == b.nested.values &&
		a.nullable.str() == b.nullable.str() && a.samples == b.samples && a.tags == b.tags
}

fn main() {
	if os.args.len != 2 || (os.args[1] != 'map' && os.args[1] != 'record') { panic('expected map or record mode') }
	mode := os.args[1]
	items := read_inputs()
	if items.len != record_count { panic('wrong JSON fixture row count') }
	mut json_bytes := i64(0)
	mut verified := i64(0)
	for _ in 0 .. rounds {
		for item in items {
			mut json_text := ''
			if mode == 'map' {
				source := item.map_value
				json_text = json2.encode(source)
				if json_text != item.expected { panic('map serialization mismatch') }
				json_bytes += json_text.len
				verified++
				wire := json_text
				json_text = ''
				mut target := map[string]json2.Any{}
				target = json2.decode[map[string]json2.Any](wire) or { panic(err) }
				if json2.encode(target) != item.expected { panic('map deserialization mismatch') }
				verified++
			} else {
				source := item.record_value
				json_text = json2.encode(source)
				if json_text != item.expected { panic('record serialization mismatch: expected ${item.expected}, got ${json_text}') }
				json_bytes += json_text.len
				verified++
				wire := json_text
				json_text = ''
				mut target := RecordValue{}
				target = json2.decode[RecordValue](wire) or { panic(err) }
				if !records_equal(source, target) { panic('record deserialization mismatch') }
				verified++
			}
		}
	}
	operations := items.len * rounds
	if verified != operations * 2 { panic('verification operation count mismatch') }
	println('kind=${mode} records=${items.len} rounds=${rounds} operations=${operations} json_bytes=${json_bytes} verified=${verified}')
}
