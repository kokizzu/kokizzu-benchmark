import std;
import os;
import dictionary;
import json;

const RECORDS = 10000;
const ROUNDS = 100;
const EXPECTED_CAP = 512;
const MAP_KEY_CAP = 16;

struct FixedText { bytes: u8[64], len: i64 }

struct NestedRecord {
    enabled: bool,
    label: FixedText,
    ratio: f64,
    values: i32[3],
}

struct RecordValue {
    active: bool,
    count: i32,
    fraction32: f32,
    fraction64: f64,
    id: i64,
    label: FixedText,
    nested: NestedRecord,
    nullable_present: bool,
    nullable: i32,
    samples: i64[4],
    tags: FixedText[3],
}

struct Input { expected: u8[512], expected_len: i64, record: RecordValue }
struct MapKey { bytes: u8[16], len: i64 }

fn copy_text(target: FixedText&, source: u8[:]) {
    if source.len > target.bytes.len { abort("JSON text field exceeds record buffer"); }
    target.len = source.len;
    for i in source.len { target.bytes[i] = source[i]; }
}

fn text_equal(left: FixedText, right: FixedText) -> bool {
    if left.len != right.len { return false; }
    for i in left.len { if left.bytes[i] != right.bytes[i] { return false; } }
    return true;
}

fn read_text(r: json::Reader&, scratch: u8[>..]&) -> FixedText {
    let text = json::read_string(r, scratch);
    var value: FixedText = default<FixedText>();
    copy_text(value, text);
    return value;
}

fn read_record(text: u8[:]) -> RecordValue {
    var r = json::reader(text);
    var scratch: u8[>..] = [];
    var result: RecordValue = default<RecordValue>();
    json::each_member(r) { key =>
        if key == "active" { result.active = json::read_bool(r); }
        else if key == "count" { result.count = json::read_int(r) as! i32; }
        else if key == "fraction32" { result.fraction32 = json::read_number(r) as f32; }
        else if key == "fraction64" { result.fraction64 = json::read_number(r); }
        else if key == "id" { result.id = json::read_int(r); }
        else if key == "label" { result.label = read_text(r, scratch); }
        else if key == "nested" {
            json::each_member(r) { nested_key =>
                if nested_key == "enabled" { result.nested.enabled = json::read_bool(r); }
                else if nested_key == "label" { result.nested.label = read_text(r, scratch); }
                else if nested_key == "ratio" { result.nested.ratio = json::read_number(r); }
                else if nested_key == "values" {
                    var index = 0;
                    json::each_element(r) {
                        if index < 3 { result.nested.values[index] = json::read_int(r) as! i32; }
                        else { json::skip(r); }
                        index++;
                    };
                    if index != 3 { abort("wrong nested value count"); }
                }
                else { json::skip(r); }
            };
        }
        else if key == "nullable" {
            if json::peek(r) == 'n' { json::skip(r); }
            else {
                result.nullable_present = true;
                result.nullable = json::read_int(r) as! i32;
            }
        }
        else if key == "samples" {
            var index = 0;
            json::each_element(r) {
                if index < 4 { result.samples[index] = json::read_int(r); }
                else { json::skip(r); }
                index++;
            };
            if index != 4 { abort("wrong sample count"); }
        }
        else if key == "tags" {
            var index = 0;
            json::each_element(r) {
                if index < 3 { result.tags[index] = read_text(r, scratch); }
                else { json::skip(r); }
                index++;
            };
            if index != 3 { abort("wrong tag count"); }
        }
        else { json::skip(r); }
    };
    if !json::finish(r) { abort(json::message(r)); }
    return result;
}

fn append_text(out: u8[>..]&, value: FixedText) {
    json::format_string(out, value.bytes[0..value.len]);
}

fn write_record(value: RecordValue, out: u8[>..]&) {
    out.clear();
    out.push('{');
    json::format_key(out, "active"); json::format_bool(out, value.active);
    out.push(','); json::format_key(out, "count"); json::format_int(out, value.count);
    out.push(','); json::format_key(out, "fraction32"); json::format_number(out, value.fraction32);
    out.push(','); json::format_key(out, "fraction64"); json::format_number(out, value.fraction64);
    out.push(','); json::format_key(out, "id"); json::format_int(out, value.id);
    out.push(','); json::format_key(out, "label"); append_text(out, value.label);
    out.append(",\"nested\":{");
    json::format_key(out, "enabled"); json::format_bool(out, value.nested.enabled);
    out.push(','); json::format_key(out, "label"); append_text(out, value.nested.label);
    out.push(','); json::format_key(out, "ratio"); json::format_number(out, value.nested.ratio);
    out.append(",\"values\":[");
    for i in 3 {
        if i > 0 { out.push(','); }
        json::format_int(out, value.nested.values[i]);
    }
    out.append("]},\"nullable\":");
    if value.nullable_present { json::format_int(out, value.nullable); }
    else { out.append("null"); }
    out.append(",\"samples\":[");
    for i in 4 {
        if i > 0 { out.push(','); }
        json::format_int(out, value.samples[i]);
    }
    out.append("],\"tags\":[");
    for i in 3 {
        if i > 0 { out.push(','); }
        append_text(out, value.tags[i]);
    }
    out.append("]}");
}

