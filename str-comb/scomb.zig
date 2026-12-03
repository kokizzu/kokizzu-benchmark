const std = @import("std");

const N: usize = 10_000_000;
const max_decimal_width: usize = 8;

pub extern "c" fn printf(format: [*:0]const u8, ...) c_int;

fn nextGap(gap: usize) usize {
    const reduced = @as(usize, @intFromFloat(@as(f64, @floatFromInt(gap)) / 1.3));
    if (reduced == 9 or reduced == 10) return 11;
    if (reduced < 1) return 1;
    return reduced;
}

fn combSort(values: [][]const u8) void {
    var gap = values.len;
    var swapped = false;
    while (true) {
        swapped = false;
        gap = nextGap(gap);
        var index: usize = 0;
        while (index < values.len - gap) : (index += 1) {
            if (std.mem.order(u8, values[index], values[index + gap]) == .gt) {
                swapped = true;
                std.mem.swap([]const u8, &values[index], &values[index + gap]);
            }
        }
        if (!(gap > 1 or swapped)) break;
    }
}

pub fn main() !void {
    const allocator = std.heap.page_allocator;
    const storage = try allocator.alloc(u8, N * max_decimal_width);
    defer allocator.free(storage);
    const values = try allocator.alloc([]const u8, N);
    defer allocator.free(values);

    for (0..N) |index| {
        const offset = index * max_decimal_width;
        values[index] = try std.fmt.bufPrint(storage[offset .. offset + max_decimal_width], "{d}", .{N - index});
    }

    combSort(values);
    for (1..values.len) |index| {
        if (std.mem.order(u8, values[index], values[index - 1]) == .lt) {
            _ = printf("!\n");
            return;
        }
    }
}
