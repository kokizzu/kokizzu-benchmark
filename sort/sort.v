import os

const small_n = 200000
const large_n = 10000000

fn binary_insertion_sort(mut values []i32) {
	for i := 1; i < values.len; i++ {
		value := values[i]
		mut low := 0
		mut high := i
		for low < high {
			middle := low + (high - low) / 2
			if values[middle] <= value {
				low = middle + 1
			} else {
				high = middle
			}
		}
		mut at := i
		for at > low {
			values[at] = values[at - 1]
			at--
		}
		values[low] = value
	}
}

fn bubble_sort(mut values []i32) {
	if values.len < 2 {
		return
	}
	mut remaining := values.len - 1
	for remaining > 0 {
		for at := 0; at < remaining; at++ {
			if values[at] > values[at + 1] {
				values[at], values[at + 1] = values[at + 1], values[at]
			}
		}
		remaining--
	}
}

fn comb_sort(mut values []i32) {
	mut gap := values.len
	mut swapped := false
	for {
		swapped = false
		gap = gap * 10 / 13
		if gap == 9 || gap == 10 {
			gap = 11
		}
		if gap < 1 {
			gap = 1
		}
		for at := 0; at < values.len - gap; at++ {
			if values[at] > values[at + gap] {
				values[at], values[at + gap] = values[at + gap], values[at]
				swapped = true
			}
		}
		if !(gap > 1 || swapped) {
			break
		}
	}
}

fn heap_sift_down(mut values []i32, base int, root_start int, length int) {
	mut root := root_start
	for {
		left := root * 2 + 1
		if left >= length {
			break
		}
		mut child := left
		right := left + 1
		if right < length && values[base + child] < values[base + right] {
			child = right
		}
		if values[base + root] >= values[base + child] {
			break
		}
		values[base + root], values[base + child] = values[base + child], values[base + root]
		root = child
	}
}

fn heap_sort_range(mut values []i32, base int, length int) {
	mut start := length / 2
	for start > 0 {
		start--
		heap_sift_down(mut values, base, start, length)
	}
	mut end := length
	for end > 1 {
		end--
		values[base], values[base + end] = values[base + end], values[base]
		heap_sift_down(mut values, base, 0, end)
	}
}

fn heap_sort(mut values []i32) {
	heap_sort_range(mut values, 0, values.len)
}

fn insertion_sort(mut values []i32) {
	for at := 1; at < values.len; at++ {
		value := values[at]
		mut insert_at := at
		for insert_at > 0 && values[insert_at - 1] > value {
			values[insert_at] = values[insert_at - 1]
			insert_at--
		}
		values[insert_at] = value
	}
}

fn insertion_sort_range(mut values []i32, low int, high int) {
	for at := low + 1; at < high; at++ {
		value := values[at]
		mut insert_at := at
		for insert_at > low && values[insert_at - 1] > value {
			values[insert_at] = values[insert_at - 1]
			insert_at--
		}
		values[insert_at] = value
	}
}

fn median_of_three(a i32, b i32, c i32) i32 {
	if a < b {
		if b < c {
			return b
		}
		if a < c {
			return c
		}
		return a
	}
	if a < c {
		return a
	}
	if b < c {
		return c
	}
	return b
}

fn intro_sort_range(mut values []i32, low int, high int, depth int) {
	length := high - low
	if length <= 16 {
		insertion_sort_range(mut values, low, high)
		return
	}
	if depth == 0 {
		heap_sort_range(mut values, low, length)
		return
	}
	pivot := median_of_three(values[low], values[low + length / 2], values[high - 1])
	mut left := low
	mut right := high - 1
	for {
		for values[left] < pivot {
			left++
		}
		for values[right] > pivot {
			right--
		}
		if left >= right {
			break
		}
		values[left], values[right] = values[right], values[left]
		left++
		right--
	}
	mut split := left
	if split <= low {
		split = low + 1
	}
	if split >= high {
		split = high - 1
	}
	if split - low < high - split {
		intro_sort_range(mut values, low, split, depth - 1)
		intro_sort_range(mut values, split, high, depth - 1)
	} else {
		intro_sort_range(mut values, split, high, depth - 1)
		intro_sort_range(mut values, low, split, depth - 1)
	}
}

