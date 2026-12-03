const TARGET = 199_999_999
const SEGMENT_ODDS = 32_768
const CEILING = TARGET + SEGMENT_ODDS * 2

function main()

    base_primes = Int[3]
    candidate = 5
    while candidate * candidate <= CEILING
        is_prime = true
        for prime in base_primes
            prime * prime > candidate && break
            if candidate % prime == 0
                is_prime = false
                break
            end
        end
        is_prime && push!(base_primes, candidate)
        candidate += 2
    end

    composite = falses(SEGMENT_ODDS)
    segment_low = 3
    prime_count = 0
    while true
        segment_high = min(segment_low + (SEGMENT_ODDS - 1) * 2, CEILING)
        candidate_count = (segment_high - segment_low) ÷ 2 + 1
        fill!(view(composite, 1:candidate_count), false)
        for prime in base_primes
            square = prime * prime
            square > segment_high && break
            first = ((segment_low + prime - 1) ÷ prime) * prime
            first = max(first, square)
            iseven(first) && (first += prime)
            index = (first - segment_low) ÷ 2 + 1
            while index <= candidate_count
                composite[index] = true
                index += prime
            end
        end
        for index in 1:candidate_count
            if !composite[index]
                prime = segment_low + (index - 1) * 2
                prime_count += 1
                prime_count % 100_000 == 0 && println(prime)
                prime > TARGET && exit()
            end
        end
        segment_low = segment_high + 2
    end
end

main()
