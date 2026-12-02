require "big"

COUNT = 1_000
BATCHES = 16
MODULUS = BigInt.new(1_000_000_007)

rows = File.read_lines("data/bigint.tsv")
raise "wrong bigint input size" unless rows.size == COUNT
pairs = [] of Tuple(BigInt, BigInt)
rows.each do |line|
  fields = line.split('\t')
  raise "bad bigint row" unless fields.size == 2
  pairs << {BigInt.new(fields[0]), BigInt.new(fields[1])}
end
sums = Array.new(4, BigInt.new(0))
BATCHES.times do
  sums = Array.new(4, BigInt.new(0))
  pairs.each do |a, b|
    values = {a + b, a * b, a // b, a % b}
    4.times do |i|
      sums[i] = (sums[i] + values[i] % MODULUS) % MODULUS
    end
  end
end
puts "add=#{sums[0]} mul=#{sums[1]} div=#{sums[2]} rem=#{sums[3]}"