fn intro_sort(mut values []i32) {
	mut depth := 0
	mut remaining := values.len
	for remaining > 1 {
		remaining /= 2
		depth += 2
	}
	intro_sort_range(mut values, 0, values.len, depth)
}

fn merge_sort(mut values []i32) {
	length := values.len
	mut temporary := []i32{len: length}
	mut width := 1
	for width < length {
		mut start := 0
		for start < length {
			middle := if start + width < length { start + width } else { length }
			end := if start + width * 2 < length { start + width * 2 } else { length }
			mut left := start
			mut right := middle
			mut output := start
			for left < middle && right < end {
				if values[left] <= values[right] {
					temporary[output] = values[left]
					left++
				} else {
					temporary[output] = values[right]
					right++
				}
				output++
			}
			for left < middle {
				temporary[output] = values[left]
				left++
				output++
			}
			for right < end {
				temporary[output] = values[right]
				right++
				output++
			}
			start += width * 2
		}
		for at := 0; at < length; at++ {
			values[at] = temporary[at]
		}
		width *= 2
	}
}

fn selection_sort(mut values []i32) {
	if values.len < 2 {
		return
	}
	for at := 0; at < values.len - 1; at++ {
		mut best := at
		for candidate := at + 1; candidate < values.len; candidate++ {
			if values[best] > values[candidate] {
				best = candidate
			}
		}
		if at != best {
			values[best], values[at] = values[at], values[best]
		}
	}
}

fn shell_sort_phase(mut values []i32, gap int) {
	for at := gap; at < values.len; at++ {
		value := values[at]
		mut insert_at := at
		for insert_at >= gap && values[insert_at - gap] > value {
			values[insert_at] = values[insert_at - gap]
			insert_at -= gap
		}
		values[insert_at] = value
	}
}

fn shell_sort(mut values []i32) {
	mut gap := values.len / 2
	for gap > 701 {
		shell_sort_phase(mut values, gap)
		gap /= 2
	}
	for fixed_gap in [701, 301, 132, 57, 23, 10, 4, 1] {
		shell_sort_phase(mut values, fixed_gap)
	}
}

fn tim_min_run_length(length int) int {
	mut remaining := length
	mut remainder := 0
	for remaining >= 64 {
		if remaining % 2 == 1 {
			remainder = 1
		}
		remaining >>= 1
	}
	return remaining + remainder
}

fn tim_reverse_range(mut values []i32, start int, end int) {
	mut left := start
	mut right := end - 1
	for left < right {
		values[left], values[right] = values[right], values[left]
		left++
		right--
	}
}

fn tim_count_run(mut values []i32, start int) int {
	if start + 1 == values.len {
		return 1
	}
	mut end := start + 2
	if values[start + 1] < values[start] {
		for end < values.len && values[end] < values[end - 1] {
			end++
		}
		tim_reverse_range(mut values, start, end)
	} else {
		for end < values.len && values[end] >= values[end - 1] {
			end++
		}
	}
	return end - start
}

fn tim_binary_insertion_sort(mut values []i32, low int, high int, first int) {
	mut start := first
	if start == low {
		start++
	}
	for start < high {
		pivot := values[start]
		mut left := low
		mut right := start
		for left < right {
			middle := left + (right - left) / 2
			if pivot < values[middle] {
				right = middle
			} else {
				left = middle + 1
			}
		}
		mut at := start
		for at > left {
			values[at] = values[at - 1]
			at--
		}
		values[left] = pivot
		start++
	}
}

