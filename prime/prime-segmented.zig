const std = @import("std");

const target: usize = 199_999_999;
const segment_odds: usize = 32_768;
const ceiling = target + segment_odds * 2;

extern "c" fn printf(format: [*:0]const u8, ...) c_int;

pub fn main() !void {
    const allocator = std.heap.page_allocator;
    const base_primes = try allocator.alloc(usize, 1_700);
    defer allocator.free(base_primes);
    base_primes[0] = 3;
    var base_count: usize = 1;

    var candidate: usize = 5;
    while (candidate * candidate <= ceiling) : (candidate += 2) {
        var is_prime = true;
        var index: usize = 0;
        while (index < base_count) : (index += 1) {
            const prime = base_primes[index];
            if (prime * prime > candidate) break;
            if (candidate % prime == 0) {
                is_prime = false;
                break;
            }
        }
        if (is_prime) {
            base_primes[base_count] = candidate;
            base_count += 1;
        }
    }

    const composite = try allocator.alloc(u8, segment_odds);
    defer allocator.free(composite);
    var segment_low: usize = 3;
    var prime_count: usize = 0;

    while (true) {
        const full_segment_high = segment_low + (segment_odds - 1) * 2;
        const segment_high = @min(full_segment_high, ceiling);
        const candidate_count = (segment_high - segment_low) / 2 + 1;
        @memset(composite[0..candidate_count], 0);

        var prime_index: usize = 0;
        while (prime_index < base_count) : (prime_index += 1) {
            const prime = base_primes[prime_index];
            const square = prime * prime;
            if (square > segment_high) break;
            var first = ((segment_low + prime - 1) / prime) * prime;
            if (first < square) first = square;
            if (first % 2 == 0) first += prime;
            var composite_index = (first - segment_low) / 2;
            while (composite_index < candidate_count) : (composite_index += prime) {
                composite[composite_index] = 1;
            }
        }

        var index: usize = 0;
        while (index < candidate_count) : (index += 1) {
            if (composite[index] != 0) continue;
            const prime = segment_low + index * 2;
            prime_count += 1;
            if (prime_count % 100_000 == 0) {
                _ = printf("%u\n", @as(c_uint, @intCast(prime)));
            }
            if (prime > target) return;
        }
        segment_low = segment_high + 2;
    }
}
