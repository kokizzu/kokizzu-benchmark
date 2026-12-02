import std;
import os;

const COUNT = 10000;
const BATCHES = 16;

fn main() {
    var input: u8[>..] = [];
    if !read_file("parse/data/conversions.tsv", input) { abort("cannot read conversion inputs"); }
    let rows = split(input, '\n');
    var values32: i32[>..] = [];
    var values64: i64[>..] = [];
    var scaled: u32[>..] = [];
    for row in rows {
        if row.len == 0 { continue; }
        let fields = split(row, '\t');
        if fields.len != 3 { abort("bad conversion row"); }
        let a, oka = parse_int(fields[0]);
        let b, okb = parse_int(fields[1]);
        let c, okc = parse_int(fields[2]);
        if !oka || !okb || !okc { abort("bad conversion number"); }
        values32.push(a as! i32); values64.push(b); scaled.push(c as! u32);
    }
    if values32.len != COUNT { abort("wrong conversion input size"); }

    var chars32 = 0; var chars64 = 0; var charsf32 = 0; var charsf64 = 0;
    var sum32: i64 = 0; var sum64: i64 = 0; var sumf32: i64 = 0; var sumf64: i64 = 0;
    for batch in BATCHES {
        var storage: u8[>..] = [];
        var starts32: i64[>..] = []; var lengths32: i64[>..] = [];
        var starts64: i64[>..] = []; var lengths64: i64[>..] = [];
        var startsf32: i64[>..] = []; var lengthsf32: i64[>..] = [];
        var startsf64: i64[>..] = []; var lengthsf64: i64[>..] = [];
        chars32 = 0; chars64 = 0; charsf32 = 0; charsf64 = 0;
        sum32 = 0; sum64 = 0; sumf32 = 0; sumf64 = 0;
        for i in COUNT {
            let start32 = storage.len;
            format_int(storage, values32[i], 10, 0, '0');
            starts32.push(start32); lengths32.push(storage.len - start32);
            chars32 += storage.len - start32;

            let start64 = storage.len;
            format_int(storage, values64[i], 10, 0, '0');
            starts64.push(start64); lengths64.push(storage.len - start64);
            chars64 += storage.len - start64;

            let value_f32: f32 = scaled[i] as f32 / 100000.0;
            let value_f64: f64 = scaled[i] as f64 / 100000.0;
            let startf32 = storage.len;
            format_flt(storage, value_f32 as f64, 5);
            startsf32.push(startf32); lengthsf32.push(storage.len - startf32);
            charsf32 += storage.len - startf32;

            let startf64 = storage.len;
            format_flt(storage, value_f64, 5);
            startsf64.push(startf64); lengthsf64.push(storage.len - startf64);
            charsf64 += storage.len - startf64;
        }
        for i in COUNT {
        let p32, ok32 = parse_int(storage[starts32[i]..starts32[i] + lengths32[i]]);
        let p64, ok64 = parse_int(storage[starts64[i]..starts64[i] + lengths64[i]]);
        let pf32, okf32 = parse_flt(storage[startsf32[i]..startsf32[i] + lengthsf32[i]]);
        let pf64, okf64 = parse_flt(storage[startsf64[i]..startsf64[i] + lengthsf64[i]]);
        if !ok32 || !ok64 || !okf32 || !okf64 { abort("round-trip parse failed"); }
        sum32 += p32; sum64 += p64;
        sumf32 += ((pf32 as f32 as f64) * 100000.0 + 0.5) as! i64;
        sumf64 += (pf64 * 100000.0 + 0.5) as! i64;
        }
    }
    print(str("i32_chars=", chars32, " i32_sum=", sum32, " i64_chars=", chars64, " i64_sum=", sum64,
        " f32_chars=", charsf32, " f32_scaled_sum=", sumf32, " f64_chars=", charsf64, " f64_scaled_sum=", sumf64));
}
