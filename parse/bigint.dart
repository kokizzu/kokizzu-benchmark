import 'dart:io';

const int count = 496;
const int repetitions = 1000;
const List<int> widths = [128, 256, 512, 1024, 2048];
const List<int> pairCounts = [256, 128, 64, 32, 16];
final BigInt modulus = BigInt.from(1000000007);

void main() {
  final rows = File('data/bigint.tsv').readAsLinesSync();
  if (rows.length != count) throw StateError('wrong bigint input size');
  final pairs = <List<BigInt>>[];
  for (final row in rows) {
    final fields = row.split('\t');
    if (fields.length != 2) throw FormatException('bad bigint row');
    pairs.add([BigInt.parse(fields[0]), BigInt.parse(fields[1])]);
  }
  final sums = List.generate(5, (_) => List<BigInt>.filled(4, BigInt.zero));
  var offset = 0;
  for (var group = 0; group < widths.length; group++) {
    for (var repetition = 0; repetition < repetitions; repetition++) {
      for (var index = offset; index < offset + pairCounts[group]; index++) {
        final pair = pairs[index];
        final a = pair[0];
        final b = pair[1];
        final values = [a + b, a * b, a ~/ b, a % b];
        for (var i = 0; i < 4; i++) {
          sums[group][i] = (sums[group][i] + values[i] % modulus) % modulus;
        }
      }
    }
    offset += pairCounts[group];
  }
  for (var group = 0; group < widths.length; group++) {
    print('bits=${widths[group]} add=${sums[group][0]} mul=${sums[group][1]} div=${sums[group][2]} rem=${sums[group][3]}');
  }
}
