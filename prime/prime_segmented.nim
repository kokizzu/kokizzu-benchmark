const target = 199999999
const segmentOdds = 32768
const ceiling = target + segmentOdds * 2

var basePrimes = @[3]
var candidate = 5
while candidate * candidate <= ceiling:
  var isPrime = true
  for prime in basePrimes:
    if prime * prime > candidate: break
    if candidate mod prime == 0:
      isPrime = false
      break
  if isPrime: basePrimes.add(candidate)
  candidate += 2

var composite = newSeq[bool](segmentOdds)
var segmentLow = 3
var primeCount = 0
while true:
  var segmentHigh = segmentLow + (segmentOdds - 1) * 2
  if segmentHigh > ceiling: segmentHigh = ceiling
  let candidateCount = (segmentHigh - segmentLow) div 2 + 1
  for index in 0 ..< candidateCount: composite[index] = false
  for prime in basePrimes:
    let square = prime * prime
    if square > segmentHigh: break
    var first = ((segmentLow + prime - 1) div prime) * prime
    if first < square: first = square
    if first mod 2 == 0: first += prime
    var index = (first - segmentLow) div 2
    while index < candidateCount:
      composite[index] = true
      index += prime
  for index in 0 ..< candidateCount:
    if not composite[index]:
      let prime = segmentLow + index * 2
      inc primeCount
      if primeCount mod 100000 == 0: echo prime
      if prime > target: quit(0)
  segmentLow = segmentHigh + 2
