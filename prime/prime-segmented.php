<?php
$target = 199999999;
$segmentOdds = 32768;
$ceiling = $target + $segmentOdds * 2;
$basePrimes = [3];
for ($candidate = 5; $candidate * $candidate <= $ceiling; $candidate += 2) {
    $isPrime = true;
    foreach ($basePrimes as $prime) {
        if ($prime * $prime > $candidate) break;
        if ($candidate % $prime === 0) { $isPrime = false; break; }
    }
    if ($isPrime) $basePrimes[] = $candidate;
}
$composite = array_fill(0, $segmentOdds, false);
$segmentLow = 3;
$primeCount = 0;
while (true) {
    $segmentHigh = min($segmentLow + ($segmentOdds - 1) * 2, $ceiling);
    $candidateCount = intdiv($segmentHigh - $segmentLow, 2) + 1;
    for ($index = 0; $index < $candidateCount; $index++) $composite[$index] = false;
    foreach ($basePrimes as $prime) {
        $square = $prime * $prime;
        if ($square > $segmentHigh) break;
        $first = intdiv($segmentLow + $prime - 1, $prime) * $prime;
        if ($first < $square) $first = $square;
        if ($first % 2 === 0) $first += $prime;
        for ($index = intdiv($first - $segmentLow, 2); $index < $candidateCount; $index += $prime) $composite[$index] = true;
    }
    for ($index = 0; $index < $candidateCount; $index++) {
        if (!$composite[$index]) {
            $prime = $segmentLow + $index * 2;
            $primeCount++;
            if ($primeCount % 100000 === 0) echo $prime, "\n";
            if ($prime > $target) exit(0);
        }
    }
    $segmentLow = $segmentHigh + 2;
}
