import os;
import std;

const SMALL_N = 200000;
const LARGE_N = 10000000;

fn next_random(state: i64&) -> i32 {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state as i32;
}

fn binary_insertion_sort(values: i32[>..]&) {
    for i in 1..values.len {
        let value = values[i];
        var low = 0;
        var high = i;
        while low < high {
            let middle = (low + high) / 2;
            if values[middle] <= value { low = middle + 1; }
            else { high = middle; }
        }
        var at = i;
        while at > low {
            values[at] = values[at - 1];
            at -= 1;
        }
        values[low] = value;
    }
}

fn bubble_sort(values: i32[>..]&) {
    if values.len < 2 { return; }
    var remaining = values.len - 1;
    while remaining > 0 {
        for at in 0..remaining {
            if values[at] > values[at + 1] { swap(values[at], values[at + 1]); }
        }
        remaining -= 1;
    }
}

fn new_gap(gap: i64) -> i64 {
    let next = gap * 10 / 13;
    if next == 9 || next == 10 { return 11; }
    if next < 1 { return 1; }
    return next;
}

fn comb_sort(values: i32[>..]&) {
    var gap = values.len;
    var swapped = false;
    loop {
        swapped = false;
        gap = new_gap(gap);
        for at in 0..(values.len - gap) {
            if values[at] > values[at + gap] {
                swapped = true;
                swap(values[at], values[at + gap]);
            }
        }
        if !(gap > 1 || swapped) { break; }
    }
}

fn heap_sift_down(values: i32[>..]&, base: i64, root_start: i64, length: i64) {
    var root = root_start;
    loop {
        let left = root * 2 + 1;
        if left >= length { break; }
        var child = left;
        let right = left + 1;
        if right < length && values[base + child] < values[base + right] { child = right; }
        if values[base + root] >= values[base + child] { break; }
        swap(values[base + root], values[base + child]);
        root = child;
    }
}

fn heap_sort_range(values: i32[>..]&, base: i64, length: i64) {
    var start = length / 2;
    while start > 0 {
        start -= 1;
        heap_sift_down(values, base, start, length);
    }
    var end = length;
    while end > 1 {
        end -= 1;
        swap(values[base], values[base + end]);
        heap_sift_down(values, base, 0, end);
    }
}

fn heap_sort(values: i32[>..]&) {
    heap_sort_range(values, 0, values.len);
}

fn insertion_sort(values: i32[>..]&) {
    for at in 1..values.len {
        let value = values[at];
        var insert_at = at;
        while insert_at > 0 && values[insert_at - 1] > value {
            values[insert_at] = values[insert_at - 1];
            insert_at -= 1;
        }
        values[insert_at] = value;
    }
}

fn insertion_sort_range(values: i32[>..]&, low: i64, high: i64) {
    for at in (low + 1)..high {
        let value = values[at];
        var insert_at = at;
        while insert_at > low && values[insert_at - 1] > value {
            values[insert_at] = values[insert_at - 1];
            insert_at -= 1;
        }
        values[insert_at] = value;
    }
}

fn median_of_three(a: i32, b: i32, c: i32) -> i32 {
    if a < b {
        if b < c { return b; }
        if a < c { return c; }
        return a;
    }
    if a < c { return a; }
    if b < c { return c; }
    return b;
}

recursive fn intro_sort_range(values: i32[>..]&, low: i64, high: i64, depth: i64) {
    let length = high - low;
    if length <= 16 {
        insertion_sort_range(values, low, high);
        return;
    }
    if depth == 0 {
        heap_sort_range(values, low, length);
        return;
    }

    let pivot = median_of_three(values[low], values[low + length / 2], values[high - 1]);
    var left = low;
    var right = high - 1;
    loop {
        while values[left] < pivot { left += 1; }
        while values[right] > pivot { right -= 1; }
        if left >= right { break; }
        swap(values[left], values[right]);
        left += 1;
        right -= 1;
    }
    var split = left;
    if split <= low { split = low + 1; }
    if split >= high { split = high - 1; }
    if split - low < high - split {
        intro_sort_range(values, low, split, depth - 1);
        intro_sort_range(values, split, high, depth - 1);
    } else {
        intro_sort_range(values, split, high, depth - 1);
        intro_sort_range(values, low, split, depth - 1);
    }
}

