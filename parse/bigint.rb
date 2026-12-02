COUNT = 1000
BATCHES = 16
MOD = 1_000_000_007
rows = File.readlines('data/bigint.tsv', chomp: true)
raise 'wrong bigint input size' unless rows.length == COUNT
pairs = rows.map do |line|
  fields = line.split("\t")
  raise 'bad bigint row' unless fields.length == 2
  [Integer(fields[0], 10), Integer(fields[1], 10)]
end
sums = [0, 0, 0, 0]
BATCHES.times do
  sums = [0, 0, 0, 0]
  pairs.each do |a, b|
    values = [a + b, a * b, a.div(b), a % b]
    values.each_with_index { |value, i| sums[i] = (sums[i] + value % MOD) % MOD }
  end
end
puts "add=#{sums[0]} mul=#{sums[1]} div=#{sums[2]} rem=#{sums[3]}"
