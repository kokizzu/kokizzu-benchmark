TARGET = 199999999
SEGMENT_ODDS = 32768
CEILING = TARGET + SEGMENT_ODDS * 2

base_primes = [3]
candidate = 5
while candidate * candidate <= CEILING:
    is_prime = True
    for prime in base_primes:
        if prime * prime > candidate:
            break
        if candidate % prime == 0:
            is_prime = False
            break
    if is_prime:
        base_primes.append(candidate)
    candidate += 2

composite = bytearray(SEGMENT_ODDS)
segment_low = 3
prime_count = 0
while True:
    segment_high = min(segment_low + (SEGMENT_ODDS - 1) * 2, CEILING)
    candidate_count = (segment_high - segment_low) // 2 + 1
    composite[:candidate_count] = bytearray(candidate_count)
    for prime in base_primes:
        square = prime * prime
        if square > segment_high:
            break
        first = ((segment_low + prime - 1) // prime) * prime
        if first < square:
            first = square
        if first % 2 == 0:
            first += prime
        index = (first - segment_low) // 2
        while index < candidate_count:
            composite[index] = 1
            index += prime
    for index in range(candidate_count):
        if composite[index] == 0:
            prime = segment_low + index * 2
            prime_count += 1
            if prime_count % 100000 == 0:
                print(prime)
            if prime > TARGET:
                raise SystemExit(0)
    segment_low = segment_high + 2