fn intro_sort(values: i32[>..]&) {
    var depth = 0;
    var remaining = values.len;
    while remaining > 1 {
        remaining /= 2;
        depth += 2;
    }
    intro_sort_range(values, 0, values.len, depth);
}

fn merge_sort(values: i32[>..]&) {
    let length = values.len;
    var temporary: i32[>..] = [];
    temporary.resize(length, 0);
    var width = 1;
    while width < length {
        var start = 0;
        while start < length {
            let middle = if start + width < length { start + width } else { length };
            let end = if start + width * 2 < length { start + width * 2 } else { length };
            var left = start;
            var right = middle;
            var out = start;
            while left < middle && right < end {
                if values[left] <= values[right] {
                    temporary[out] = values[left];
                    left += 1;
                } else {
                    temporary[out] = values[right];
                    right += 1;
                }
                out += 1;
            }
            while left < middle {
                temporary[out] = values[left];
                left += 1;
                out += 1;
            }
            while right < end {
                temporary[out] = values[right];
                right += 1;
                out += 1;
            }
            start += width * 2;
        }
        for at in length { values[at] = temporary[at]; }
        width *= 2;
    }
}

fn tim_min_run_length(length: i64) -> i64 {
    var remaining = length;
    var remainder = 0;
    while remaining >= 64 {
        if remaining % 2 == 1 { remainder = 1; }
        remaining /= 2;
    }
    return remaining + remainder;
}

fn tim_reverse_range(values: i32[>..]&, start: i64, end: i64) {
    var left = start;
    var right = end - 1;
    while left < right {
        swap(values[left], values[right]);
        left += 1;
        right -= 1;
    }
}

fn tim_count_run(values: i32[>..]&, start: i64) -> i64 {
    if start + 1 == values.len { return 1; }
    var end = start + 2;
    if values[start + 1] < values[start] {
        while end < values.len && values[end] < values[end - 1] { end += 1; }
        tim_reverse_range(values, start, end);
    } else {
        while end < values.len && values[end] >= values[end - 1] { end += 1; }
    }
    return end - start;
}

fn tim_binary_insertion_sort(values: i32[>..]&, low: i64, high: i64, first: i64) {
    var start = first;
    if start == low { start += 1; }
    while start < high {
        let pivot = values[start];
        var left = low;
        var right = start;
        while left < right {
            let middle = left + (right - left) / 2;
            if pivot < values[middle] { right = middle; }
            else { left = middle + 1; }
        }
        var at = start;
        while at > left {
            values[at] = values[at - 1];
            at -= 1;
        }
        values[left] = pivot;
        start += 1;
    }
}

fn tim_merge_at(
    values: i32[>..]&, temporary: i32[>..]&, run_bases: i64[>..]&, run_lengths: i64[>..]&, stack_size: i64&, at: i64,
) {
    let base = run_bases[at];
    let left_length = run_lengths[at];
    let right_length = run_lengths[at + 1];
    let right_base = base + left_length;
    if values[right_base - 1] <= values[right_base] {
        run_lengths[at] += right_length;
    } else {
        var index = 0;
        while index < left_length {
            temporary[index] = values[base + index];
            index += 1;
        }
        var left = 0;
        var right = right_base;
        let end = right_base + right_length;
        var output = base;
        while left < left_length && right < end {
            if temporary[left] <= values[right] {
                values[output] = temporary[left];
                left += 1;
            } else {
                values[output] = values[right];
                right += 1;
            }
            output += 1;
        }
        while left < left_length {
            values[output] = temporary[left];
            left += 1;
            output += 1;
        }
        run_lengths[at] += right_length;
    }

    var shift = at;
    while shift + 1 < stack_size - 1 {
        run_bases[shift + 1] = run_bases[shift + 2];
        run_lengths[shift + 1] = run_lengths[shift + 2];
        shift += 1;
    }
    stack_size -= 1;
}