fn tim_merge_at(mut values []i32, mut temporary []i32, mut run_bases []int, mut run_lengths []int, at int) {
	base := run_bases[at]
	left_length := run_lengths[at]
	right_length := run_lengths[at + 1]
	right_base := base + left_length
	if values[right_base - 1] > values[right_base] {
		for index := 0; index < left_length; index++ {
			temporary[index] = values[base + index]
		}
		mut left := 0
		mut right := right_base
		end := right_base + right_length
		mut output := base
		for left < left_length && right < end {
			if temporary[left] <= values[right] {
				values[output] = temporary[left]
				left++
			} else {
				values[output] = values[right]
				right++
			}
			output++
		}
		for left < left_length {
			values[output] = temporary[left]
			left++
			output++
		}
	}
	run_lengths[at] += right_length
	run_bases.delete(at + 1)
	run_lengths.delete(at + 1)
}

fn tim_merge_collapse(mut values []i32, mut temporary []i32, mut run_bases []int, mut run_lengths []int) {
	for run_bases.len > 1 {
		mut n := run_bases.len - 2
		mut must_merge := false
		if n > 0 && run_lengths[n - 1] <= run_lengths[n] + run_lengths[n + 1] {
			must_merge = true
		}
		if n > 1 && run_lengths[n - 2] <= run_lengths[n - 1] + run_lengths[n] {
			must_merge = true
		}
		if must_merge {
			if n > 0 && run_lengths[n - 1] < run_lengths[n + 1] {
				n--
			}
			tim_merge_at(mut values, mut temporary, mut run_bases, mut run_lengths, n)
		} else if run_lengths[n] <= run_lengths[n + 1] {
			tim_merge_at(mut values, mut temporary, mut run_bases, mut run_lengths, n)
		} else {
			break
		}
	}
}

fn tim_sort(mut values []i32) {
	if values.len < 2 {
		return
	}
	mut temporary := []i32{len: values.len}
	mut run_bases := []int{cap: 64}
	mut run_lengths := []int{cap: 64}
	min_run := tim_min_run_length(values.len)
	mut start := 0
	for start < values.len {
		mut run_length := tim_count_run(mut values, start)
		forced_length := if min_run < values.len - start { min_run } else { values.len - start }
		if run_length < forced_length {
			tim_binary_insertion_sort(mut values, start, start + forced_length, start + run_length)
			run_length = forced_length
		}
		run_bases << start
		run_lengths << run_length
		tim_merge_collapse(mut values, mut temporary, mut run_bases, mut run_lengths)
		start += run_length
	}
	for run_bases.len > 1 {
		mut n := run_bases.len - 2
		if n > 0 && run_lengths[n - 1] < run_lengths[n + 1] {
			n--
		}
		tim_merge_at(mut values, mut temporary, mut run_bases, mut run_lengths, n)
	}
}

fn main() {
	if os.args.len < 2 {
		eprintln('usage: sort-v <bin-ins|bub|comb|heap|ins|intro|merge|sel|shell|timsort>')
		exit(2)
	}
	algorithm := os.args[1]
	small := algorithm == 'bin-ins' || algorithm == 'bub' || algorithm == 'ins' || algorithm == 'sel'
	length := if small { small_n } else { large_n }
	mut values := []i32{len: length}
	mut state := i64(1)
	for index := 0; index < length; index++ {
		state = (state * 1103515245 + 12345) % 2147483648
		values[index] = i32(state)
	}
	match algorithm {
		'bin-ins' { binary_insertion_sort(mut values) }
		'bub' { bubble_sort(mut values) }
		'comb' { comb_sort(mut values) }
		'heap' { heap_sort(mut values) }
		'ins' { insertion_sort(mut values) }
		'intro' { intro_sort(mut values) }
		'merge' { merge_sort(mut values) }
		'sel' { selection_sort(mut values) }
		'shell' { shell_sort(mut values) }
		'timsort' { tim_sort(mut values) }
		else {
			eprintln('unknown sorting algorithm: ${algorithm}')
			exit(2)
		}
	}
	for index := 1; index < values.len; index++ {
		if values[index] < values[index - 1] {
			println('!')
			exit(1)
		}
	}
}