recursive fn node_equal(left: json::Node?, right: json::Node?) -> bool {
    if !left || !right { return false; }
    match left.val {
        Null => {
            match right.val {
                Null => { return true; },
                _ => { return false; },
            }
        },
        Bool a => {
            match right.val {
                Bool b => { return a.v == b.v; },
                _ => { return false; },
            }
        },
        Int a => {
            match right.val {
                Int b => { return a.v == b.v; },
                _ => { return false; },
            }
        },
        Num a => {
            match right.val {
                Num b => { return a.v == b.v; },
                _ => { return false; },
            }
        },
        Str a => {
            match right.val {
                Str b => { return a.s == b.s; },
                _ => { return false; },
            }
        },
        Arr a => {
            match right.val {
                Arr b => { if a.count != b.count { return false; } },
                _ => { return false; },
            }
            var l = left.first; var r = right.first;
            while l && r {
                if !node_equal(l, r) { return false; }
                l .= l.next; r .= r.next;
            }
            return !l && !r;
        },
        Obj a => {
            match right.val {
                Obj b => { if a.count != b.count { return false; } },
                _ => { return false; },
            }
            var l = left.first; var r = right.first;
            while l && r {
                if l.key != r.key || !node_equal(l, r) { return false; }
                l .= l.next; r .= r.next;
            }
            return !l && !r;
        },
    }
}

fn collect_map(root: json::Node&, values: dictionary<const u8[:], json::Node?>&) {
    json::each(root) { child => values.insert(child.key, child); };
}

fn key_less(left: MapKey, right: MapKey) -> bool {
    let count = min(left.len, right.len);
    for i in count {
        if left.bytes[i] < right.bytes[i] { return true; }
        if left.bytes[i] > right.bytes[i] { return false; }
    }
    return left.len < right.len;
}

fn collect_sorted_keys(values: dictionary<const u8[:], json::Node?>&, keys: MapKey[16]&) -> i64 {
    var count = 0;
    values.each() { key, value =>
        if count >= MAP_KEY_CAP || key.len > 16 { abort("dynamic JSON map exceeds key buffer"); }
        keys[count].len = key.len;
        for i in key.len { keys[count].bytes[i] = key[i]; }
        count++;
    };
    for i in 1..count {
        let current = keys[i];
        var j = i - 1;
        while j >= 0 && key_less(current, keys[j]) {
            keys[j + 1] = keys[j];
            j--;
        }
        keys[j + 1] = current;
    }
    return count;
}

recursive fn write_node(node: json::Node?, out: u8[>..]&) {
    guard node else { abort("missing JSON value in dynamic map"); }
    match node.val {
        Null => out.append("null"),
        Bool value => json::format_bool(out, value.v),
        Int value => json::format_int(out, value.v),
        Num value => json::format_number(out, value.v),
        Str value => json::format_string(out, value.s),
        Arr value => {
            out.push('[');
            var child = node.first;
            var index = 0;
            while child {
                if index > 0 { out.push(','); }
                write_node(child, out);
                child .= child.next;
                index++;
            }
            out.push(']');
        },
        Obj value => {
            out.push('{');
            var child = node.first;
            var index = 0;
            while child {
                if index > 0 { out.push(','); }
                json::format_key(out, child.key);
                write_node(child, out);
                child .= child.next;
                index++;
            }
            out.push('}');
        },
    }
}

fn write_map(values: dictionary<const u8[:], json::Node?>&, keys: MapKey[16]&, out: u8[>..]&) {
    out.clear();
    let count = collect_sorted_keys(values, keys);
    out.push('{');
    for i in count {
        if i > 0 { out.push(','); }
        let key = keys[i].bytes[0..keys[i].len];
        json::format_key(out, key);
        let value = values.get(key);
        write_node(value, out);
    }
    out.push('}');
}

