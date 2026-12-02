import os;
import std;

const HEX = "0123456789aBcDeF";

fn next_power_of_two(required: i64) -> i64 {
    var capacity = 16;
    while capacity < required { capacity *= 2; }
    return capacity;
}

fn bucket_width(capacity: i64) -> u64 {
    var power = 0;
    var remaining = capacity;
    while remaining > 1 {
        remaining /= 2;
        power += 1;
    }
    var width: u64 = 1;
    var shifts = 0;
    while shifts < 64 - power {
        width *= 2;
        shifts += 1;
    }
    return width;
}

fn pack_key(key: const u8[:]) -> u64 {
    var packed: u64 = 0;
    var multiplier: u64 = 1;
    var index = 0;
    while index < key.len {
        packed += key[index] * multiplier;
        multiplier *= 256;
        index += 1;
    }
    return packed;
}

fn packed_length(packed_key: u64) -> i64 {
    var remaining = packed_key;
    var length = 0;
    while remaining > 0 {
        remaining /= 256;
        length += 1;
    }
    return length;
}

// This is a single-threaded port of Haxmap's hash-indexed, hash-sorted entry chain.
fn set_or_inc(
    index: i32[>..]&,
    hashes: u64[>..]&,
    keys: u64[>..]&,
    values: i64[>..]&,
    next: i32[>..]&,
    previous: i32[>..]&,
    width: u64,
    head: i32&,
    key: const u8[:],
    initial: i64,
    increment: i64,
    duplicates: i64&,
) {
    let packed_key = pack_key(key);
    let key_hash = hash(key);
    let bucket = (key_hash / width) as i64;
    var nearest = bucket;
    while nearest >= 0 && index[nearest] < 0 { nearest -= 1; }
    var current = if nearest >= 0 { index[nearest] } else { head };
    var before: i32 = if current >= 0 { previous[current] } else { -1 };

    while current >= 0 && hashes[current] < key_hash {
        before = current;
        current = next[current];
    }
    while current >= 0 && hashes[current] == key_hash {
        if keys[current] == packed_key {
            values[current] += increment;
            duplicates += 1;
            return;
        }
        before = current;
        current = next[current];
    }

    let entry = hashes.len as i32;
    hashes.push(key_hash);
    keys.push(packed_key);
    values.push(initial);
    next.push(current);
    previous.push(before);
    if before >= 0 { next[before] = entry; } else { head = entry; }
    if current >= 0 { previous[current] = entry; }
    if index[bucket] < 0 || key_hash < hashes[index[bucket]] { index[bucket] = entry; }
}

fn add_decimal_key(
    index: i32[>..]&,
    hashes: u64[>..]&, keys: u64[>..]&, values: i64[>..]&, next: i32[>..]&, previous: i32[>..]&,
    width: u64, head: i32&, value: i64, initial: i64, increment: i64, duplicates: i64&,
) {
    var key: u8[..16] = [];
    format(key, value);
    set_or_inc(index, hashes, keys, values, next, previous, width, head, key, initial, increment, duplicates);
}

fn add_reversed_hex_key(
    index: i32[>..]&,
    hashes: u64[>..]&, keys: u64[>..]&, values: i64[>..]&, next: i32[>..]&, previous: i32[>..]&,
    width: u64, head: i32&, value: i64, initial: i64, increment: i64, duplicates: i64&,
) {
    var key: u8[..16] = [];
    var remaining = value;
    while remaining > 0 {
        key.push(HEX[remaining % 16]);
        remaining /= 16;
    }
    set_or_inc(index, hashes, keys, values, next, previous, width, head, key, initial, increment, duplicates);
}

fn first_digit(value: i64) -> i64 {
    var result = value;
    while result > 10 { result /= 10; }
    return result;
}

fn main() {
    let argv = args();
    let max_data = if argv.len > 1 && argv[1] == "small" { 1230000 } else { 12000000 };
    // Haxmap keeps a sparse top-hash index. Pre-sizing avoids measuring concurrent resize work here.
    let capacity = next_power_of_two(max_data * 4);
    let width = bucket_width(capacity);
    var index: i32[>..] = [];
    var hashes: u64[>..] = [];
    var keys: u64[>..] = [];
    var values: i64[>..] = [];
    var next: i32[>..] = [];
    var previous: i32[>..] = [];
    index.resize(capacity, -1);
    var head: i32 = -1;

    var dup1 = 0;
    var dup2 = 0;
    var dup3 = 0;
    var z = max_data;
    while z > 0 {
        let val2 = max_data - z;
        let val3 = max_data * 2 - z;
        add_decimal_key(index, hashes, keys, values, next, previous, width, head, z, z, val2, dup1);
        add_decimal_key(index, hashes, keys, values, next, previous, width, head, val2, val2, val3, dup2);
        add_reversed_hex_key(index, hashes, keys, values, next, previous, width, head, val3, val3, z, dup3);
        z -= 1;
    }

    print(dup1, " ", dup2, " ", dup3);
    var total = 0;
    var verify = 0;
    var count = 0;
    var entry = head;
    while entry >= 0 {
        total += first_digit(values[entry]);
        verify += packed_length(keys[entry]);
        count += 1;
        entry = next[entry];
    }
    print(total, " ", verify, " ", count);
}
