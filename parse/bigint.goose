import os;
import std;

const COUNT = 496;
const REPETITIONS = 1000;
const GROUPS = 5;
const LIMBS = 160;
const RADIX: u64 = 4294967296;
const MASK: u64 = 4294967295;
const MODULUS: u64 = 1000000007;

fn trim_len(values: u32[>..]&, offset: i64, length: i64) -> i64 {
    var n = length;
    while n > 0 && values[offset + n - 1] == 0 { n -= 1; }
    return n;
}

fn zero_range(values: u32[>..]&, offset: i64, length: i64) {
    for i in 0..length { values[offset + i] = 0; }
}

fn copy_big(source: u32[>..]&, source_offset: i64, length: i64, destination: u32[>..]&, destination_offset: i64) {
    for i in 0..length { destination[destination_offset + i] = source[source_offset + i]; }
}

fn add_small(values: u32[>..]&, offset: i64, length: i64, amount: u32) -> i64 {
    var carry: u64 = amount as u64;
    var i: i64 = 0;
    while carry > 0 && i < LIMBS {
        var current = carry;
        if i < length { current += values[offset + i] as u64; }
        values[offset + i] = (current & MASK) as u32;
        carry = current >> 32;
        i += 1;
    }
    if carry != 0 { abort("BigInt capacity exceeded"); }
    if i > length { return i; }
    return length;
}

fn mul_small(values: u32[>..]&, offset: i64, length: i64, factor: u32) -> i64 {
    var carry: u64 = 0;
    for i in 0..length {
        let current = (values[offset + i] as u64) * (factor as u64) + carry;
        values[offset + i] = (current & MASK) as u32;
        carry = current >> 32;
    }
    var n = length;
    if carry != 0 {
        if n >= LIMBS { abort("BigInt capacity exceeded"); }
        values[offset + n] = carry as u32;
        n += 1;
    }
    return n;
}

fn parse_big(text: const u8[:], values: u32[>..]&, offset: i64) -> i64 {
    var length: i64 = 0;
    for i in 0..text.len {
        length = mul_small(values, offset, length, 10);
        let digit: u32 = (text[i] - '0') as u32;
        length = add_small(values, offset, length, digit);
    }
    return length;
}

fn compare_big(a: u32[>..]&, ao: i64, an: i64, b: u32[>..]&, bo: i64, bn: i64) -> i64 {
    if an < bn { return -1; }
    if an > bn { return 1; }
    var i = an;
    while i > 0 {
        i -= 1;
        if a[ao + i] < b[bo + i] { return -1; }
        if a[ao + i] > b[bo + i] { return 1; }
    }
    return 0;
}

fn add_big(a: u32[>..]&, ao: i64, an: i64, b: u32[>..]&, bo: i64, bn: i64, out: u32[>..]&, oo: i64) -> i64 {
    let n = if an > bn { an } else { bn };
    var carry: u64 = 0;
    for i in 0..n {
        var av: u64 = 0;
        var bv: u64 = 0;
        if i < an { av = a[ao + i] as u64; }
        if i < bn { bv = b[bo + i] as u64; }
        let current = av + bv + carry;
        out[oo + i] = (current & MASK) as u32;
        carry = current >> 32;
    }
    var length = n;
    if carry != 0 {
        out[oo + length] = carry as u32;
        length += 1;
    }
    return length;
}

fn mul_big(a: u32[>..]&, ao: i64, an: i64, b: u32[>..]&, bo: i64, bn: i64, out: u32[>..]&, oo: i64) -> i64 {
    let capacity = an + bn;
    zero_range(out, oo, capacity);
    if an == 0 || bn == 0 { return 0; }
    for i in 0..an {
        var carry: u64 = 0;
        for j in 0..bn {
            let k = i + j;
            let current = (a[ao + i] as u64) * (b[bo + j] as u64) + (out[oo + k] as u64) + carry;
            out[oo + k] = (current & MASK) as u32;
            carry = current >> 32;
        }
        var k = i + bn;
        while carry > 0 && k < capacity {
            let current = (out[oo + k] as u64) + carry;
            out[oo + k] = (current & MASK) as u32;
            carry = current >> 32;
            k += 1;
        }
    }
    return trim_len(out, oo, capacity);
}

