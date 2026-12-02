const N: usize = 10_000_000;

#[derive(Clone, Copy)]
struct Run {
    base: usize,
    length: usize,
}

fn min_run_length(mut length: usize) -> usize {
    let mut remainder = 0;
    while length >= 64 {
        remainder |= length & 1;
        length >>= 1;
    }
    length + remainder
}

fn binary_insertion_sort(values: &mut [i32], low: usize, high: usize, mut start: usize) {
    if start == low {
        start += 1;
    }
    while start < high {
        let pivot = values[start];
        let (mut left, mut right) = (low, start);
        while left < right {
            let middle = left + (right - left) / 2;
            if pivot < values[middle] {
                right = middle;
            } else {
                left = middle + 1;
            }
        }
        for at in (left + 1..=start).rev() {
            values[at] = values[at - 1];
        }
        values[left] = pivot;
        start += 1;
    }
}

fn count_run_and_make_ascending(values: &mut [i32], start: usize) -> usize {
    if start + 1 == values.len() {
        return 1;
    }
    let mut end = start + 2;
    if values[start + 1] < values[start] {
        while end < values.len() && values[end] < values[end - 1] {
            end += 1;
        }
        values[start..end].reverse();
    } else {
        while end < values.len() && values[end] >= values[end - 1] {
            end += 1;
        }
    }
    end - start
}

fn merge_at(values: &mut [i32], temporary: &mut [i32], runs: &mut Vec<Run>, at: usize) {
    let base = runs[at].base;
    let left_length = runs[at].length;
    let right_length = runs[at + 1].length;
    let right_base = base + left_length;
    if values[right_base - 1] <= values[right_base] {
        runs[at].length += right_length;
        runs.remove(at + 1);
        return;
    }

    temporary[..left_length].copy_from_slice(&values[base..right_base]);
    let (mut left, mut right, mut output) = (0, right_base, base);
    let end = right_base + right_length;
    while left < left_length && right < end {
        if temporary[left] <= values[right] {
            values[output] = temporary[left];
            left += 1;
        } else {
            let value = values[right];
            values[output] = value;
            right += 1;
        }
        output += 1;
    }
    while left < left_length {
        values[output] = temporary[left];
        left += 1;
        output += 1;
    }

    runs[at].length += right_length;
    runs.remove(at + 1);
}

fn merge_collapse(values: &mut [i32], temporary: &mut [i32], runs: &mut Vec<Run>) {
    while runs.len() > 1 {
        let mut n = runs.len() - 2;
        if (n > 0 && runs[n - 1].length <= runs[n].length + runs[n + 1].length)
            || (n > 1 && runs[n - 2].length <= runs[n - 1].length + runs[n].length)
        {
            if runs[n - 1].length < runs[n + 1].length {
                n -= 1;
            }
            merge_at(values, temporary, runs, n);
        } else if runs[n].length <= runs[n + 1].length {
            merge_at(values, temporary, runs, n);
        } else {
            break;
        }
    }
}

fn timsort(values: &mut [i32]) {
    if values.len() < 2 {
        return;
    }
    let mut temporary = vec![0; values.len()];
    let mut runs = Vec::with_capacity(64);
    let min_run = min_run_length(values.len());
    let mut start = 0;
    while start < values.len() {
        let mut run_length = count_run_and_make_ascending(values, start);
        let forced_length = min_run.min(values.len() - start);
        if run_length < forced_length {
            binary_insertion_sort(values, start, start + forced_length, start + run_length);
            run_length = forced_length;
        }
        runs.push(Run { base: start, length: run_length });
        merge_collapse(values, &mut temporary, &mut runs);
        start += run_length;
    }

    while runs.len() > 1 {
        let mut n = runs.len() - 2;
        if n > 0 && runs[n - 1].length < runs[n + 1].length {
            n -= 1;
        }
        merge_at(values, &mut temporary, &mut runs, n);
    }
}

fn main() {
    let mut values = vec![0_i32; N];
    let mut state = 1_i64;
    for value in &mut values {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        *value = state as i32;
    }
    timsort(&mut values);
    for index in 1..values.len() {
        if values[index] < values[index - 1] {
            std::process::exit(1);
        }
    }
}
