using System;
using System.Collections.Generic;

internal static class Program
{
    private static int Main()
    {
        const int target = 199_999_999;
        const int segmentOdds = 32_768;
        const int ceiling = target + segmentOdds * 2;
        var basePrimes = new List<int> { 3 };
        for (var candidate = 5; candidate * candidate <= ceiling; candidate += 2)
        {
            var isPrime = true;
            foreach (var prime in basePrimes)
            {
                if (prime * prime > candidate) break;
                if (candidate % prime == 0) { isPrime = false; break; }
            }
            if (isPrime) basePrimes.Add(candidate);
        }

        var composite = new bool[segmentOdds];
        var segmentLow = 3;
        var primeCount = 0;
        while (true)
        {
            var segmentHigh = Math.Min(segmentLow + (segmentOdds - 1) * 2, ceiling);
            var candidateCount = (segmentHigh - segmentLow) / 2 + 1;
            Array.Clear(composite, 0, candidateCount);
            foreach (var prime in basePrimes)
            {
                var square = prime * prime;
                if (square > segmentHigh) break;
                var first = ((segmentLow + prime - 1) / prime) * prime;
                if (first < square) first = square;
                if (first % 2 == 0) first += prime;
                for (var index = (first - segmentLow) / 2; index < candidateCount; index += prime)
                    composite[index] = true;
            }
            for (var index = 0; index < candidateCount; index++)
            {
                if (composite[index]) continue;
                var prime = segmentLow + index * 2;
                primeCount++;
                if (primeCount % 100_000 == 0) Console.WriteLine(prime);
                if (prime > target) return 0;
            }
            segmentLow = segmentHigh + 2;
        }
    }
}
