void main() {
  const target = 199999999;
  const segmentOdds = 32768;
  const ceiling = target + segmentOdds * 2;
  final basePrimes = <int>[3];
  for (var candidate = 5; candidate * candidate <= ceiling; candidate += 2) {
    var isPrime = true;
    for (final prime in basePrimes) {
      if (prime * prime > candidate) break;
      if (candidate % prime == 0) {
        isPrime = false;
        break;
      }
    }
    if (isPrime) basePrimes.add(candidate);
  }
  final composite = List<bool>.filled(segmentOdds, false);
  var segmentLow = 3;
  var primeCount = 0;
  while (true) {
    var segmentHigh = segmentLow + (segmentOdds - 1) * 2;
    if (segmentHigh > ceiling) segmentHigh = ceiling;
    final candidateCount = (segmentHigh - segmentLow) ~/ 2 + 1;
    for (var index = 0; index < candidateCount; index++) composite[index] = false;
    for (final prime in basePrimes) {
      final square = prime * prime;
      if (square > segmentHigh) break;
      var first = ((segmentLow + prime - 1) ~/ prime) * prime;
      if (first < square) first = square;
      if (first.isEven) first += prime;
      for (var index = (first - segmentLow) ~/ 2; index < candidateCount; index += prime) {
        composite[index] = true;
      }
    }
    for (var index = 0; index < candidateCount; index++) {
      if (!composite[index]) {
        final prime = segmentLow + index * 2;
        primeCount++;
        if (primeCount % 100000 == 0) print(prime);
        if (prime > target) return;
      }
    }
    segmentLow = segmentHigh + 2;
  }
}
