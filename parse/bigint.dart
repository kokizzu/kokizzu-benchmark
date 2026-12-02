import 'dart:io';

const int count = 1000;
const int batches = 16;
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
  var sums = List<BigInt>.filled(4, BigInt.zero);
  for (var batch = 0; batch < batches; batch++) {
    sums = List<BigInt>.filled(4, BigInt.zero);
    for (final pair in pairs) {
      final a = pair[0];
      final b = pair[1];
      final values = [a + b, a * b, a ~/ b, a % b];
      for (var i = 0; i < 4; i++) {
        sums[i] = (sums[i] + values[i] % modulus) % modulus;
      }
    }
  }
  print('add=' + sums[0].toString() + ' mul=' + sums[1].toString() + ' div=' + sums[2].toString() + ' rem=' + sums[3].toString());
}
