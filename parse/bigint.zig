const std = @import("std");

const count: usize = 1_000;
const batches: usize = 16;
const modulus: u64 = 1_000_000_007;
const File = opaque {};
const Big = std.math.big.int.Managed;

extern "c" fn fopen(path: [*:0]const u8, mode: [*:0]const u8) ?*File;
extern "c" fn fgets(buffer: [*]u8, size: c_int, stream: *File) ?[*]u8;
extern "c" fn fclose(stream: *File) c_int;
extern "c" fn printf(format: [*:0]const u8, ...) c_int;

const Pair = struct { left: Big, right: Big };

fn modValue(value: Big) u64 {
    var remainder: u128 = 0;
    var index = value.len();
    while (index > 0) {
        index -= 1;
        remainder = ((remainder << 64) + @as(u128, @intCast(value.limbs[index]))) % modulus;
    }
    return @intCast(remainder);
}

fn cSlice(buffer: []u8) []const u8 {
    const end = std.mem.indexOfScalar(u8, buffer, 0) orelse buffer.len;
    return buffer[0..end];
}

pub fn main() !void {
    const allocator = std.heap.page_allocator;
    const pairs = try allocator.alloc(Pair, count);
    var read_count: usize = 0;
    defer {
        for (pairs[0..read_count]) |*pair| {
            pair.left.deinit();
            pair.right.deinit();
        }
        allocator.free(pairs);
    }

    const input = fopen("data/bigint.tsv", "r") orelse return error.CannotOpenBigIntInputs;
    defer _ = fclose(input);
    var line: [128]u8 = undefined;
    while (fgets(line[0..].ptr, @intCast(line.len), input) != null) {
        if (read_count >= count) return error.TooManyBigIntRows;
        if (std.mem.indexOfScalar(u8, line[0..], '\n')) |newline| line[newline] = 0;
        if (std.mem.indexOfScalar(u8, line[0..], '\r')) |carriage_return| line[carriage_return] = 0;
        const tab = std.mem.indexOfScalar(u8, line[0..], '\t') orelse return error.BadBigIntRow;
        const left_text = line[0..tab];
        const right_text = cSlice(line[tab + 1 ..]);
        var left = try Big.init(allocator);
        errdefer left.deinit();
        try left.setString(10, left_text);
        var right = try Big.init(allocator);
        errdefer right.deinit();
        try right.setString(10, right_text);
        pairs[read_count] = .{ .left = left, .right = right };
        read_count += 1;
    }
    if (read_count != count) return error.WrongBigIntInputSize;

    var addition = try Big.init(allocator);
    defer addition.deinit();
    var multiplication = try Big.init(allocator);
    defer multiplication.deinit();
    var quotient = try Big.init(allocator);
    defer quotient.deinit();
    var remainder = try Big.init(allocator);
    defer remainder.deinit();

    var sums = [_]u64{ 0, 0, 0, 0 };
    for (0..batches) |_| {
        sums = .{ 0, 0, 0, 0 };
        for (pairs) |*pair| {
            try addition.add(&pair.left, &pair.right);
            sums[0] = (sums[0] + modValue(addition)) % modulus;

            try multiplication.mul(&pair.left, &pair.right);
            sums[1] = (sums[1] + modValue(multiplication)) % modulus;

            try Big.divTrunc(&quotient, &remainder, &pair.left, &pair.right);
            sums[2] = (sums[2] + modValue(quotient)) % modulus;
            sums[3] = (sums[3] + modValue(remainder)) % modulus;
        }
    }

    _ = printf(
        "add=%llu mul=%llu div=%llu rem=%llu\n",
        @as(c_ulonglong, sums[0]), @as(c_ulonglong, sums[1]),
        @as(c_ulonglong, sums[2]), @as(c_ulonglong, sums[3]),
    );
}
