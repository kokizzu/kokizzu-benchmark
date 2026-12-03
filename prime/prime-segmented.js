const target = 199999999;
const segmentOdds = 32768;
const ceiling = target + segmentOdds * 2;
const basePrimes = [3];
for (let candidate = 5; candidate * candidate <= ceiling; candidate += 2) {
  let isPrime = true;
  for (const prime of basePrimes) {
    if (prime * prime > candidate) break;
    if (candidate % prime === 0) { isPrime = false; break; }
  }
  if (isPrime) basePrimes.push(candidate);
}
const composite = new Uint8Array(segmentOdds);
let segmentLow = 3;
let primeCount = 0;
let finished = false;
while (!finished) {
  const segmentHigh = Math.min(segmentLow + (segmentOdds - 1) * 2, ceiling);
  const candidateCount = (segmentHigh - segmentLow) / 2 + 1;
  composite.fill(0, 0, candidateCount);
  for (const prime of basePrimes) {
    const square = prime * prime;
    if (square > segmentHigh) break;
    let first = Math.ceil(segmentLow / prime) * prime;
    if (first < square) first = square;
    if (first % 2 === 0) first += prime;
    for (let index = (first - segmentLow) / 2; index < candidateCount; index += prime) composite[index] = 1;
  }
  for (let index = 0; index < candidateCount; index++) {
    if (composite[index] === 0) {
      const prime = segmentLow + index * 2;
      primeCount++;
      if (primeCount % 100000 === 0) console.log(prime);
      if (prime > target) { finished = true; break; }
    }
  }
  if (finished) break;
  segmentLow = segmentHigh + 2;
}
