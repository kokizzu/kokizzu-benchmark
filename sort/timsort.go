package main

const N = 10000000

type run struct {
	base   int
	length int
}

func minRunLength(length int) int {
	remainder := 0
	for length >= 64 {
		remainder |= length & 1
		length >>= 1
	}
	return length + remainder
}

func binaryInsertionSort(values []int32, low, high, start int) {
	if start == low {
		start++
	}
	for ; start < high; start++ {
		pivot := values[start]
		left, right := low, start
		for left < right {
			middle := left + (right-left)/2
			if pivot < values[middle] {
				right = middle
			} else {
				left = middle + 1
			}
		}
		for at := start; at > left; at-- {
			values[at] = values[at-1]
		}
		values[left] = pivot
	}
}

func countRunAndMakeAscending(values []int32, start int) int {
	if start+1 == len(values) {
		return 1
	}
	end := start + 2
	if values[start+1] < values[start] {
		for end < len(values) && values[end] < values[end-1] {
			end++
		}
		for left, right := start, end-1; left < right; left, right = left+1, right-1 {
			values[left], values[right] = values[right], values[left]
		}
	} else {
		for end < len(values) && values[end] >= values[end-1] {
			end++
		}
	}
	return end - start
}

func mergeAt(values, temporary []int32, runs []run, at int) []run {
	base := runs[at].base
	leftLength := runs[at].length
	rightLength := runs[at+1].length
	rightBase := base + leftLength
	if values[rightBase-1] <= values[rightBase] {
		runs[at].length += rightLength
		copy(runs[at+1:], runs[at+2:])
		return runs[:len(runs)-1]
	}

	copy(temporary[:leftLength], values[base:rightBase])
	left, right := 0, rightBase
	end, output := rightBase+rightLength, base
	for left < leftLength && right < end {
		if temporary[left] <= values[right] {
			values[output] = temporary[left]
			left++
		} else {
			values[output] = values[right]
			right++
		}
		output++
	}
	for left < leftLength {
		values[output] = temporary[left]
		left++
		output++
	}

	runs[at].length += rightLength
	copy(runs[at+1:], runs[at+2:])
	return runs[:len(runs)-1]
}

func mergeCollapse(values, temporary []int32, runs []run) []run {
	for len(runs) > 1 {
		n := len(runs) - 2
		if (n > 0 && runs[n-1].length <= runs[n].length+runs[n+1].length) ||
			(n > 1 && runs[n-2].length <= runs[n-1].length+runs[n].length) {
			if runs[n-1].length < runs[n+1].length {
				n--
			}
			runs = mergeAt(values, temporary, runs, n)
		} else if runs[n].length <= runs[n+1].length {
			runs = mergeAt(values, temporary, runs, n)
		} else {
			break
		}
	}
	return runs
}

func timSort(values []int32) {
	if len(values) < 2 {
		return
	}
	temporary := make([]int32, len(values))
	runs := make([]run, 0, 64)
	minRun := minRunLength(len(values))

	for start := 0; start < len(values); {
		runLength := countRunAndMakeAscending(values, start)
		forcedLength := minRun
		if remaining := len(values) - start; forcedLength > remaining {
			forcedLength = remaining
		}
		if runLength < forcedLength {
			binaryInsertionSort(values, start, start+forcedLength, start+runLength)
			runLength = forcedLength
		}
		runs = append(runs, run{start, runLength})
		runs = mergeCollapse(values, temporary, runs)
		start += runLength
	}

	for len(runs) > 1 {
		n := len(runs) - 2
		if n > 0 && runs[n-1].length < runs[n+1].length {
			n--
		}
		runs = mergeAt(values, temporary, runs, n)
	}
}

func main() {
	values := make([]int32, N)
	var state int64 = 1
	for index := range values {
		state = (state*1103515245 + 12345) % 2147483648
		values[index] = int32(state)
	}
	timSort(values)
	for index := 1; index < len(values); index++ {
		if values[index] < values[index-1] {
			panic("timsort produced an unsorted result")
		}
	}
}