fn div_small(values: u32[>..]&, offset: i64, length: i64, divisor: u32) -> u32, i64 {
    let d = divisor as u64;
    var remainder: u64 = 0;
    var i = length;
    while i > 0 {
        i -= 1;
        let current = remainder * RADIX + (values[offset + i] as u64);
        values[offset + i] = (current / d) as u32;
        remainder = current % d;
    }
    return remainder as u32, trim_len(values, offset, length);
}

fn div_mod_big(
    a: u32[>..]&, ao: i64, an: i64,
    b: u32[>..]&, bo: i64, bn: i64,
    q: u32[>..]&, qo: i64, rem: u32[>..]&, ro: i64,
    u: u32[>..]&, v: u32[>..]&
) -> i64, i64 {
    if bn == 0 { abort("division by zero"); }
    if an == 0 {
        q[qo] = 0;
        rem[ro] = 0;
        return 0, 0;
    }
    if compare_big(a, ao, an, b, bo, bn) < 0 {
        q[qo] = 0;
        copy_big(a, ao, an, rem, ro);
        return 0, an;
    }

    if bn == 1 {
        var remainder_value: u64 = 0;
        let divisor = b[bo] as u64;
        var i = an;
        while i > 0 {
            i -= 1;
            let current = remainder_value * RADIX + (a[ao + i] as u64);
            q[qo + i] = (current / divisor) as u32;
            remainder_value = current % divisor;
        }
        if remainder_value == 0 {
            rem[ro] = 0;
            return trim_len(q, qo, an), 0;
        }
        rem[ro] = remainder_value as u32;
        return trim_len(q, qo, an), 1;
    }

    let n = bn;
    let m = an - n;
    let top = b[bo + n - 1] as u64;
    let normalization: u32 = (RADIX / (top + 1)) as u32;
    let factor = normalization as u64;

    var carry: u64 = 0;
    for i in 0..n {
        let current = (b[bo + i] as u64) * factor + carry;
        v[i] = (current & MASK) as u32;
        carry = current >> 32;
    }

    carry = 0;
    for i in 0..an {
        let current = (a[ao + i] as u64) * factor + carry;
        u[i] = (current & MASK) as u32;
        carry = current >> 32;
    }
    u[an] = carry as u32;
    zero_range(q, qo, m + 1);

    let vtop = v[n - 1] as u64;
    let vnext = v[n - 2] as u64;
    var j = m;
    while j >= 0 {
        let numerator = (u[j + n] as u64) * RADIX + (u[j + n - 1] as u64);
        var qhat = numerator / vtop;
        var rhat = numerator % vtop;
        var adjust = true;
        while adjust {
            var too_large = qhat >= RADIX;
            if !too_large {
                too_large = qhat * vnext > rhat * RADIX + (u[j + n - 2] as u64);
            }
            if !too_large {
                adjust = false;
            } else {
                qhat -= 1;
                rhat += vtop;
                if rhat >= RADIX { adjust = false; }
            }
        }

        var borrow: u64 = 0;
        for i in 0..n {
            let product = qhat * (v[i] as u64) + borrow;
            let low = product & MASK;
            borrow = product >> 32;
            let at = j + i;
            let current = u[at] as u64;
            if current < low {
                u[at] = (current + RADIX - low) as u32;
                borrow += 1;
            } else {
                u[at] = (current - low) as u32;
            }
        }

        let high = u[j + n] as u64;
        if high < borrow {
            u[j + n] = (high + RADIX - borrow) as u32;
            var add_carry: u64 = 0;
            for i in 0..n {
                let at = j + i;
                let sum = (u[at] as u64) + (v[i] as u64) + add_carry;
                u[at] = (sum & MASK) as u32;
                add_carry = sum >> 32;
            }
            u[j + n] = (((u[j + n] as u64) + add_carry) & MASK) as u32;
            qhat -= 1;
        } else {
            u[j + n] = (high - borrow) as u32;
        }
        q[qo + j] = qhat as u32;
        j -= 1;
    }

    for i in 0..n { rem[ro + i] = u[i]; }
    let ignored_remainder, remainder_length = div_small(rem, ro, n, normalization);
    if ignored_remainder != 0 { abort("BigInt division normalization failed"); }
    return trim_len(q, qo, m + 1), remainder_length;
}

