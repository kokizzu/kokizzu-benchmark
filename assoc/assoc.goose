import os;
import std;
import dictionary;

const HEX = "0123456789aBcDeF";

fn set_or_inc(
    values: dictionary<const u8[:], f64>&,
    stored_keys: u8[>..]&,
    key: const u8[:],
    set: i64,
    inc: i64,
    duplicates: i64&,
) {
    let old = values.get(key);
    if old {
        old += inc;
        duplicates += 1;
    } else {
        let start = stored_keys.len;
        stored_keys.append(key);
        let stable_key: const u8[:] = stored_keys[start..];
        values.insert(stable_key, set);
    }
}

fn add_decimal_key(
    values: dictionary<const u8[:], f64>&,
    stored_keys: u8[>..]&,
    value: i64,
    set: i64,
    inc: i64,
    duplicates: i64&,
) {
    var key: u8[..16] = [];
    format(key, value);
    set_or_inc(values, stored_keys, key, set, inc, duplicates);
}

fn add_reversed_hex_key(
    values: dictionary<const u8[:], f64>&,
    stored_keys: u8[>..]&,
    value: i64,
    set: i64,
    inc: i64,
    duplicates: i64&,
) {
    var key: u8[..16] = [];
    var remaining = value;
    while remaining > 0 {
        key.push(HEX[remaining % 16]);
        remaining /= 16;
    }
    set_or_inc(values, stored_keys, key, set, inc, duplicates);
}

fn first_digit(number: f64) -> i64 {
    var value = number;
    while value > 10.0 { value /= 10.0; }
    return value as i64;
}

fn main() {
    let argv = args();
    let max_data = if argv.len > 1 && argv[1] == "small" { 1230000 } else { 12000000 };

    var values = dictionary<const u8[:], f64> {};
    var stored_keys: u8[>..] = [];
    var dup1 = 0;
    var dup2 = 0;
    var dup3 = 0;

    var z = max_data;
    while z > 0 {
        let val2 = max_data - z;
        let val3 = max_data * 2 - z;
        add_decimal_key(values, stored_keys, z, z, val2, dup1);
        add_decimal_key(values, stored_keys, val2, val2, val3, dup2);
        add_reversed_hex_key(values, stored_keys, val3, val3, z, dup3);
        z -= 1;
    }

    print(dup1, " ", dup2, " ", dup3);
    var total = 0;
    var verify = 0;
    var count = 0;
    values.each() { key, value =>
        total += first_digit(value);
        verify += key.len;
        count += 1;
    };
    print(total, " ", verify, " ", count);
}
