import os;
import std;

const COUNT = 1000;
const BATCHES = 16;
const LIMBS = 10;
const BASE: i64 = 1000000000;
const MODULUS: i64 = 1000000007;

fn clear_big(values: i64[>..]&, offset: i64) {
    for i in LIMBS { values[offset + i] = 0; }
}

fn parse_big(text: const u8[:], values: i64[>..]&, offset: i64) {
    var end = text.len;
    var limb = 0;
    while end > 0 {
        let start = if end > 9 { end - 9 } else { 0 };
        let value, ok = parse_int(text[start..end]);
        if !ok || limb >= LIMBS { abort("invalid BigInt operand"); }
        values[offset + limb] = value;
        limb += 1;
        end = start;
    }
}

fn used_len(values: i64[>..]&, offset: i64) -> i64 {
    var n = LIMBS;
    while n > 0 && values[offset + n - 1] == 0 { n -= 1; }
    return n;
}

fn compare_big(a: i64[>..]&, ao: i64, b: i64[>..]&, bo: i64) -> i64 {
    for i in LIMBS {
        let at = LIMBS - 1 - i;
        if a[ao + at] < b[bo + at] { return -1; }
        if a[ao + at] > b[bo + at] { return 1; }
    }
    return 0;
}

fn add_small(values: i64[>..]&, offset: i64, amount: i64) {
    var carry = amount;
    var i = 0;
    while carry > 0 && i < LIMBS {
        let current = values[offset + i] + carry;
        values[offset + i] = current % BASE;
        carry = current / BASE;
        i += 1;
    }
}

fn mul_small(values: i64[>..]&, offset: i64, factor: i64) {
    var carry: i64 = 0;
    for i in LIMBS {
        let current = values[offset + i] * factor + carry;
        values[offset + i] = current % BASE;
        carry = current / BASE;
    }
}

fn div_small(values: i64[>..]&, offset: i64, divisor: i64) -> i64 {
    var carry: i64 = 0;
    for i in LIMBS {
        let at = LIMBS - 1 - i;
        let current = carry * BASE + values[offset + at];
        values[offset + at] = current / divisor;
        carry = current % divisor;
    }
    return carry;
}

fn add_big(a: i64[>..]&, ao: i64, b: i64[>..]&, bo: i64, out: i64[>..]&, oo: i64) {
    var carry: i64 = 0;
    for i in LIMBS {
        let current = a[ao + i] + b[bo + i] + carry;
        out[oo + i] = current % BASE;
        carry = current / BASE;
    }
}

fn sub_big(a: i64[>..]&, ao: i64, b: i64[>..]&, bo: i64, out: i64[>..]&, oo: i64) {
    var borrow: i64 = 0;
    for i in LIMBS {
        var current = a[ao + i] - b[bo + i] - borrow;
        if current < 0 { current += BASE; borrow = 1; } else { borrow = 0; }
        out[oo + i] = current;
    }
}

fn mul_big(a: i64[>..]&, ao: i64, b: i64[>..]&, bo: i64, out: i64[>..]&, oo: i64) {
    clear_big(out, oo);
    let na = used_len(a, ao);
    let nb = used_len(b, bo);
    for i in na {
        var carry: i64 = 0;
        for j in nb {
            let k = i + j;
            let current = out[oo + k] + a[ao + i] * b[bo + j] + carry;
            out[oo + k] = current % BASE;
            carry = current / BASE;
        }
        var k = i + nb;
        while carry > 0 && k < LIMBS {
            let current = out[oo + k] + carry;
            out[oo + k] = current % BASE;
            carry = current / BASE;
            k += 1;
        }
    }
}

fn div_mod_big(a: i64[>..]&, ao: i64, b: i64[>..]&, bo: i64, q: i64[>..]&, qo: i64, rem: i64[>..]&, ro: i64, bits: i64[>..]&) {
    if used_len(b, bo) == 0 { abort("division by zero"); }
    var temp: i64[>..] = [];
    temp.resize(LIMBS, 0);
    for i in LIMBS { temp[i] = a[ao + i]; }
    var bit_count = 0;
    while used_len(temp, 0) > 0 {
        bits.push(div_small(temp, 0, 2));
        bit_count += 1;
    }
    clear_big(q, qo); clear_big(rem, ro);
    while bit_count > 0 {
        bit_count -= 1;
        mul_small(q, qo, 2);
        mul_small(rem, ro, 2);
        add_small(rem, ro, bits[bit_count]);
        if compare_big(rem, ro, b, bo) >= 0 {
            var difference: i64[>..] = [];
            difference.resize(LIMBS, 0);
            sub_big(rem, ro, b, bo, difference, 0);
            for i in LIMBS { rem[ro + i] = difference[i]; }
            add_small(q, qo, 1);
        }
    }
}

fn mod_big(values: i64[>..]&, offset: i64) -> i64 {
    var remainder: i64 = 0;
    for i in LIMBS {
        let at = LIMBS - 1 - i;
        remainder = (remainder * BASE + values[offset + at]) % MODULUS;
    }
    return remainder;
}

fn main() {
    var input: u8[>..] = [];
    if !read_file("parse/data/bigint.tsv", input) { abort("cannot read bigint inputs"); }
    var left: i64[>..] = []; left.resize(COUNT * LIMBS, 0);
    var right: i64[>..] = []; right.resize(COUNT * LIMBS, 0);
    var position = 0;
    for pair in COUNT {
        let left_start = position;
        while position < input.len && input[position] != '\t' { position += 1; }
        if position >= input.len { abort("bad bigint row"); }
        parse_big(input[left_start..position], left, pair * LIMBS);
        position += 1;
        let right_start = position;
        while position < input.len && input[position] != '\n' { position += 1; }
        parse_big(input[right_start..position], right, pair * LIMBS);
        if position < input.len { position += 1; }
    }

    var sums: i64[4] = [0, 0, 0, 0];
    var added: i64[>..] = []; added.resize(LIMBS, 0);
    var product: i64[>..] = []; product.resize(LIMBS, 0);
    var quotient: i64[>..] = []; quotient.resize(LIMBS, 0);
    var remainder: i64[>..] = []; remainder.resize(LIMBS, 0);
    for batch in BATCHES {
        sums[0] = 0; sums[1] = 0; sums[2] = 0; sums[3] = 0;
        for pair in COUNT {
            let offset = pair * LIMBS;
            clear_big(added, 0);
            add_big(left, offset, right, offset, added, 0);
            mul_big(left, offset, right, offset, product, 0);
            var bits: i64[>..] = [];
            div_mod_big(left, offset, right, offset, quotient, 0, remainder, 0, bits);
            sums[0] = (sums[0] + mod_big(added, 0)) % MODULUS;
            sums[1] = (sums[1] + mod_big(product, 0)) % MODULUS;
            sums[2] = (sums[2] + mod_big(quotient, 0)) % MODULUS;
            sums[3] = (sums[3] + mod_big(remainder, 0)) % MODULUS;
        }
    }
    print("add=", sums[0], " mul=", sums[1], " div=", sums[2], " rem=", sums[3]);
}
