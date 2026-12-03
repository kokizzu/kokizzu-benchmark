COUNT = 496
REPETITIONS = 1000
WIDTHS = [128, 256, 512, 1024, 2048].freeze
PAIR_COUNTS = [256, 128, 64, 32, 16].freeze
MOD = 1_000_000_007
rows = File.readlines('data/bigint.tsv', chomp: true)
raise 'wrong bigint input size' unless rows.length == COUNT
pairs = rows.map do |line|
  fields = line.split("\t")
  raise 'bad bigint row' unless fields.length == 2
  [Integer(fields[0], 10), Integer(fields[1], 10)]
end
offset = 0
PAIR_COUNTS.each_with_index do |pair_count, group|
  sums = [0, 0, 0, 0]
  REPETITIONS.times do
    pairs.slice(offset, pair_count).each do |a, b|
      values = [a + b, a * b, a.div(b), a % b]
      values.each_with_index { |value, i| sums[i] = (sums[i] + value % MOD) % MOD }
    end
  end
  puts "bits=#{WIDTHS[group]} add=#{sums[0]} mul=#{sums[1]} div=#{sums[2]} rem=#{sums[3]}"
  offset += pair_count
end
