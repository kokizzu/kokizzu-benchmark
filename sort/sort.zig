const std = @import("std");

extern "c" fn printf(format: [*:0]const u8, ...) c_int;

fn swap(values: []i32, left: usize, right: usize) void {
    const temporary = values[left];
    values[left] = values[right];
    values[right] = temporary;
}

fn binaryInsertionSort(values: []i32) void {
    for (1..values.len) |index| {
        const value = values[index];
        var low: usize = 0;
        var high = index;
        while (low < high) {
            const middle = low + (high - low) / 2;
            if (values[middle] <= value) {
                low = middle + 1;
            } else {
                high = middle;
            }
        }
        var at = index;
        while (at > low) : (at -= 1) values[at] = values[at - 1];
        values[low] = value;
    }
}

fn bubbleSort(values: []i32) void {
    if (values.len < 2) return;
    var remaining = values.len - 1;
    while (remaining > 0) : (remaining -= 1) {
        for (0..remaining) |index| {
            if (values[index] > values[index + 1]) swap(values, index, index + 1);
        }
    }
}

fn combSort(values: []i32) void {
    if (values.len < 2) return;
    var gap = values.len;
    var swapped = false;
    while (true) {
        swapped = false;
        gap = gap * 10 / 13;
        if (gap == 9 or gap == 10) gap = 11;
        if (gap < 1) gap = 1;
        for (0..values.len - gap) |index| {
            if (values[index] > values[index + gap]) {
                swap(values, index, index + gap);
                swapped = true;
            }
        }
        if (!(gap > 1 or swapped)) break;
    }
}

fn heapSiftDown(values: []i32, base: usize, root_start: usize, length: usize) void {
    var root = root_start;
    while (true) {
        const left = root * 2 + 1;
        if (left >= length) break;
        var child = left;
        const right = left + 1;
        if (right < length and values[base + child] < values[base + right]) child = right;
        if (values[base + root] >= values[base + child]) break;
        swap(values, base + root, base + child);
        root = child;
    }
}

fn heapSortRange(values: []i32, base: usize, length: usize) void {
    var start = length / 2;
    while (start > 0) {
        start -= 1;
        heapSiftDown(values, base, start, length);
    }
    var end = length;
    while (end > 1) {
        end -= 1;
        swap(values, base, base + end);
        heapSiftDown(values, base, 0, end);
    }
}

fn heapSort(values: []i32) void {
    heapSortRange(values, 0, values.len);
}

fn insertionSort(values: []i32) void {
    for (1..values.len) |index| {
        const value = values[index];
        var insert_at = index;
        while (insert_at > 0 and values[insert_at - 1] > value) : (insert_at -= 1) {
            values[insert_at] = values[insert_at - 1];
        }
        values[insert_at] = value;
    }
}

fn insertionSortRange(values: []i32, low: usize, high: usize) void {
    if (high <= low + 1) return;
    for (low + 1..high) |index| {
        const value = values[index];
        var insert_at = index;
        while (insert_at > low and values[insert_at - 1] > value) : (insert_at -= 1) {
            values[insert_at] = values[insert_at - 1];
        }
        values[insert_at] = value;
    }
}

fn medianOfThree(a: i32, b: i32, c: i32) i32 {
    if (a < b) {
        if (b < c) return b;
        if (a < c) return c;
        return a;
    }
    if (a < c) return a;
    if (b < c) return c;
    return b;
}

fn introSortRange(values: []i32, low: usize, high: usize, depth: usize) void {
    const length = high - low;
    if (length <= 16) {
        insertionSortRange(values, low, high);
        return;
    }
    if (depth == 0) {
        heapSortRange(values, low, length);
        return;
    }

    const pivot = medianOfThree(values[low], values[low + length / 2], values[high - 1]);
    var left = low;
    var right = high - 1;
    while (true) {
        while (values[left] < pivot) left += 1;
        while (values[right] > pivot) right -= 1;
        if (left >= right) break;
        swap(values, left, right);
        left += 1;
        right -= 1;
    }
    var split = left;
    if (split <= low) split = low + 1;
    if (split >= high) split = high - 1;
    if (split - low < high - split) {
        introSortRange(values, low, split, depth - 1);
        introSortRange(values, split, high, depth - 1);
    } else {
        introSortRange(values, split, high, depth - 1);
        introSortRange(values, low, split, depth - 1);
    }
}

