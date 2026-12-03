fn main() {
    var primes: i32[>..] = [3];
    var candidate: i32 = 3;
    while true {
        candidate += 2;
        var is_prime = true;
        for prime in primes {
            if prime * prime > candidate { break; }
            if candidate % prime == 0 {
                is_prime = false;
                break;
            }
        }
        if is_prime {
            primes.push(candidate);
            if primes.len % 100000 == 0 { print(candidate); }
            if candidate > 24999999 { break; }
        }
    }
}