fn tim_merge_collapse(
    values: i32[>..]&, temporary: i32[>..]&, run_bases: i64[>..]&, run_lengths: i64[>..]&, stack_size: i64&,
) {
    while stack_size > 1 {
        var n = stack_size - 2;
        var must_merge = false;
        if n > 0 {
            if run_lengths[n - 1] <= run_lengths[n] + run_lengths[n + 1] { must_merge = true; }
        }
        if n > 1 {
            if run_lengths[n - 2] <= run_lengths[n - 1] + run_lengths[n] { must_merge = true; }
        }
        if must_merge {
            if n > 0 {
                if run_lengths[n - 1] < run_lengths[n + 1] { n -= 1; }
            }
            tim_merge_at(values, temporary, run_bases, run_lengths, stack_size, n);
        } else if run_lengths[n] <= run_lengths[n + 1] {
            tim_merge_at(values, temporary, run_bases, run_lengths, stack_size, n);
        } else {
            break;
        }
    }
}

fn tim_sort(values: i32[>..]&) {
    if values.len < 2 { return; }
    var temporary: i32[>..] = [];
    temporary.resize(values.len, 0);
    var run_bases: i64[>..] = [];
    var run_lengths: i64[>..] = [];
    run_bases.resize(128, 0);
    run_lengths.resize(128, 0);
    var stack_size = 0;
    let min_run = tim_min_run_length(values.len);
    var start = 0;

    while start < values.len {
        var run_length = tim_count_run(values, start);
        var forced_length = min_run;
        if forced_length > values.len - start { forced_length = values.len - start; }
        if run_length < forced_length {
            tim_binary_insertion_sort(values, start, start + forced_length, start + run_length);
            run_length = forced_length;
        }
        run_bases[stack_size] = start;
        run_lengths[stack_size] = run_length;
        stack_size += 1;
        tim_merge_collapse(values, temporary, run_bases, run_lengths, stack_size);
        start += run_length;
    }

    while stack_size > 1 {
        var n = stack_size - 2;
        if n > 0 {
            if run_lengths[n - 1] < run_lengths[n + 1] { n -= 1; }
        }
        tim_merge_at(values, temporary, run_bases, run_lengths, stack_size, n);
    }
}

fn selection_sort(values: i32[>..]&) {
    if values.len < 2 { return; }
    for at in 0..(values.len - 1) {
        var best = at;
        for candidate in (at + 1)..values.len {
            if values[best] > values[candidate] { best = candidate; }
        }
        if at != best { swap(values[best], values[at]); }
    }
}

fn shell_sort_phase(values: i32[>..]&, gap: i64) {
    for at in gap..values.len {
        let value = values[at];
        var insert_at = at;
        while insert_at >= gap && values[insert_at - gap] > value {
            values[insert_at] = values[insert_at - gap];
            insert_at -= gap;
        }
        values[insert_at] = value;
    }
}

fn shell_sort(values: i32[>..]&) {
    var gap = values.len / 2;
    while gap > 701 {
        shell_sort_phase(values, gap);
        gap /= 2;
    }
    shell_sort_phase(values, 701);
    shell_sort_phase(values, 301);
    shell_sort_phase(values, 132);
    shell_sort_phase(values, 57);
    shell_sort_phase(values, 23);
    shell_sort_phase(values, 10);
    shell_sort_phase(values, 4);
    shell_sort_phase(values, 1);
}

fn main() {
    let argv = args();
    if argv.len < 2 {
        print("usage: goose-sort <bin-ins|bub|comb|heap|ins|intro|merge|sel|shell|timsort>");
        exit(2);
    }
    let algorithm = argv[1];
    let small = algorithm == "bin-ins" || algorithm == "bub" || algorithm == "ins" || algorithm == "sel";
    let length = if small { SMALL_N } else { LARGE_N };
    var values: i32[>..] = [];
    var state = 1;
    for i in length { values.push(next_random(state)); }

    if algorithm == "bin-ins" { binary_insertion_sort(values); }
    else if algorithm == "bub" { bubble_sort(values); }
    else if algorithm == "comb" { comb_sort(values); }
    else if algorithm == "heap" { heap_sort(values); }
    else if algorithm == "ins" { insertion_sort(values); }
    else if algorithm == "intro" { intro_sort(values); }
    else if algorithm == "merge" { merge_sort(values); }
    else if algorithm == "sel" { selection_sort(values); }
    else if algorithm == "shell" { shell_sort(values); }
    else if algorithm == "timsort" { tim_sort(values); }
    else {
        print("unknown sorting algorithm: ", algorithm);
        exit(2);
    }

    for at in 1..values.len {
        if values[at] < values[at - 1] {
            print("!");
            exit(1);
        }
    }
}
