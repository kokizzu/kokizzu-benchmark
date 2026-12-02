COUNT = 10_000
BATCHES = 16

values32 = [] of Int32
values64 = [] of Int64
scaled = [] of UInt32
File.each_line("data/conversions.tsv") do |line|
  fields = line.split('\t')
  raise "bad input row" unless fields.size == 3
  values32 << fields[0].to_i32
  values64 << fields[1].to_i64
  scaled << fields[2].to_u32
end
raise "wrong conversion input size" unless values32.size == COUNT

text32 = [] of String
text64 = [] of String
textf32 = [] of String
textf64 = [] of String
chars32 = 0
chars64 = 0
charsf32 = 0
charsf64 = 0
sum32 = 0_i64
sum64 = 0_i64
sumf32 = 0_i64
sumf64 = 0_i64
BATCHES.times do
  text32.clear; text64.clear; textf32.clear; textf64.clear
  chars32 = chars64 = charsf32 = charsf64 = 0
  sum32 = sum64 = sumf32 = sumf64 = 0_i64
COUNT.times do |i|
  text32 << values32[i].to_s
  text64 << values64[i].to_s
  f32 = (scaled[i].to_f32 / 100_000_f32).to_f64
  f64 = scaled[i].to_f64 / 100_000_f64
  textf32 << sprintf("%.5f", f32)
  textf64 << sprintf("%.5f", f64)
  chars32 += text32[i].size
  chars64 += text64[i].size
  charsf32 += textf32[i].size
  charsf64 += textf64[i].size
end
COUNT.times do |i|
  p32 = text32[i].to_i32
  p64 = text64[i].to_i64
  pf32 = textf32[i].to_f32
  pf64 = textf64[i].to_f64
  sum32 += p32.to_i64
  sum64 += p64
  sumf32 += (pf32.to_f64 * 100_000 + 0.5).to_i64
  sumf64 += (pf64 * 100_000 + 0.5).to_i64
end
end
puts "i32_chars=#{chars32} i32_sum=#{sum32} i64_chars=#{chars64} i64_sum=#{sum64} f32_chars=#{charsf32} f32_scaled_sum=#{sumf32} f64_chars=#{charsf64} f64_scaled_sum=#{sumf64}"
