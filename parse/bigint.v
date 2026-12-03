module main

import os

const count = 496
const repetitions = 1000
const base = i64(1000000000)
const modulus = i64(1000000007)

struct Pair {
	a []i64
	b []i64
}

struct DivResult {
	quotient []i64
	remainder []i64
}

fn trim(mut x []i64) {
	for x.len > 0 && x[x.len - 1] == 0 { x.delete_last() }
}

fn parse_big(text string) []i64 {
	mut out := []i64{}
	mut end := text.len
	for end > 0 {
		start := if end > 9 { end - 9 } else { 0 }
		out << text[start..end].i64()
		end = start
	}
	trim(mut out)
	return out
}

fn compare_big(a []i64, b []i64) int {
	if a.len != b.len { return if a.len < b.len { -1 } else { 1 } }
	for i := a.len - 1; i >= 0; i-- {
		if a[i] != b[i] { return if a[i] < b[i] { -1 } else { 1 } }
	}
	return 0
}

fn add_small(mut x []i64, value i64) {
	mut carry := value
	mut i := 0
	for carry > 0 {
		if i == x.len { x << i64(0) }
		current := x[i] + carry
		x[i] = current % base
		carry = current / base
		i++
	}
}

fn mul_small(mut x []i64, factor i64) {
	if factor == 0 || x.len == 0 { x.clear(); return }
	mut carry := i64(0)
	for i := 0; i < x.len; i++ {
		current := x[i] * factor + carry
		x[i] = current % base
		carry = current / base
	}
	if carry > 0 { x << carry }
}

fn div_small(mut x []i64, divisor i64) i64 {
	mut carry := i64(0)
	for i := x.len - 1; i >= 0; i-- {
		current := carry * base + x[i]
		x[i] = current / divisor
		carry = current % divisor
	}
	trim(mut x)
	return carry
}

fn add_big(a []i64, b []i64) []i64 {
	n := if a.len > b.len { a.len } else { b.len }
	mut out := []i64{cap: n + 1}
	mut carry := i64(0)
	for i := 0; i < n; i++ {
		current := carry + (if i < a.len { a[i] } else { i64(0) }) + (if i < b.len { b[i] } else { i64(0) })
		out << current % base
		carry = current / base
	}
	if carry > 0 { out << carry }
	return out
}

fn sub_big(a []i64, b []i64) []i64 {
	mut out := []i64{cap: a.len}
	mut borrow := i64(0)
	for i := 0; i < a.len; i++ {
		mut current := a[i] - (if i < b.len { b[i] } else { i64(0) }) - borrow
		if current < 0 { current += base; borrow = 1 } else { borrow = 0 }
		out << current
	}
	trim(mut out)
	return out
}

fn mul_big(a []i64, b []i64) []i64 {
	if a.len == 0 || b.len == 0 { return []i64{} }
	mut out := []i64{len: a.len + b.len}
	for i := 0; i < a.len; i++ {
		mut carry := i64(0)
		for j := 0; j < b.len; j++ {
			k := i + j
			current := out[k] + a[i] * b[j] + carry
			out[k] = current % base
			carry = current / base
		}
		mut k := i + b.len
		for carry > 0 {
			current := out[k] + carry
			out[k] = current % base
			carry = current / base
			k++
		}
	}
	trim(mut out)
	return out
}

fn divmod_big(a []i64, b []i64) DivResult {
	if b.len == 0 { panic('division by zero') }
	mut temp := a.clone()
	mut bits := []i64{}
	for temp.len > 0 { bits << div_small(mut temp, 2) }
	mut quotient := []i64{}
	mut remainder := []i64{}
	for i := bits.len - 1; i >= 0; i-- {
		mul_small(mut quotient, 2)
		mul_small(mut remainder, 2)
		add_small(mut remainder, bits[i])
		if compare_big(remainder, b) >= 0 {
			remainder = sub_big(remainder, b)
			add_small(mut quotient, 1)
		}
	}
	return DivResult{quotient: quotient, remainder: remainder}
}

fn mod_big(x []i64) i64 {
	mut remainder := i64(0)
	for i := x.len - 1; i >= 0; i-- { remainder = (remainder * base + x[i]) % modulus }
	return remainder
}

fn main() {
	rows := os.read_lines('data/bigint.tsv') or { panic(err) }
	if rows.len != count { panic('wrong bigint input size') }
	mut pairs := []Pair{cap: count}
	for row in rows {
		fields := row.split('\t')
		if fields.len != 2 { panic('bad bigint row') }
		pairs << Pair{a: parse_big(fields[0]), b: parse_big(fields[1])}
	}
	mut offset := 0
	for group in 0 .. 5 {
		pair_count := if group == 0 { 256 } else if group == 1 { 128 } else if group == 2 { 64 } else if group == 3 { 32 } else { 16 }
		width := if group == 0 { 128 } else if group == 1 { 256 } else if group == 2 { 512 } else if group == 3 { 1024 } else { 2048 }
		mut sums := []i64{len: 4}
		for repetition := 0; repetition < repetitions; repetition++ {
			for i in offset .. offset + pair_count {
				pair := pairs[i]
				qr := divmod_big(pair.a, pair.b)
				sums[0] = (sums[0] + mod_big(add_big(pair.a, pair.b))) % modulus
				sums[1] = (sums[1] + mod_big(mul_big(pair.a, pair.b))) % modulus
				sums[2] = (sums[2] + mod_big(qr.quotient)) % modulus
				sums[3] = (sums[3] + mod_big(qr.remainder)) % modulus
			}
		}
		println('bits=' + width.str() + ' add=' + sums[0].str() + ' mul=' + sums[1].str() + ' div=' + sums[2].str() + ' rem=' + sums[3].str())
		offset += pair_count
	}
}
