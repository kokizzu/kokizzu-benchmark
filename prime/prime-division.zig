const std = @import("std");

const target: u64 = 24_999_999;
const prime_capacity: usize = 2_000_000;

extern "c" fn printf(format: [*:0]const u8, ...) c_int;

pub fn main() !void {
    const primes = try std.heap.page_allocator.alloc(u64, prime_capacity);
    defer std.heap.page_allocator.free(primes);
    primes[0] = 3;
    var count: usize = 1;
    var candidate: u64 = 3;

    while (true) {
        candidate += 2;
        var is_prime = true;
        var index: usize = 0;
        while (index < count) : (index += 1) {
            const prime = primes[index];
            if (prime * prime > candidate) break;
            if (candidate % prime == 0) {
                is_prime = false;
                break;
            }
        }
        if (!is_prime) continue;

        primes[count] = candidate;
        count += 1;
        if (count % 100_000 == 0) {
            _ = printf("%u\n", @as(c_uint, @intCast(candidate)));
        }
        if (candidate > target) break;
    }
}
