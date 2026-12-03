require 'json'

RECORDS = 10_000
ROUNDS = 100
NestedRecord = Struct.new(:enabled, :label, :ratio, :values, keyword_init: true)
RecordValue = Struct.new(:active, :count, :fraction32, :fraction64, :id, :label, :nested, :nullable, :samples, :tags, keyword_init: true)

def record_for(seed, index)
  fraction = 2 * (seed % 8) + 1
  RecordValue.new(
    active: (seed & 1) != 0,
    count: seed % 2_000_001 - 1_000_000,
    fraction32: fraction / 16.0,
    fraction64: fraction / 32.0,
    id: seed % 9_000_000_000_000_000,
    label: format('rec-%05d-%02d', index, seed % 97),
    nested: NestedRecord.new(
      enabled: (seed & 2) != 0,
      label: format('nest-%04d-%02d', seed % 9973, index % 31),
      ratio: fraction / 64.0,
      values: [seed % 997, seed / 7 % 997, seed / 73 % 997]
    ),
    nullable: seed % 4 == 0 ? nil : seed % 65_536,
    samples: [seed % 100_000, seed / 11 % 100_000, seed / 113 % 100_000, seed / 997 % 100_000],
    tags: [format('tag-%02d', seed % 97), format('tag-%02d', index % 31), format('tag-%02d', seed / 17 % 89)]
  )
end

def record_map(value)
  {
    'active' => value.active,
    'count' => value.count,
    'fraction32' => value.fraction32,
    'fraction64' => value.fraction64,
    'id' => value.id,
    'label' => value.label,
    'nested' => {
      'enabled' => value.nested.enabled,
      'label' => value.nested.label,
      'ratio' => value.nested.ratio,
      'values' => value.nested.values
    },
    'nullable' => value.nullable,
    'samples' => value.samples,
    'tags' => value.tags
  }
end

def record_from_map(value)
  nested = value['nested']
  RecordValue.new(
    active: value['active'], count: value['count'], fraction32: value['fraction32'],
    fraction64: value['fraction64'], id: value['id'], label: value['label'],
    nested: NestedRecord.new(enabled: nested['enabled'], label: nested['label'], ratio: nested['ratio'], values: nested['values']),
    nullable: value['nullable'], samples: value['samples'], tags: value['tags']
  )
end

mode = ARGV[0]
raise 'expected map or record mode' unless %w[map record].include?(mode)
items = File.readlines('data/records.tsv', chomp: true).each_with_index.map do |line, index|
  seed_text, expected = line.split("\t", 2)
  value = record_for(Integer(seed_text, 10), index)
  [expected, value, record_map(value)]
end
raise "expected #{RECORDS} fixture rows, got #{items.length}" unless items.length == RECORDS

json_bytes = 0
verified = 0
ROUNDS.times do
  items.each do |expected, value, dynamic_map|
    json_text = +''
    if mode == 'map'
      source = dynamic_map
      json_text = JSON.generate(source, allow_nan: false)
      raise 'map serialization mismatch' unless json_text == expected
      json_bytes += json_text.bytesize
      verified += 1
      wire = json_text.dup
      json_text.clear
      target = {}
      target = JSON.parse(wire)
      raise 'map deserialization mismatch' unless target == source
      verified += 1
    else
      source = value
      json_text = JSON.generate(record_map(source), allow_nan: false)
      raise 'record serialization mismatch' unless json_text == expected
      json_bytes += json_text.bytesize
      verified += 1
      wire = json_text.dup
      json_text.clear
      target = RecordValue.new
      target = record_from_map(JSON.parse(wire))
      raise 'record deserialization mismatch' unless target == source
      verified += 1
    end
  end
end

operations = items.length * ROUNDS
raise 'verification operation count mismatch' unless verified == operations * 2
puts "kind=#{mode} records=#{items.length} rounds=#{ROUNDS} operations=#{operations} json_bytes=#{json_bytes} verified=#{verified}"
