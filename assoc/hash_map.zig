const std = @import("std");

const max_data: usize = 12_000_000;
const hex_digits = "0123456789aBcDeF";

extern "c" fn printf(format: [*:0]const u8, ...) c_int;

fn decimal(value: usize, buffer: *[16]u8) []const u8 {
    var number = value;
    var start = buffer.len;
    if (number == 0) {
        buffer[buffer.len - 1] = '0';
        start -= 1;
    } else {
        while (number > 0) {
            start -= 1;
            buffer[start] = @intCast('0' + number % 10);
            number /= 10;
        }
    }
    const length = buffer.len - start;
    std.mem.copyForwards(u8, buffer[0..length], buffer[start..]);
    return buffer[0..length];
}

fn reversedHex(value: usize, buffer: *[16]u8) []const u8 {
    var number = value;
    var length: usize = 0;
    while (number > 0) : (number /= 16) {
        buffer[length] = hex_digits[number % 16];
        length += 1;
    }
    return buffer[0..length];
}

fn setOrIncrement(
    map: *std.StringHashMap(f64),
    stored_keys: []u8,
    stored_length: *usize,
    key: []const u8,
    set: usize,
    increment: usize,
    duplicates: *usize,
) !void {
    const entry = try map.getOrPut(key);
    if (entry.found_existing) {
        entry.value_ptr.* += @floatFromInt(increment);
        duplicates.* += 1;
        return;
    }
    const stable_key = stored_keys[stored_length.* ..][0..key.len];
    @memcpy(stable_key, key);
    stored_length.* += key.len;
    entry.key_ptr.* = stable_key;
    entry.value_ptr.* = @floatFromInt(set);
}

fn firstDigit(number: f64) usize {
    var value = number;
    while (value > 10.0) value /= 10.0;
    return @intFromFloat(value);
}

pub fn main() !void {
    const allocator = std.heap.page_allocator;
    var values = std.StringHashMap(f64).init(allocator);
    defer values.deinit();
    try values.ensureTotalCapacity(@intCast(max_data * 2 + 1));

    const stored_keys = try allocator.alloc(u8, (max_data * 2 + 1) * 8);
    defer allocator.free(stored_keys);
    var stored_length: usize = 0;
    var duplicates1: usize = 0;
    var duplicates2: usize = 0;
    var duplicates3: usize = 0;
    var key_buffer: [16]u8 = undefined;

    var z = max_data;
    while (z > 0) {
        const value2 = max_data - z;
        const value3 = max_data * 2 - z;
        try setOrIncrement(&values, stored_keys, &stored_length, decimal(z, &key_buffer), z, value2, &duplicates1);
        try setOrIncrement(&values, stored_keys, &stored_length, decimal(value2, &key_buffer), value2, value3, &duplicates2);
        try setOrIncrement(&values, stored_keys, &stored_length, reversedHex(value3, &key_buffer), value3, z, &duplicates3);
        z -= 1;
    }

    _ = printf("%llu %llu %llu\n", @as(c_ulonglong, @intCast(duplicates1)), @as(c_ulonglong, @intCast(duplicates2)), @as(c_ulonglong, @intCast(duplicates3)));
    var total: usize = 0;
    var key_length_total: usize = 0;
    var iterator = values.iterator();
    while (iterator.next()) |entry| {
        total += firstDigit(entry.value_ptr.*);
        key_length_total += entry.key_ptr.len;
    }
    _ = printf("%llu %llu %llu\n", @as(c_ulonglong, @intCast(total)), @as(c_ulonglong, @intCast(key_length_total)), @as(c_ulonglong, @intCast(values.count())));
}
