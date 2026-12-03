fn main() {
	mut primes := []int{cap: 2_000_000}
	primes << 3
	mut last := 3
	for {
		last += 2
		mut is_prime := true
		for prime in primes {
			if prime * prime > last {
				break
			}
			if last % prime == 0 {
				is_prime = false
				break
			}
		}
		if is_prime {
			primes << last
			if primes.len % 100_000 == 0 {
				println(last)
			}
			if last > 24_999_999 {
				break
			}
		}
	}
}