fn maps_equal(left: dictionary<const u8[:], json::Node?>&, right: dictionary<const u8[:], json::Node?>&) -> bool {
    if left.count != right.count { return false; }
    var equal = true;
    left.each() { key, value =>
        let other = right.get(key);
        if !other || !node_equal(value, other) { equal = false; }
    };
    return equal;
}

fn map_roundtrip(
    text: u8[:],
    source: dictionary<const u8[:], json::Node?>&,
) -> bool {
    var doc: json::Node[>..] = [];
    var decoded: u8[>..] = [];
    let root, err = json::parse(text, doc, decoded);
    guard root else { abort(err); }
    var target = dictionary<const u8[:], json::Node?> {};
    collect_map(root, target);
    return maps_equal(source, target);
}

fn records_equal(left: RecordValue, right: RecordValue) -> bool {
    if left.active != right.active || left.count != right.count ||
       left.fraction32 != right.fraction32 || left.fraction64 != right.fraction64 ||
       left.id != right.id || !text_equal(left.label, right.label) ||
       left.nested.enabled != right.nested.enabled ||
       !text_equal(left.nested.label, right.nested.label) || left.nested.ratio != right.nested.ratio ||
       left.nullable_present != right.nullable_present { return false; }
    if left.nullable_present && left.nullable != right.nullable { return false; }
    for i in 3 { if left.nested.values[i] != right.nested.values[i] || !text_equal(left.tags[i], right.tags[i]) { return false; } }
    for i in 4 { if left.samples[i] != right.samples[i] { return false; } }
    return true;
}

fn main() {
    let argv = args();
    if argv.len != 2 || (argv[1] != "map" && argv[1] != "record") { abort("expected map or record mode"); }
    let mode = argv[1];
    var input_text: u8[>..] = [];
    if !read_file("json/data/records.tsv", input_text) { abort("cannot read JSON fixture"); }

    var combined: u8[>..] = [];
    var inputs: Input[>..] = [];
    var row_count = 0;
    for row in split(input_text, '\n') {
        if row.len == 0 { continue; }
        let fields = split(row, '\t');
        if fields.len != 2 { abort("invalid JSON fixture row"); }
        let expected = fields[1];
        if row_count > 0 { combined.push(','); }
        combined.append(expected);
        if expected.len > EXPECTED_CAP { abort("JSON fixture row exceeds expected buffer"); }
        var item: Input = default<Input>();
        item.expected_len = expected.len;
        for i in expected.len { item.expected[i] = expected[i]; }
        item.record = read_record(expected);
        inputs.push(item);
        row_count++;
    }
    if row_count != RECORDS { abort("wrong JSON fixture row count"); }
    var all_json: u8[>..] = [];
    all_json.push('['); all_json.append(combined); all_json.push(']');
    var source_doc: json::Node[>..] = [];
    var source_decoded: u8[>..] = [];
    let source_root, source_error = json::parse(all_json, source_doc, source_decoded);
    guard source_root else { abort(source_error); }
    match source_root.val { Arr values => { if values.count != RECORDS { abort("wrong parsed JSON record count"); } }, _ => abort("JSON fixture root is not an array") }

    var json_text: u8[>..] = [];
    var source_map = dictionary<const u8[:], json::Node?> {};
    var map_keys: MapKey[16] = [default<MapKey>(); MAP_KEY_CAP];
    var json_bytes = 0;
    var verified = 0;
    for round in ROUNDS {
        var source_node = source_root.first;
        for index in RECORDS {
            let item = inputs[index];
            let expected = item.expected[0..item.expected_len];
            json_text.clear();
            if mode == "map" {
                source_map.clear();
                guard source_node else { abort("missing source JSON record"); }
                collect_map(source_node, source_map);
                write_map(source_map, map_keys, json_text);
                if json_text != expected { abort("map serialization mismatch"); }
                json_bytes += json_text.len;
                verified++;

                if !map_roundtrip(json_text, source_map) { abort("map deserialization mismatch"); }
                verified++;
                source_node .= source_node.next;
            } else {
                write_record(item.record, json_text);
                if json_text != expected { abort("record serialization mismatch"); }
                json_bytes += json_text.len;
                verified++;
                var target: RecordValue = default<RecordValue>();
                target = read_record(json_text);
                if !records_equal(item.record, target) { abort("record deserialization mismatch"); }
                verified++;
            }
        }
    }
    let operations = RECORDS * ROUNDS;
    if verified != operations * 2 { abort("verification operation count mismatch"); }
    print("kind=", mode, " records=", RECORDS, " rounds=", ROUNDS,
        " operations=", operations, " json_bytes=", json_bytes, " verified=", verified);
}
