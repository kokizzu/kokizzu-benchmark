fn main() {
    const TARGET: usize = 199_999_999;
    const SEGMENT_ODDS: usize = 32_768;
    const CEILING: usize = TARGET + SEGMENT_ODDS * 2;
    let mut base_primes = vec![3usize];
    let mut candidate = 5usize;
    while candidate * candidate <= CEILING {
        let mut is_prime = true;
        for &prime in &base_primes {
            if prime * prime > candidate { break; }
            if candidate % prime == 0 { is_prime = false; break; }
        }
        if is_prime { base_primes.push(candidate); }
        candidate += 2;
    }
    let mut composite = vec![false; SEGMENT_ODDS];
    let mut segment_low = 3usize;
    let mut prime_count = 0usize;
    loop {
        let segment_high = (segment_low + (SEGMENT_ODDS - 1) * 2).min(CEILING);
        let candidate_count = (segment_high - segment_low) / 2 + 1;
        composite[..candidate_count].fill(false);
        for &prime in &base_primes {
            let square = prime * prime;
            if square > segment_high { break; }
            let mut first = ((segment_low + prime - 1) / prime) * prime;
            if first < square { first = square; }
            if first % 2 == 0 { first += prime; }
            let mut index = (first - segment_low) / 2;
            while index < candidate_count {
                composite[index] = true;
                index += prime;
            }
        }
        for index in 0..candidate_count {
            if !composite[index] {
                let prime = segment_low + index * 2;
                prime_count += 1;
                if prime_count % 100_000 == 0 { println!("{prime}"); }
                if prime > TARGET { return; }
            }
        }
        segment_low = segment_high + 2;
    }
}
