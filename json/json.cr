require "json"

RECORDS = 10_000
ROUNDS = 100

struct NestedRecord
  include JSON::Serializable

  property enabled : Bool
  property label : String
  property ratio : Float64
  property values : Array(Int32)

  def initialize(@enabled, @label, @ratio, @values)
  end
end

struct RecordValue
  include JSON::Serializable

  property active : Bool
  property count : Int32
  property fraction32 : Float32
  property fraction64 : Float64
  property id : Int64
  property label : String
  property nested : NestedRecord
  @[JSON::Field(emit_null: true)]
  property nullable : Int32?
  property samples : Array(Int64)
  property tags : Array(String)

  def initialize(@active, @count, @fraction32, @fraction64, @id, @label, @nested, @nullable, @samples, @tags)
  end
end

def record_from_map(value : JSON::Any) : RecordValue
  nested = value["nested"]
  nested_value = NestedRecord.new(
    nested["enabled"].as_bool,
    nested["label"].as_s,
    nested["ratio"].as_f,
    nested["values"].as_a.map(&.as_i.to_i32)
  )
  nullable = value["nullable"]
  RecordValue.new(
    value["active"].as_bool,
    value["count"].as_i.to_i32,
    value["fraction32"].as_f.to_f32,
    value["fraction64"].as_f,
    value["id"].raw.as(Int64),
    value["label"].as_s,
    nested_value,
    nullable.raw.nil? ? nil : nullable.as_i.to_i32,
    value["samples"].as_a.map(&.raw.as(Int64)),
    value["tags"].as_a.map(&.as_s)
  )
end

def main
  mode = ARGV[0]?
  raise "expected map or record mode" unless mode == "map" || mode == "record"
  items = File.read_lines("data/records.tsv").map do |line|
    tab = line.index('\t') || raise "invalid JSON fixture row"
    expected = line[tab + 1..]
    parsed = JSON.parse(expected)
    {expected, parsed, record_from_map(parsed)}
  end
  raise "expected #{RECORDS} fixture rows, got #{items.size}" unless items.size == RECORDS

  json_bytes = 0
  verified = 0
  ROUNDS.times do
    items.each do |expected, dynamic_map, value|
      json_text = ""
      if mode == "map"
        source = dynamic_map
        json_text = source.to_json
        raise "map serialization mismatch" unless json_text == expected
        json_bytes += json_text.bytesize
        verified += 1
        wire = json_text
        json_text = ""
        target = JSON.parse("null")
        target = JSON.parse(wire)
        raise "map deserialization mismatch" unless target == source
        verified += 1
      else
        source = value
        json_text = source.to_json
        raise "record serialization mismatch: expected #{expected}, got #{json_text}" unless json_text == expected
        json_bytes += json_text.bytesize
        verified += 1
        wire = json_text
        json_text = ""
        target = RecordValue.new(false, 0, 0.0_f32, 0.0, 0_i64, "", NestedRecord.new(false, "", 0.0, [] of Int32), nil, [] of Int64, [] of String)
        target = RecordValue.from_json(wire)
        raise "record deserialization mismatch" unless target == source
        verified += 1
      end
    end
  end
  operations = items.size * ROUNDS
  raise "verification operation count mismatch" unless verified == operations * 2
  puts "kind=#{mode} records=#{items.size} rounds=#{ROUNDS} operations=#{operations} json_bytes=#{json_bytes} verified=#{verified}"
end

main
