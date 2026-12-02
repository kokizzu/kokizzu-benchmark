COUNT = 10_000
BATCHES = 16
values32 = []; values64 = []; scaled = []
File.foreach('data/conversions.tsv') do |line|
  fields = line.chomp.split("\t")
  raise 'bad conversion row' unless fields.length == 3
  values32 << Integer(fields[0], 10); values64 << Integer(fields[1], 10); scaled << Integer(fields[2], 10)
end
raise 'wrong conversion input size' unless values32.length == COUNT

text32 = []; text64 = []; textf32 = []; textf64 = []
sum32 = 0; sum64 = 0; sumf32 = 0; sumf64 = 0
BATCHES.times do
  text32 = []; text64 = []; textf32 = []; textf64 = []
  sum32 = 0; sum64 = 0; sumf32 = 0; sumf64 = 0
COUNT.times do |i|
  text32 << values32[i].to_s; text64 << values64[i].to_s
  f32 = [scaled[i] / 100_000.0].pack('f').unpack1('f')
  textf32 << format('%.5f', f32); textf64 << format('%.5f', scaled[i] / 100_000.0)
end
COUNT.times do |i|
  sum32 += Integer(text32[i], 10); sum64 += Integer(text64[i], 10)
  p32 = [Float(textf32[i])].pack('f').unpack1('f')
  sumf32 += (p32 * 100_000.0 + 0.5).floor; sumf64 += (Float(textf64[i]) * 100_000.0 + 0.5).floor
end
end
puts "i32_chars=#{text32.sum(&:length)} i32_sum=#{sum32} i64_chars=#{text64.sum(&:length)} i64_sum=#{sum64} f32_chars=#{textf32.sum(&:length)} f32_scaled_sum=#{sumf32} f64_chars=#{textf64.sum(&:length)} f64_scaled_sum=#{sumf64}"
