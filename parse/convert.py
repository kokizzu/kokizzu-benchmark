from __future__ import print_function

import io
import struct

COUNT = 10000
BATCHES = 16
values32, values64, scaled = [], [], []
with io.open("data/conversions.tsv", "r", encoding="ascii") as stream:
    for line in stream:
        a, b, c = line.split()
        values32.append(int(a)); values64.append(int(b)); scaled.append(int(c))
if len(values32) != COUNT:
    raise ValueError("wrong conversion input size")

chars32 = chars64 = charsf32 = charsf64 = 0
sum32 = sum64 = sumf32 = sumf64 = 0
for _ in range(BATCHES):
    chars32 = chars64 = charsf32 = charsf64 = 0
    sum32 = sum64 = sumf32 = sumf64 = 0
    text32 = [str(value) for value in values32]
    text64 = [str(value) for value in values64]
    float_values32 = [struct.unpack("=f", struct.pack("=f", value / 100000.0))[0] for value in scaled]
    float_values64 = [value / 100000.0 for value in scaled]
    textf32 = [format(value, ".5f") for value in float_values32]
    textf64 = [format(value, ".5f") for value in float_values64]
    parsed32 = [int(value, 10) for value in text32]
    parsed64 = [int(value, 10) for value in text64]
    parsedf32 = [struct.unpack("=f", struct.pack("=f", float(value)))[0] for value in textf32]
    parsedf64 = [float(value) for value in textf64]
    chars32 = sum(map(len, text32)); chars64 = sum(map(len, text64))
    charsf32 = sum(map(len, textf32)); charsf64 = sum(map(len, textf64))
    sum32 = sum(parsed32); sum64 = sum(parsed64)
    sumf32 = sum(int(value * 100000.0 + 0.5) for value in parsedf32)
    sumf64 = sum(int(value * 100000.0 + 0.5) for value in parsedf64)
print("i32_chars={} i32_sum={} i64_chars={} i64_sum={} f32_chars={} f32_scaled_sum={} f64_chars={} f64_scaled_sum={}".format(chars32, sum32, chars64, sum64, charsf32, sumf32, charsf64, sumf64))