fn introSort(values: []i32) void {
    var depth: usize = 0;
    var remaining = values.len;
    while (remaining > 1) : (depth += 2) remaining /= 2;
    introSortRange(values, 0, values.len, depth);
}

fn mergeSort(values: []i32, allocator: std.mem.Allocator) !void {
    if (values.len < 2) return;
    const temporary = try allocator.alloc(i32, values.len);
    defer allocator.free(temporary);
    var width: usize = 1;
    while (width < values.len) {
        var start: usize = 0;
        while (start < values.len) {
            const middle = @min(start + width, values.len);
            const end = @min(start + width * 2, values.len);
            var left = start;
            var right = middle;
            var output = start;
            while (left < middle and right < end) {
                if (values[left] <= values[right]) {
                    temporary[output] = values[left];
                    left += 1;
                } else {
                    temporary[output] = values[right];
                    right += 1;
                }
                output += 1;
            }
            while (left < middle) : (left += 1) {
                temporary[output] = values[left];
                output += 1;
            }
            while (right < end) : (right += 1) {
                temporary[output] = values[right];
                output += 1;
            }
            start += width * 2;
        }
        @memcpy(values, temporary);
        if (width > values.len / 2) break;
        width *= 2;
    }
}

fn selectionSort(values: []i32) void {
    if (values.len < 2) return;
    for (0..values.len - 1) |at| {
        var best = at;
        for (at + 1..values.len) |candidate| {
            if (values[best] > values[candidate]) best = candidate;
        }
        if (at != best) swap(values, best, at);
    }
}

fn shellSortPhase(values: []i32, gap: usize) void {
    if (gap >= values.len) return;
    for (gap..values.len) |index| {
        const value = values[index];
        var insert_at = index;
        while (insert_at >= gap and values[insert_at - gap] > value) : (insert_at -= gap) {
            values[insert_at] = values[insert_at - gap];
        }
        values[insert_at] = value;
    }
}

fn shellSort(values: []i32) void {
    var gap = values.len / 2;
    while (gap > 701) {
        shellSortPhase(values, gap);
        gap /= 2;
    }
    for ([_]usize{ 701, 301, 132, 57, 23, 10, 4, 1 }) |fixed_gap| shellSortPhase(values, fixed_gap);
}

fn timMinRunLength(length: usize) usize {
    var remaining = length;
    var remainder: usize = 0;
    while (remaining >= 64) {
        if (remaining % 2 == 1) remainder = 1;
        remaining /= 2;
    }
    return remaining + remainder;
}

fn timReverseRange(values: []i32, start: usize, end: usize) void {
    var left = start;
    var right = end - 1;
    while (left < right) {
        swap(values, left, right);
        left += 1;
        right -= 1;
    }
}

fn timCountRun(values: []i32, start: usize) usize {
    if (start + 1 == values.len) return 1;
    var end = start + 2;
    if (values[start + 1] < values[start]) {
        while (end < values.len and values[end] < values[end - 1]) : (end += 1) {}
        timReverseRange(values, start, end);
    } else {
        while (end < values.len and values[end] >= values[end - 1]) : (end += 1) {}
    }
    return end - start;
}

fn timBinaryInsertionSort(values: []i32, low: usize, high: usize, first: usize) void {
    var start = first;
    if (start == low) start += 1;
    while (start < high) : (start += 1) {
        const pivot = values[start];
        var left = low;
        var right = start;
        while (left < right) {
            const middle = left + (right - left) / 2;
            if (pivot < values[middle]) {
                right = middle;
            } else {
                left = middle + 1;
            }
        }
        var at = start;
        while (at > left) : (at -= 1) values[at] = values[at - 1];
        values[left] = pivot;
    }
}

fn timMergeAt(values: []i32, temporary: []i32, run_bases: []usize, run_lengths: []usize, stack_size: *usize, at: usize) void {
    const base = run_bases[at];
    const left_length = run_lengths[at];
    const right_length = run_lengths[at + 1];
    const right_base = base + left_length;
    if (values[right_base - 1] > values[right_base]) {
        @memcpy(temporary[0..left_length], values[base..][0..left_length]);
        var left: usize = 0;
        var right = right_base;
        const end = right_base + right_length;
        var output = base;
        while (left < left_length and right < end) {
            if (temporary[left] <= values[right]) {
                values[output] = temporary[left];
                left += 1;
            } else {
                values[output] = values[right];
                right += 1;
            }
            output += 1;
        }
        while (left < left_length) : (left += 1) {
            values[output] = temporary[left];
            output += 1;
        }
    }
    run_lengths[at] += right_length;
    var shift = at;
    while (shift + 1 < stack_size.* - 1) : (shift += 1) {
        run_bases[shift + 1] = run_bases[shift + 2];
        run_lengths[shift + 1] = run_lengths[shift + 2];
    }
    stack_size.* -= 1;
}

