import 'dart:convert';
import 'dart:io';

const recordCount = 10000;
const rounds = 100;

class NestedRecord {
  final bool enabled;
  final String label;
  final double ratio;
  final List<int> values;
  const NestedRecord(this.enabled, this.label, this.ratio, this.values);
}

class RecordValue {
  final bool active;
  final int count;
  final double fraction32;
  final double fraction64;
  final int id;
  final String label;
  final NestedRecord nested;
  final int? nullable;
  final List<int> samples;
  final List<String> tags;
  const RecordValue(this.active, this.count, this.fraction32, this.fraction64, this.id, this.label,
      this.nested, this.nullable, this.samples, this.tags);
}

class JsonInput {
  final String expected;
  final RecordValue value;
  final Map<String, dynamic> map;
  const JsonInput(this.expected, this.value, this.map);
}

Map<String, dynamic> recordMap(RecordValue value) => <String, dynamic>{
      'active': value.active,
      'count': value.count,
      'fraction32': value.fraction32,
      'fraction64': value.fraction64,
      'id': value.id,
      'label': value.label,
      'nested': <String, dynamic>{
        'enabled': value.nested.enabled,
        'label': value.nested.label,
        'ratio': value.nested.ratio,
        'values': value.nested.values,
      },
      'nullable': value.nullable,
      'samples': value.samples,
      'tags': value.tags,
    };

RecordValue recordFromMap(Map<String, dynamic> value) {
  final nested = value['nested'] as Map<String, dynamic>;
  return RecordValue(
    value['active'] as bool,
    value['count'] as int,
    (value['fraction32'] as num).toDouble(),
    (value['fraction64'] as num).toDouble(),
    value['id'] as int,
    value['label'] as String,
    NestedRecord(nested['enabled'] as bool, nested['label'] as String, (nested['ratio'] as num).toDouble(),
        (nested['values'] as List<dynamic>).cast<int>()),
    value['nullable'] as int?,
    (value['samples'] as List<dynamic>).cast<int>(),
    (value['tags'] as List<dynamic>).cast<String>(),
  );
}

RecordValue recordFor(BigInt seed, int index) {
  final fraction = 2 * (seed % BigInt.from(8)).toInt() + 1;
  String pad(int value, int width) => value.toString().padLeft(width, '0');
  return RecordValue(
    seed.isOdd,
    (seed % BigInt.from(2000001)).toInt() - 1000000,
    fraction / 16.0,
    fraction / 32.0,
    (seed % BigInt.from(9000000000000000)).toInt(),
    'rec-${pad(index, 5)}-${pad((seed % BigInt.from(97)).toInt(), 2)}',
    NestedRecord(
      (seed & BigInt.from(2)) != BigInt.zero,
      'nest-${pad((seed % BigInt.from(9973)).toInt(), 4)}-${pad(index % 31, 2)}',
      fraction / 64.0,
      [
        (seed % BigInt.from(997)).toInt(),
        ((seed ~/ BigInt.from(7)) % BigInt.from(997)).toInt(),
        ((seed ~/ BigInt.from(73)) % BigInt.from(997)).toInt(),
      ],
    ),
    seed % BigInt.from(4) == BigInt.zero ? null : (seed % BigInt.from(65536)).toInt(),
    [
      (seed % BigInt.from(100000)).toInt(),
      ((seed ~/ BigInt.from(11)) % BigInt.from(100000)).toInt(),
      ((seed ~/ BigInt.from(113)) % BigInt.from(100000)).toInt(),
      ((seed ~/ BigInt.from(997)) % BigInt.from(100000)).toInt(),
    ],
    [
      'tag-${pad((seed % BigInt.from(97)).toInt(), 2)}',
      'tag-${pad(index % 31, 2)}',
      'tag-${pad(((seed ~/ BigInt.from(17)) % BigInt.from(89)).toInt(), 2)}',
    ],
  );
}

bool deepEqual(dynamic left, dynamic right) {
  if (left is Map && right is Map) {
    if (left.length != right.length) return false;
    for (final key in left.keys) {
      if (!right.containsKey(key) || !deepEqual(left[key], right[key])) return false;
    }
    return true;
  }
  if (left is List && right is List) {
    if (left.length != right.length) return false;
    for (var i = 0; i < left.length; i++) {
      if (!deepEqual(left[i], right[i])) return false;
    }
    return true;
  }
  return left == right;
}

bool recordEqual(RecordValue a, RecordValue b) => a.active == b.active && a.count == b.count &&
    a.fraction32 == b.fraction32 && a.fraction64 == b.fraction64 && a.id == b.id && a.label == b.label &&
    a.nullable == b.nullable && a.nested.enabled == b.nested.enabled && a.nested.label == b.nested.label &&
    a.nested.ratio == b.nested.ratio && deepEqual(a.nested.values, b.nested.values) &&
    deepEqual(a.samples, b.samples) && deepEqual(a.tags, b.tags);

void main(List<String> args) {
  if (args.length != 1 || (args[0] != 'map' && args[0] != 'record')) throw ArgumentError('expected map or record mode');
  final mode = args[0];
  final items = <JsonInput>[];
  var index = 0;
  for (final line in File('data/records.tsv').readAsLinesSync()) {
    final tab = line.indexOf('\t');
    if (tab < 0) throw FormatException('invalid JSON fixture row');
    final value = recordFor(BigInt.parse(line.substring(0, tab)), index);
    items.add(JsonInput(line.substring(tab + 1), value, recordMap(value)));
    index++;
  }
  if (items.length != recordCount) throw StateError('wrong JSON fixture row count');

  var jsonBytes = 0;
  var verified = 0;
  for (var round = 0; round < rounds; round++) {
    for (final item in items) {
      var jsonText = '';
      if (mode == 'map') {
        final source = item.map;
        jsonText = jsonEncode(source);
        if (jsonText != item.expected) throw StateError('map serialization mismatch');
        jsonBytes += utf8.encode(jsonText).length;
        verified++;
        final wire = jsonText;
        jsonText = '';
        Map<String, dynamic> target = <String, dynamic>{};
        target = jsonDecode(wire) as Map<String, dynamic>;
        if (!deepEqual(source, target)) throw StateError('map deserialization mismatch');
        verified++;
      } else {
        final source = item.value;
        jsonText = jsonEncode(recordMap(source));
        if (jsonText != item.expected) throw StateError('record serialization mismatch');
        jsonBytes += utf8.encode(jsonText).length;
        verified++;
        final wire = jsonText;
        jsonText = '';
        RecordValue target = const RecordValue(false, 0, 0, 0, 0, '', NestedRecord(false, '', 0, []), null, [], []);
        target = recordFromMap(jsonDecode(wire) as Map<String, dynamic>);
        if (!recordEqual(source, target)) throw StateError('record deserialization mismatch');
        verified++;
      }
    }
  }
  final operations = items.length * rounds;
  if (verified != operations * 2) throw StateError('verification operation count mismatch');
  stdout.writeln('kind=$mode records=${items.length} rounds=$rounds operations=$operations json_bytes=$jsonBytes verified=$verified');
}
