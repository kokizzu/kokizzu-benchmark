const std = @import("std");

const N: usize = 10_000_000;

extern "c" fn malloc(size: usize) ?*anyopaque;
extern "c" fn free(pointer: ?*anyopaque) void;
pub extern "c" fn printf(format: [*:0]const u8, ...) c_int;

fn nextGap(gap: usize) usize {
    const next = @as(usize, @intFromFloat(@as(f64, @floatFromInt(gap)) / 1.3));
    if (next == 9 or next == 10) return 11;
    if (next < 1) return 1;
    return next;
}

fn combSort(values: []f64) void {
    var gap = values.len;
    var swapped = false;
    while (true) {
        swapped = false;
        gap = nextGap(gap);
        var index: usize = 0;
        while (index < values.len - gap) : (index += 1) {
            if (values[index] > values[index + gap]) {
                swapped = true;
                std.mem.swap(f64, &values[index], &values[index + gap]);
            }
        }
        if (!(gap > 1 or swapped)) break;
    }
}

pub fn main() void {
    const raw = malloc(N * @sizeOf(f64)) orelse @panic("allocation failed");
    defer free(raw);
    const values: [*]f64 = @ptrCast(@alignCast(raw));
    for (0..N) |index| values[index] = @floatFromInt(N - index);
    combSort(values[0..N]);
    for (1..N) |index| {
        if (values[index] < values[index - 1]) {
            _ = printf("!\n");
            return;
        }
    }
}