fn timMergeCollapse(values: []i32, temporary: []i32, run_bases: []usize, run_lengths: []usize, stack_size: *usize) void {
    while (stack_size.* > 1) {
        var n = stack_size.* - 2;
        var must_merge = false;
        if (n > 0 and run_lengths[n - 1] <= run_lengths[n] + run_lengths[n + 1]) must_merge = true;
        if (n > 1 and run_lengths[n - 2] <= run_lengths[n - 1] + run_lengths[n]) must_merge = true;
        if (must_merge) {
            if (n > 0 and run_lengths[n - 1] < run_lengths[n + 1]) n -= 1;
            timMergeAt(values, temporary, run_bases, run_lengths, stack_size, n);
        } else if (run_lengths[n] <= run_lengths[n + 1]) {
            timMergeAt(values, temporary, run_bases, run_lengths, stack_size, n);
        } else {
            break;
        }
    }
}

fn timSort(values: []i32, allocator: std.mem.Allocator) !void {
    if (values.len < 2) return;
    const temporary = try allocator.alloc(i32, values.len);
    defer allocator.free(temporary);
    const run_bases = try allocator.alloc(usize, 128);
    defer allocator.free(run_bases);
    const run_lengths = try allocator.alloc(usize, 128);
    defer allocator.free(run_lengths);
    var stack_size: usize = 0;
    const min_run = timMinRunLength(values.len);
    var start: usize = 0;

    while (start < values.len) {
        var run_length = timCountRun(values, start);
        const forced_length = @min(min_run, values.len - start);
        if (run_length < forced_length) {
            timBinaryInsertionSort(values, start, start + forced_length, start + run_length);
            run_length = forced_length;
        }
        if (stack_size == run_bases.len) return error.TimSortRunStackOverflow;
        run_bases[stack_size] = start;
        run_lengths[stack_size] = run_length;
        stack_size += 1;
        timMergeCollapse(values, temporary, run_bases, run_lengths, &stack_size);
        start += run_length;
    }

    while (stack_size > 1) {
        var n = stack_size - 2;
        if (n > 0 and run_lengths[n - 1] < run_lengths[n + 1]) n -= 1;
        timMergeAt(values, temporary, run_bases, run_lengths, &stack_size, n);
    }
}

pub fn main(init: std.process.Init) !void {
    const allocator = std.heap.page_allocator;
    var arguments = init.minimal.args.iterate();
    _ = arguments.next();
    const algorithm = arguments.next() orelse return error.MissingAlgorithm;
    const count_text = arguments.next() orelse return error.MissingCount;
    const count = try std.fmt.parseInt(usize, count_text, 10);
    if (count == 0) return error.EmptyInput;

    const values = try allocator.alloc(i32, count);
    defer allocator.free(values);
    var state: u64 = 1;
    for (values) |*value| {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        value.* = @intCast(state);
    }

    if (std.mem.eql(u8, algorithm, "bin-ins")) {
        binaryInsertionSort(values);
    } else if (std.mem.eql(u8, algorithm, "bub")) {
        bubbleSort(values);
    } else if (std.mem.eql(u8, algorithm, "comb")) {
        combSort(values);
    } else if (std.mem.eql(u8, algorithm, "heap")) {
        heapSort(values);
    } else if (std.mem.eql(u8, algorithm, "ins")) {
        insertionSort(values);
    } else if (std.mem.eql(u8, algorithm, "intro")) {
        introSort(values);
    } else if (std.mem.eql(u8, algorithm, "merge")) {
        try mergeSort(values, allocator);
    } else if (std.mem.eql(u8, algorithm, "sel")) {
        selectionSort(values);
    } else if (std.mem.eql(u8, algorithm, "shell")) {
        shellSort(values);
    } else if (std.mem.eql(u8, algorithm, "timsort")) {
        try timSort(values, allocator);
    } else {
        return error.UnknownAlgorithm;
    }

    for (values[1..], 1..) |value, index| {
        if (value < values[index - 1]) {
            _ = printf("!");
            return error.UnsortedValues;
        }
    }
}
