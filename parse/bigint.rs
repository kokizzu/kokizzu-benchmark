use std::fs;

const COUNT: usize = 496;
const REPETITIONS: usize = 1000;
const WIDTHS: [usize; 5] = [128, 256, 512, 1024, 2048];
const PAIR_COUNTS: [usize; 5] = [256, 128, 64, 32, 16];
const BASE: u64 = 1_000_000_000;
const MODULUS: u64 = 1_000_000_007;

#[derive(Clone)]
struct Big { limbs: Vec<u64> }

impl Big {
    fn zero() -> Self { Self { limbs: Vec::new() } }
    fn trim(&mut self) { while self.limbs.last() == Some(&0) { self.limbs.pop(); } }
    fn parse(text: &str) -> Self {
        let bytes = text.as_bytes();
        let mut end = bytes.len();
        let mut out = Self::zero();
        while end > 0 {
            let start = end.saturating_sub(9);
            let mut limb = 0u64;
            for &digit in &bytes[start..end] { limb = limb * 10 + (digit - b'0') as u64; }
            out.limbs.push(limb);
            end = start;
        }
        out.trim(); out
    }
    fn cmp(&self, other: &Self) -> std::cmp::Ordering {
        if self.limbs.len() != other.limbs.len() { return self.limbs.len().cmp(&other.limbs.len()); }
        for i in (0..self.limbs.len()).rev() {
            if self.limbs[i] != other.limbs[i] { return self.limbs[i].cmp(&other.limbs[i]); }
        }
        std::cmp::Ordering::Equal
    }
    fn add_small(&mut self, mut value: u64) {
        let mut i = 0;
        while value > 0 {
            if i == self.limbs.len() { self.limbs.push(0); }
            let current = self.limbs[i] + value;
            self.limbs[i] = current % BASE; value = current / BASE; i += 1;
        }
    }
    fn mul_small(&mut self, factor: u64) {
        if factor == 0 || self.limbs.is_empty() { self.limbs.clear(); return; }
        let mut carry = 0u64;
        for limb in &mut self.limbs {
            let current = *limb * factor + carry;
            *limb = current % BASE; carry = current / BASE;
        }
        if carry > 0 { self.limbs.push(carry); }
    }
    fn div_small(&mut self, divisor: u64) -> u64 {
        let mut carry = 0u64;
        for limb in self.limbs.iter_mut().rev() {
            let current = carry * BASE + *limb;
            *limb = current / divisor; carry = current % divisor;
        }
        self.trim(); carry
    }
    fn add(&self, other: &Self) -> Self {
        let n = self.limbs.len().max(other.limbs.len());
        let mut out = Vec::with_capacity(n + 1); let mut carry = 0u64;
        for i in 0..n {
            let current = carry + self.limbs.get(i).copied().unwrap_or(0) + other.limbs.get(i).copied().unwrap_or(0);
            out.push(current % BASE); carry = current / BASE;
        }
        if carry > 0 { out.push(carry); }
        Self { limbs: out }
    }
    fn sub(&self, other: &Self) -> Self {
        let mut out = Vec::with_capacity(self.limbs.len()); let mut borrow = 0i64;
        for i in 0..self.limbs.len() {
            let mut current = self.limbs[i] as i64 - other.limbs.get(i).copied().unwrap_or(0) as i64 - borrow;
            if current < 0 { current += BASE as i64; borrow = 1; } else { borrow = 0; }
            out.push(current as u64);
        }
        let mut value = Self { limbs: out }; value.trim(); value
    }
    fn mul(&self, other: &Self) -> Self {
        if self.limbs.is_empty() || other.limbs.is_empty() { return Self::zero(); }
        let mut out = vec![0u64; self.limbs.len() + other.limbs.len()];
        for i in 0..self.limbs.len() {
            let mut carry = 0u64;
            for j in 0..other.limbs.len() {
                let k = i + j;
                let current = out[k] + self.limbs[i] * other.limbs[j] + carry;
                out[k] = current % BASE; carry = current / BASE;
            }
            let mut k = i + other.limbs.len();
            while carry > 0 {
                let current = out[k] + carry;
                out[k] = current % BASE; carry = current / BASE; k += 1;
            }
        }
        let mut value = Self { limbs: out }; value.trim(); value
    }
    fn div_mod(&self, divisor: &Self) -> (Self, Self) {
        assert!(!divisor.limbs.is_empty(), "division by zero");
        let mut temp = self.clone(); let mut bits = Vec::new();
        while !temp.limbs.is_empty() { bits.push(temp.div_small(2)); }
        let mut quotient = Self::zero(); let mut remainder = Self::zero();
        for bit in bits.into_iter().rev() {
            quotient.mul_small(2); remainder.mul_small(2); remainder.add_small(bit);
            if remainder.cmp(divisor) != std::cmp::Ordering::Less {
                remainder = remainder.sub(divisor); quotient.add_small(1);
            }
        }
        (quotient, remainder)
    }
    fn modulo(&self, modulus: u64) -> u64 {
        let mut rem = 0u64;
        for &limb in self.limbs.iter().rev() { rem = (rem * BASE + limb) % modulus; }
        rem
    }
}

fn main() {
    let text = fs::read_to_string("data/bigint.tsv").expect("read bigint.tsv");
    let mut pairs = Vec::with_capacity(COUNT);
    for line in text.lines() {
        let (a, b) = line.split_once('\t').expect("bad bigint row");
        pairs.push((Big::parse(a), Big::parse(b)));
    }
    assert_eq!(pairs.len(), COUNT, "wrong bigint input size");
    let mut offset = 0;
    for (group, pair_count) in PAIR_COUNTS.into_iter().enumerate() {
        let mut sums = [0u64; 4];
        for _repetition in 0..REPETITIONS {
            for (a, b) in &pairs[offset..offset + pair_count] {
                let (quotient, remainder) = a.div_mod(b);
                let values = [a.add(b), a.mul(b), quotient, remainder];
                for i in 0..4 { sums[i] = (sums[i] + values[i].modulo(MODULUS)) % MODULUS; }
            }
        }
        println!("bits={} add={} mul={} div={} rem={}", WIDTHS[group], sums[0], sums[1], sums[2], sums[3]);
        offset += pair_count;
    }
}
