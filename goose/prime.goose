var primes: i64[>..] = [3];

fn main() {
    var last = 3;
    loop {
        last += 2;
        var is_prime = true;
        for prime in primes {
            if prime * prime > last { break; }
            if last % prime == 0 {
                is_prime = false;
                break;
            }
        }
        if is_prime {
            primes.push(last);
            if primes.len % 100000 == 0 { print(last); }
            if last > 9999999 { break; }
        }
    }
}
