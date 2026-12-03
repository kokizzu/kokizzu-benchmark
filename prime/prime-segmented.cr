target = 199_999_999
segment_odds = 32_768
ceiling = target + segment_odds * 2
base_primes = [3]
candidate = 5
while candidate * candidate <= ceiling
  is_prime = true
  base_primes.each do |prime|
    break if prime * prime > candidate
    if candidate % prime == 0
      is_prime = false
      break
    end
  end
  base_primes << candidate if is_prime
  candidate += 2
end

composite = Array(UInt8).new(segment_odds, 0_u8)
segment_low = 3
prime_count = 0
loop do
  segment_high = {segment_low + (segment_odds - 1) * 2, ceiling}.min
  candidate_count = (segment_high - segment_low) // 2 + 1
  index = 0
  while index < candidate_count
    composite[index] = 0_u8
    index += 1
  end
  base_primes.each do |prime|
    square = prime * prime
    break if square > segment_high
    first = ((segment_low + prime - 1) // prime) * prime
    first = square if first < square
    first += prime if first.even?
    index = (first - segment_low) // 2
    while index < candidate_count
      composite[index] = 1_u8
      index += prime
    end
  end
  index = 0
  while index < candidate_count
    if composite[index] == 0
      prime = segment_low + index * 2
      prime_count += 1
      puts prime if prime_count % 100_000 == 0
      exit if prime > target
    end
    index += 1
  end
  segment_low = segment_high + 2
end
