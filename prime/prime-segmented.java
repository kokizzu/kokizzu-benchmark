import java.util.ArrayList;

class PrimeSegmented {
    public static void main(String[] args) {
        final int target = 199999999;
        final int segmentOdds = 32768;
        final int ceiling = target + segmentOdds * 2;
        ArrayList<Integer> basePrimes = new ArrayList<>();
        basePrimes.add(3);
        for (int candidate = 5; candidate * candidate <= ceiling; candidate += 2) {
            boolean isPrime = true;
            for (int prime : basePrimes) {
                if (prime * prime > candidate) break;
                if (candidate % prime == 0) { isPrime = false; break; }
            }
            if (isPrime) basePrimes.add(candidate);
        }
        boolean[] composite = new boolean[segmentOdds];
        int segmentLow = 3;
        int primeCount = 0;
        while (true) {
            int segmentHigh = Math.min(segmentLow + (segmentOdds - 1) * 2, ceiling);
            int candidateCount = (segmentHigh - segmentLow) / 2 + 1;
            java.util.Arrays.fill(composite, 0, candidateCount, false);
            for (int prime : basePrimes) {
                int square = prime * prime;
                if (square > segmentHigh) break;
                int first = ((segmentLow + prime - 1) / prime) * prime;
                if (first < square) first = square;
                if (first % 2 == 0) first += prime;
                for (int index = (first - segmentLow) / 2; index < candidateCount; index += prime) composite[index] = true;
            }
            for (int index = 0; index < candidateCount; index++) {
                if (!composite[index]) {
                    int prime = segmentLow + index * 2;
                    primeCount++;
                    if (primeCount % 100000 == 0) System.out.println(prime);
                    if (prime > target) return;
                }
            }
            segmentLow = segmentHigh + 2;
        }
    }
}
