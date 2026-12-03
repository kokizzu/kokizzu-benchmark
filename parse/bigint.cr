require "big"

COUNT = 496
REPETITIONS = 1_000
WIDTHS = [128, 256, 512, 1024, 2048]
PAIR_COUNTS = [256, 128, 64, 32, 16]
MODULUS = BigInt.new(1_000_000_007)

rows = File.read_lines("data/bigint.tsv")
raise "wrong bigint input size" unless rows.size == COUNT
pairs = [] of Tuple(BigInt, BigInt)
rows.each do |line|
  fields = line.split('\t')
  raise "bad bigint row" unless fields.size == 2
  pairs << {BigInt.new(fields[0]), BigInt.new(fields[1])}
end
sum_groups = Array.new(5) { Array.new(4, BigInt.new(0)) }
offset = 0
5.times do |group|
  REPETITIONS.times do
    PAIR_COUNTS[group].times do |index|
      a, b = pairs[offset + index]
      values = {a + b, a * b, a // b, a % b}
      4.times do |i|
        sum_groups[group][i] = (sum_groups[group][i] + values[i] % MODULUS) % MODULUS
      end
    end
  end
  offset += PAIR_COUNTS[group]
end
5.times do |group|
  sums = sum_groups[group]
  puts "bits=#{WIDTHS[group]} add=#{sums[0]} mul=#{sums[1]} div=#{sums[2]} rem=#{sums[3]}"
end
