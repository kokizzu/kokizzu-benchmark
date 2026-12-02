import os
import strconv

const count = 10000

fn main() {
	rows := os.read_lines('data/conversions.tsv') or { panic(err) }
	if rows.len != count { panic('wrong conversion input size') }
	mut values32 := []i32{cap: count}
	mut values64 := []i64{cap: count}
	mut scaled := []u32{cap: count}
	for row in rows {
		fields := row.split('\t')
		if fields.len != 3 { panic('bad conversion row') }
		values32 << fields[0].i32()
		values64 << fields[1].i64()
		scaled << fields[2].u32()
	}

	mut text32 := []string{cap: count}
	mut text64 := []string{cap: count}
	mut textf32 := []string{cap: count}
	mut textf64 := []string{cap: count}
	mut chars32 := 0
	mut chars64 := 0
	mut charsf32 := 0
	mut charsf64 := 0
	mut sum32 := i64(0)
	mut sum64 := i64(0)
	mut sumf32 := i64(0)
	mut sumf64 := i64(0)
	for batch in 0 .. 16 {
		chars32 += batch - batch
		text32.clear(); text64.clear(); textf32.clear(); textf64.clear()
		chars32 = 0; chars64 = 0; charsf32 = 0; charsf64 = 0
		sum32 = 0; sum64 = 0; sumf32 = 0; sumf64 = 0
		for i in 0 .. count {
		text32 << values32[i].str()
		text64 << values64[i].str()
		valuef32 := f32(scaled[i]) / 100000.0
		valuef64 := f64(scaled[i]) / 100000.0
		textf32 << unsafe { strconv.v_sprintf('%.5f', valuef32) }
		textf64 << unsafe { strconv.v_sprintf('%.5f', valuef64) }
		chars32 += text32[i].len
		chars64 += text64[i].len
		charsf32 += textf32[i].len
		charsf64 += textf64[i].len
		}
		for i in 0 .. count {
		p32 := text32[i].i32()
		p64 := text64[i].i64()
		pf32 := textf32[i].f32()
		pf64 := textf64[i].f64()
		sum32 += i64(p32)
		sum64 += p64
		sumf32 += i64(f64(pf32) * 100000.0 + 0.5)
		sumf64 += i64(pf64 * 100000.0 + 0.5)
		}
	}
	println('i32_chars=${chars32} i32_sum=${sum32} i64_chars=${chars64} i64_sum=${sum64} f32_chars=${charsf32} f32_scaled_sum=${sumf32} f64_chars=${charsf64} f64_scaled_sum=${sumf64}')
}
