import std/[strutils, sequtils]

type Big = seq[int64]
const Count = 496
const Repetitions = 1000
const Widths = [128, 256, 512, 1024, 2048]
const PairCounts = [256, 128, 64, 32, 16]
const Base = 1_000_000_000'i64
const Modulus = 1_000_000_007'i64

proc trim(x: var Big) =
  while x.len > 0 and x[^1] == 0: x.setLen(x.len - 1)

proc parseBig(s: string): Big =
  var endPos = s.len
  while endPos > 0:
    let startPos = max(0, endPos - 9)
    result.add(parseBiggestInt(s[startPos ..< endPos]))
    endPos = startPos
  trim(result)

proc compareBig(a, b: Big): int =
  if a.len != b.len: return (if a.len < b.len: -1 else: 1)
  if a.len > 0:
    for i in countdown(a.high, 0):
      if a[i] != b[i]: return (if a[i] < b[i]: -1 else: 1)
  return 0

proc addSmall(x: var Big, value: int64) =
  var carry = value
  var i = 0
  while carry > 0:
    if i >= x.len: x.add(0'i64)
    let current = x[i] + carry
    x[i] = current mod Base
    carry = current div Base
    inc i

proc mulSmall(x: var Big, factor: int64) =
  if factor == 0 or x.len == 0:
    x.setLen(0)
    return
  var carry = 0'i64
  for i in 0 ..< x.len:
    let current = x[i] * factor + carry
    x[i] = current mod Base
    carry = current div Base
  if carry > 0: x.add(carry)

proc divSmall(x: var Big, divisor: int64): int64 =
  var carry = 0'i64
  if x.len > 0:
    for i in countdown(x.high, 0):
      let current = carry * Base + x[i]
      x[i] = current div divisor
      carry = current mod divisor
  trim(x)
  return carry

proc addBig(a, b: Big): Big =
  let n = max(a.len, b.len)
  result = newSeq[int64](n)
  var carry = 0'i64
  for i in 0 ..< n:
    let current = carry + (if i < a.len: a[i] else: 0'i64) + (if i < b.len: b[i] else: 0'i64)
    result[i] = current mod Base
    carry = current div Base
  if carry > 0: result.add(carry)

proc subBig(a, b: Big): Big =
  result = newSeq[int64](a.len)
  var borrow = 0'i64
  for i in 0 ..< a.len:
    var current = a[i] - (if i < b.len: b[i] else: 0'i64) - borrow
    if current < 0: current += Base; borrow = 1 else: borrow = 0
    result[i] = current
  trim(result)

proc mulBig(a, b: Big): Big =
  if a.len == 0 or b.len == 0: return @[]
  result = newSeq[int64](a.len + b.len)
  for i in 0 ..< a.len:
    var carry = 0'i64
    for j in 0 ..< b.len:
      let k = i + j
      let current = result[k] + a[i] * b[j] + carry
      result[k] = current mod Base
      carry = current div Base
    var k = i + b.len
    while carry > 0:
      if k >= result.len: result.add(0'i64)
      let current = result[k] + carry
      result[k] = current mod Base
      carry = current div Base
      inc k
  trim(result)

proc divModBig(a, b: Big): tuple[q, r: Big] =
  if b.len == 0: raise newException(DivByZeroDefect, "bigint division by zero")
  var temp = newSeq[int64](a.len)
  for i in 0 ..< a.len: temp[i] = a[i]
  var bits: seq[int64] = @[]
  while temp.len > 0: bits.add(divSmall(temp, 2))
  var q: Big = @[]
  var rem: Big = @[]
  if bits.len > 0:
    for i in countdown(bits.high, 0):
      mulSmall(q, 2)
      mulSmall(rem, 2)
      addSmall(rem, bits[i])
      if compareBig(rem, b) >= 0:
        rem = subBig(rem, b)
        addSmall(q, 1)
  return (q, rem)

proc modBig(x: Big): int64 =
  var rem = 0'i64
  if x.len > 0:
    for i in countdown(x.high, 0): rem = (rem * Base + x[i]) mod Modulus
  return rem

let rows = readFile("data/bigint.tsv").splitLines().filterIt(it.len > 0)
if rows.len != Count: raise newException(ValueError, "wrong bigint input size")
var pairs: seq[tuple[a, b: Big]] = @[]
for line in rows:
  let fields = line.split('\t')
  if fields.len != 2: raise newException(ValueError, "bad bigint row")
  pairs.add((a: parseBig(fields[0]), b: parseBig(fields[1])))
var offset = 0
for group, pairCount in PairCounts:
  var sums: array[4, int64]
  for repetition in 0 ..< Repetitions:
    for i in offset ..< offset + pairCount:
      let pair = pairs[i]
      let product = mulBig(pair.a, pair.b)
      let qr = divModBig(pair.a, pair.b)
      sums[0] = (sums[0] + modBig(addBig(pair.a, pair.b))) mod Modulus
      sums[1] = (sums[1] + modBig(product)) mod Modulus
      sums[2] = (sums[2] + modBig(qr.q)) mod Modulus
      sums[3] = (sums[3] + modBig(qr.r)) mod Modulus
  echo "bits=", Widths[group], " add=", sums[0], " mul=", sums[1], " div=", sums[2], " rem=", sums[3]
  offset += pairCount
