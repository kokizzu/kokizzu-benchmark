const target = 199_999_999
const segment_odds = 32_768
const ceiling = target + segment_odds * 2

fn main() {
	mut base_primes := [3]
	mut candidate := 5
	for candidate * candidate <= ceiling {
		mut is_prime := true
		for prime in base_primes {
			if prime * prime > candidate { break }
			if candidate % prime == 0 {
				is_prime = false
				break
			}
		}
		if is_prime { base_primes << candidate }
		candidate += 2
	}
	mut composite := []bool{len: segment_odds}
	mut segment_low := 3
	mut prime_count := 0
	for {
		mut segment_high := segment_low + (segment_odds - 1) * 2
		if segment_high > ceiling { segment_high = ceiling }
		candidate_count := (segment_high - segment_low) / 2 + 1
		for index := 0; index < candidate_count; index++ { composite[index] = false }
		for prime in base_primes {
			square := prime * prime
			if square > segment_high { break }
			mut first := ((segment_low + prime - 1) / prime) * prime
			if first < square { first = square }
			if first % 2 == 0 { first += prime }
			mut index := (first - segment_low) / 2
			for index < candidate_count {
				composite[index] = true
				index += prime
			}
		}
		for index := 0; index < candidate_count; index++ {
			if !composite[index] {
				prime := segment_low + index * 2
				prime_count++
				if prime_count % 100_000 == 0 { println(prime) }
				if prime > target { return }
			}
		}
		segment_low = segment_high + 2
	}
}
