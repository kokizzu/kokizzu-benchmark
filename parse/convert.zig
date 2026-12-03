const std = @import("std");

const count: usize = 10_000;
const batches: usize = 16;
const text_capacity: usize = 64;
const File = opaque {};

extern "c" fn fopen(path: [*:0]const u8, mode: [*:0]const u8) ?*File;
extern "c" fn fgets(buffer: [*]u8, size: c_int, stream: *File) ?[*]u8;
extern "c" fn fclose(stream: *File) c_int;
extern "c" fn strtol(text: [*:0]const u8, end: ?*[*:0]u8, base: c_int) c_long;
extern "c" fn strtoll(text: [*:0]const u8, end: ?*[*:0]u8, base: c_int) c_longlong;
extern "c" fn strtoul(text: [*:0]const u8, end: ?*[*:0]u8, base: c_int) c_ulong;
extern "c" fn strtof(text: [*:0]const u8, end: ?*[*:0]u8) f32;
extern "c" fn strtod(text: [*:0]const u8, end: ?*[*:0]u8) f64;
extern "c" fn snprintf(buffer: [*]u8, size: usize, format: [*:0]const u8, ...) c_int;
extern "c" fn printf(format: [*:0]const u8, ...) c_int;

fn cString(buffer: []u8) [*:0]const u8 {
    return @ptrCast(buffer.ptr);
}

pub fn main() !void {
    const allocator = std.heap.page_allocator;
    const values32 = try allocator.alloc(i32, count);
    defer allocator.free(values32);
    const values64 = try allocator.alloc(i64, count);
    defer allocator.free(values64);
    const scaled = try allocator.alloc(u32, count);
    defer allocator.free(scaled);

    const input = fopen("data/conversions.tsv", "r") orelse return error.CannotOpenConversions;
    defer _ = fclose(input);
    var line: [128]u8 = undefined;
    var read_count: usize = 0;
    while (fgets(line[0..].ptr, @intCast(line.len), input) != null) {
        var first_tab: ?usize = null;
        var second_tab: ?usize = null;
        for (line, 0..) |byte, index| {
            if (byte == 0 or byte == '\n' or byte == '\r') break;
            if (byte == '\t') {
                if (first_tab == null) {
                    first_tab = index;
                } else {
                    second_tab = index;
                    break;
                }
            }
        }
        const first = first_tab orelse return error.BadConversionRow;
        const second = second_tab orelse return error.BadConversionRow;
        line[first] = 0;
        line[second] = 0;
        values32[read_count] = @intCast(strtol(cString(line[0..]), null, 10));
        values64[read_count] = @intCast(strtoll(cString(line[first + 1 ..]), null, 10));
        scaled[read_count] = @intCast(strtoul(cString(line[second + 1 ..]), null, 10));
        read_count += 1;
        if (read_count > count) return error.TooManyConversionRows;
    }
    if (read_count != count) return error.WrongConversionInputSize;

    const text32 = try allocator.alloc([text_capacity]u8, count);
    defer allocator.free(text32);
    const text64 = try allocator.alloc([text_capacity]u8, count);
    defer allocator.free(text64);
    const textf32 = try allocator.alloc([text_capacity]u8, count);
    defer allocator.free(textf32);
    const textf64 = try allocator.alloc([text_capacity]u8, count);
    defer allocator.free(textf64);

    var chars32: usize = 0;
    var chars64: usize = 0;
    var charsf32: usize = 0;
    var charsf64: usize = 0;
    var sum32: i64 = 0;
    var sum64: i64 = 0;
    var sumf32: i64 = 0;
    var sumf64: i64 = 0;

    for (0..batches) |_| {
        chars32 = 0;
        chars64 = 0;
        charsf32 = 0;
        charsf64 = 0;
        sum32 = 0;
        sum64 = 0;
        sumf32 = 0;
        sumf64 = 0;

        for (0..count) |index| {
            chars32 += @intCast(snprintf(text32[index][0..].ptr, text_capacity, "%d", @as(c_int, values32[index])));
            chars64 += @intCast(snprintf(text64[index][0..].ptr, text_capacity, "%lld", @as(c_longlong, values64[index])));
            const float32_value: f32 = @as(f32, @floatFromInt(scaled[index])) / 100_000.0;
            const float64_value: f64 = @as(f64, @floatFromInt(scaled[index])) / 100_000.0;
            charsf32 += @intCast(snprintf(textf32[index][0..].ptr, text_capacity, "%.5f", @as(f64, @floatCast(float32_value))));
            charsf64 += @intCast(snprintf(textf64[index][0..].ptr, text_capacity, "%.5f", float64_value));
        }

        for (0..count) |index| {
            sum32 += @intCast(strtol(cString(text32[index][0..]), null, 10));
            sum64 += @intCast(strtoll(cString(text64[index][0..]), null, 10));
            const parsed32 = strtof(cString(textf32[index][0..]), null);
            const parsed64 = strtod(cString(textf64[index][0..]), null);
            sumf32 += @intFromFloat(parsed32 * 100_000.0 + 0.5);
            sumf64 += @intFromFloat(parsed64 * 100_000.0 + 0.5);
        }
    }

    _ = printf(
        "i32_chars=%llu i32_sum=%lld i64_chars=%llu i64_sum=%lld f32_chars=%llu f32_scaled_sum=%lld f64_chars=%llu f64_scaled_sum=%lld\n",
        @as(c_ulonglong, @intCast(chars32)), @as(c_longlong, sum32),
        @as(c_ulonglong, @intCast(chars64)), @as(c_longlong, sum64),
        @as(c_ulonglong, @intCast(charsf32)), @as(c_longlong, sumf32),
        @as(c_ulonglong, @intCast(charsf64)), @as(c_longlong, sumf64),
    );
}