fn mod_big(values: u32[>..]&, offset: i64, length: i64) -> i64 {
    var remainder: u64 = 0;
    var i = length;
    while i > 0 {
        i -= 1;
        remainder = (remainder * RADIX + (values[offset + i] as u64)) % MODULUS;
    }
    return remainder as i64;
}

fn main() {
    var input: u8[>..] = [];
    if !read_file("parse/data/bigint.tsv", input) { abort("cannot read bigint inputs"); }
    var left: u32[>..] = []; left.resize(COUNT * LIMBS, 0);
    var right: u32[>..] = []; right.resize(COUNT * LIMBS, 0);
    var left_lengths: i64[>..] = []; left_lengths.resize(COUNT, 0);
    var right_lengths: i64[>..] = []; right_lengths.resize(COUNT, 0);
    var position = 0;
    for pair in COUNT {
        let offset = pair * LIMBS;
        let left_start = position;
        while position < input.len && input[position] != '\t' { position += 1; }
        if position >= input.len { abort("bad bigint row"); }
        left_lengths[pair] = parse_big(input[left_start..position], left, offset);
        position += 1;
        let right_start = position;
        while position < input.len && input[position] != '\n' { position += 1; }
        right_lengths[pair] = parse_big(input[right_start..position], right, offset);
        if position < input.len { position += 1; }
    }

    var sums: i64[>..] = []; sums.resize(GROUPS * 4, 0);
    var added: u32[>..] = []; added.resize(LIMBS, 0);
    var product: u32[>..] = []; product.resize(LIMBS, 0);
    var quotient: u32[>..] = []; quotient.resize(LIMBS, 0);
    var remainder: u32[>..] = []; remainder.resize(LIMBS, 0);
    var division_u: u32[>..] = []; division_u.resize(LIMBS, 0);
    var division_v: u32[>..] = []; division_v.resize(LIMBS, 0);
    var pair_offset = 0;

    for group in GROUPS {
        let pair_count = if group == 0 { 256 } else if group == 1 { 128 } else if group == 2 { 64 } else if group == 3 { 32 } else { 16 };
        let width = if group == 0 { 128 } else if group == 1 { 256 } else if group == 2 { 512 } else if group == 3 { 1024 } else { 2048 };
        let sum_offset = group * 4;
        sums[sum_offset] = 0; sums[sum_offset + 1] = 0; sums[sum_offset + 2] = 0; sums[sum_offset + 3] = 0;
        for repetition in REPETITIONS {
            for pair in pair_count {
                let pair_index = pair_offset + pair;
                let offset = pair_index * LIMBS;
                let left_length = left_lengths[pair_index];
                let right_length = right_lengths[pair_index];
                let added_length = add_big(left, offset, left_length, right, offset, right_length, added, 0);
                let product_length = mul_big(left, offset, left_length, right, offset, right_length, product, 0);
                let quotient_length, remainder_length = div_mod_big(
                    left, offset, left_length, right, offset, right_length,
                    quotient, 0, remainder, 0, division_u, division_v
                );
                sums[sum_offset] = (sums[sum_offset] + mod_big(added, 0, added_length)) % MODULUS as i64;
                sums[sum_offset + 1] = (sums[sum_offset + 1] + mod_big(product, 0, product_length)) % MODULUS as i64;
                sums[sum_offset + 2] = (sums[sum_offset + 2] + mod_big(quotient, 0, quotient_length)) % MODULUS as i64;
                sums[sum_offset + 3] = (sums[sum_offset + 3] + mod_big(remainder, 0, remainder_length)) % MODULUS as i64;
            }
        }
        print("bits=", width, " add=", sums[sum_offset], " mul=", sums[sum_offset + 1], " div=", sums[sum_offset + 2], " rem=", sums[sum_offset + 3]);
        pair_offset += pair_count;
    }
}
