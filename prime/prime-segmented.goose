const TARGET = 199999999;
const SEGMENT_ODDS = 32768;
const SEARCH_CEILING = TARGET + SEGMENT_ODDS * 2;

fn main() {
    var base_primes: i32[>..] = [3];
    var candidate: i32 = 5;
    while candidate * candidate <= SEARCH_CEILING {
        var is_prime = true;
        for prime in base_primes {
            if prime * prime > candidate { break; }
            if candidate % prime == 0 {
                is_prime = false;
                break;
            }
        }
        if is_prime { base_primes.push(candidate); }
        candidate += 2;
    }

    var composite: u8[>..] = [];
    composite.resize(SEGMENT_ODDS, 0);
    var segment_low: i32 = 3;
    var prime_count: i32 = 0;
    var done = false;
    while !done {
        let full_segment_high = segment_low + (SEGMENT_ODDS - 1) * 2;
        let segment_high = if full_segment_high <= SEARCH_CEILING
            { full_segment_high }
            else { SEARCH_CEILING };
        let candidate_count = (segment_high - segment_low) / 2 + 1;

        var index = 0;
        while index < candidate_count {
            composite[index] = 0;
            index += 1;
        }

        var prime_index = 0;
        while prime_index < base_primes.len {
            let prime = base_primes[prime_index];
            let square = prime * prime;
            if square > segment_high { break; }
            var first = ((segment_low + prime - 1) / prime) * prime;
            if first < square { first = square; }
            if first % 2 == 0 { first += prime; }
            var composite_index = (first - segment_low) / 2;
            while composite_index < candidate_count {
                composite[composite_index] = 1;
                composite_index += prime;
            }
            prime_index += 1;
        }

        index = 0;
        while index < candidate_count {
            if composite[index] == 0 {
                let prime = segment_low + index * 2;
                prime_count += 1;
                if prime_count % 100000 == 0 { print(prime); }
                if prime > TARGET {
                    done = true;
                    break;
                }
            }
            index += 1;
        }
        if !done { segment_low = segment_high + 2; }
    }
}
