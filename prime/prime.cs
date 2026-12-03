using System;
using System.Collections.Generic;

internal static class Program
{
    private static int Main()
    {
        const int target = 24_999_999;
        var primes = new List<int> { 3 };
        var candidate = 3;
        while (true)
        {
            candidate += 2;
            var isPrime = true;
            foreach (var prime in primes)
            {
                if (prime * prime > candidate) break;
                if (candidate % prime == 0)
                {
                    isPrime = false;
                    break;
                }
            }
            if (!isPrime) continue;
            primes.Add(candidate);
            if (primes.Count % 100_000 == 0) Console.WriteLine(candidate);
            if (candidate > target) return 0;
        }
    }
}
