import std/[strutils, math, sequtils, strformat]

const Count = 10000
const Batches = 16
let rows = readFile("data/conversions.tsv").splitLines().filterIt(it.len > 0)
if rows.len != Count: raise newException(ValueError, "wrong conversion input size")
var values32 = newSeq[int32](Count)
var values64 = newSeq[int64](Count)
var scaled = newSeq[uint32](Count)
for i, line in rows:
  let fields = line.split('\t')
  if fields.len != 3: raise newException(ValueError, "bad conversion row")
  values32[i] = parseInt(fields[0]).int32
  values64[i] = parseBiggestInt(fields[1]).int64
  scaled[i] = parseUInt(fields[2]).uint32

var text32 = newSeq[string](Count)
var text64 = newSeq[string](Count)
var textf32 = newSeq[string](Count)
var textf64 = newSeq[string](Count)
var chars32, chars64, charsf32, charsf64: int64
var sum32, sum64, sumf32, sumf64: int64
for batch in 0 ..< Batches:
  chars32 = 0; chars64 = 0; charsf32 = 0; charsf64 = 0
  sum32 = 0; sum64 = 0; sumf32 = 0; sumf64 = 0
  for i in 0 ..< Count:
    text32[i] = $values32[i]; text64[i] = $values64[i]
    textf32[i] = formatFloat((float32(scaled[i]) / 100000'f32).float64, ffDecimal, 5)
    textf64[i] = formatFloat(float64(scaled[i]) / 100000.0, ffDecimal, 5)
    chars32 += text32[i].len; chars64 += text64[i].len
    charsf32 += textf32[i].len; charsf64 += textf64[i].len

  for i in 0 ..< Count:
    let p32 = parseInt(text32[i]).int32
    let p64 = parseBiggestInt(text64[i]).int64
    let pf32 = parseFloat(textf32[i]).float32
    let pf64 = parseFloat(textf64[i])
    sum32 += p32.int64; sum64 += p64
    sumf32 += int64(float64(pf32) * 100000.0 + 0.5)
    sumf64 += int64(pf64 * 100000.0 + 0.5)
echo &"i32_chars={chars32} i32_sum={sum32} i64_chars={chars64} i64_sum={sum64} f32_chars={charsf32} f32_scaled_sum={sumf32} f64_chars={charsf64} f64_scaled_sum={sumf64}"
