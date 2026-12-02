import os;
import std;

const HEX = "0123456789aBcDeF";
const GROUP_WIDTH = 16;
const EMPTY_CONTROL: u8 = 255;

fn next_power_of_two(required: i64) -> i64 {
    var capacity = 16;
    while capacity < required { capacity *= 2; }
    return capacity;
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

fn find_slot(
    controls: u8[>..]&,
    keys: u64[>..]&,
    packed_key: u64,
    key_hash: u64,
    group_count: i64,
    found: bool&,
) -> i64 {
    let first_group = (key_hash % group_count as u64) as i64;
    let fingerprint = ((key_hash / group_count as u64) % 127) as u8;
    var probe = 0;
    while probe < group_count {
        let group = (first_group + probe) % group_count;
        var lane = 0;
        while lane < GROUP_WIDTH {
            let slot = group * GROUP_WIDTH + lane;
            let control = controls[slot];
            if control == EMPTY_CONTROL {
                found = false;
                return slot;
            }
            if control == fingerprint && keys[slot] == packed_key {
                found = true;
                return slot;
            }
            lane += 1;
        }
        probe += 1;
    }
    found = false;
    return -1;
}

fn set_or_inc(
    controls: u8[>..]&,
    keys: u64[>..]&,
    values: i64[>..]&,
    group_count: i64,
    key: const u8[:],
    initial: i64,
    increment: i64,
    duplicates: i64&,
    size: i64&,
) {
    let packed_key = pack_key(key);
    let key_hash = hash(key);
    var found = false;
    let slot = find_slot(controls, keys, packed_key, key_hash, group_count, found);
    if found {
        values[slot] += increment;
        duplicates += 1;
        return;
    }
    controls[slot] = ((key_hash / group_count as u64) % 127) as u8;
    keys[slot] = packed_key;
    values[slot] = initial;
    size += 1;
}

fn add_decimal_key(
    controls: u8[>..]&,
    keys: u64[>..]&,
    values: i64[>..]&,
    group_count: i64,
    value: i64,
    initial: i64,
    increment: i64,
    duplicates: i64&,
    size: i64&,
) {
    var key: u8[..16] = [];
    format(key, value);
    set_or_inc(controls, keys, values, group_count, key, initial, increment, duplicates, size);
}

fn add_reversed_hex_key(
    controls: u8[>..]&,
    keys: u64[>..]&,
    values: i64[>..]&,
    group_count: i64,
    value: i64,
    initial: i64,
    increment: i64,
    duplicates: i64&,
    size: i64&,
) {
    var key: u8[..16] = [];
    var remaining = value;
    while remaining > 0 {
        key.push(HEX[remaining % 16]);
        remaining /= 16;
    }
    set_or_inc(controls, keys, values, group_count, key, initial, increment, duplicates, size);
}

fn first_digit(value: i64) -> i64 {
    var result = value;
    while result > 10 { result /= 10; }
    return result;
}

fn main() {
    let argv = args();
    let max_data = if argv.len > 1 && argv[1] == "small" { 1230000 } else { 12000000 };
    // Keys are short benchmark strings; four slots per generated key keep the table below 75% full.
    let capacity = next_power_of_two(max_data * 4);
    let group_count = capacity / GROUP_WIDTH;
    var controls: u8[>..] = [];
    var keys: u64[>..] = [];
    var values: i64[>..] = [];
    controls.resize(capacity, EMPTY_CONTROL);
    keys.resize(capacity, 0);
    values.resize(capacity, 0);

    var dup1 = 0;
    var dup2 = 0;
    var dup3 = 0;
    var size = 0;
    var z = max_data;
    while z > 0 {
        let val2 = max_data - z;
        let val3 = max_data * 2 - z;
        add_decimal_key(controls, keys, values, group_count, z, z, val2, dup1, size);
        add_decimal_key(controls, keys, values, group_count, val2, val2, val3, dup2, size);
        add_reversed_hex_key(controls, keys, values, group_count, val3, val3, z, dup3, size);
        z -= 1;
    }

    print(dup1, " ", dup2, " ", dup3);
    var total = 0;
    var verify = 0;
    var count = 0;
    var slot = 0;
    while slot < capacity {
        if controls[slot] != EMPTY_CONTROL {
            total += first_digit(values[slot]);
            verify += packed_length(keys[slot]);
            count += 1;
        }
        slot += 1;
    }
    print(total, " ", verify, " ", count);
}
