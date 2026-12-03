#include <algorithm>
#include <cstdint>
#include <iostream>
#include <vector>

int main() {
    constexpr int target = 199999999;
    constexpr int segmentOdds = 32768;
    constexpr int ceiling = target + segmentOdds * 2;
    std::vector<int> basePrimes{3};
    for (int candidate = 5; candidate * candidate <= ceiling; candidate += 2) {
        bool isPrime = true;
        for (int prime : basePrimes) {
            if (prime * prime > candidate) break;
            if (candidate % prime == 0) { isPrime = false; break; }
        }
        if (isPrime) basePrimes.push_back(candidate);
    }
    std::vector<std::uint8_t> composite(segmentOdds);
    int segmentLow = 3;
    int primeCount = 0;
    while (true) {
        const int segmentHigh = std::min(segmentLow + (segmentOdds - 1) * 2, ceiling);
        const int candidateCount = (segmentHigh - segmentLow) / 2 + 1;
        std::fill(composite.begin(), composite.begin() + candidateCount, 0);
        for (int prime : basePrimes) {
            const int square = prime * prime;
            if (square > segmentHigh) break;
            int first = ((segmentLow + prime - 1) / prime) * prime;
            if (first < square) first = square;
            if (first % 2 == 0) first += prime;
            for (int index = (first - segmentLow) / 2; index < candidateCount; index += prime) composite[index] = 1;
        }
        for (int index = 0; index < candidateCount; ++index) {
            if (composite[index] == 0) {
                const int prime = segmentLow + index * 2;
                if (++primeCount % 100000 == 0) std::cout << prime << '\n';
                if (prime > target) return 0;
            }
        }
        segmentLow = segmentHigh + 2;
    }
}
