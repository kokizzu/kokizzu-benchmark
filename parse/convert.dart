import 'dart:io';
import 'dart:typed_data';

const count = 10000;
const batches = 16;

void main() {
  final values32 = <int>[];
  final values64 = <int>[];
  final scaled = <int>[];
  for (final line in File('data/conversions.tsv').readAsLinesSync()) {
    final fields = line.split('\t');
    if (fields.length != 3) throw FormatException('bad conversion row');
    values32.add(int.parse(fields[0]));
    values64.add(int.parse(fields[1]));
    scaled.add(int.parse(fields[2]));
  }
  if (values32.length != count) throw StateError('wrong conversion input size');

  final bytes = ByteData(4);
  final text32 = <String>[];
  final text64 = <String>[];
  final textf32 = <String>[];
  final textf64 = <String>[];
  var chars32 = 0, chars64 = 0, charsf32 = 0, charsf64 = 0;
  var sum32 = 0, sum64 = 0, sumf32 = 0, sumf64 = 0;
  for (var batch = 0; batch < batches; batch++) {
  text32.clear(); text64.clear(); textf32.clear(); textf64.clear();
  chars32 = chars64 = charsf32 = charsf64 = 0;
  sum32 = sum64 = sumf32 = sumf64 = 0;
  for (var i = 0; i < count; i++) {
    text32.add(values32[i].toString());
    text64.add(values64[i].toString());
    bytes.setFloat32(0, scaled[i] / 100000.0, Endian.host);
    textf32.add(bytes.getFloat32(0, Endian.host).toStringAsFixed(5));
    textf64.add((scaled[i] / 100000.0).toStringAsFixed(5));
    chars32 += text32[i].length; chars64 += text64[i].length;
    charsf32 += textf32[i].length; charsf64 += textf64[i].length;
  }
  for (var i = 0; i < count; i++) {
    final p32 = int.parse(text32[i]);
    final p64 = int.parse(text64[i]);
    bytes.setFloat32(0, double.parse(textf32[i]), Endian.host);
    final pf32 = bytes.getFloat32(0, Endian.host);
    final pf64 = double.parse(textf64[i]);
    sum32 += p32; sum64 += p64;
    sumf32 += (pf32 * 100000.0 + 0.5).floor();
    sumf64 += (pf64 * 100000.0 + 0.5).floor();
  }
  }
  stdout.writeln('i32_chars=$chars32 i32_sum=$sum32 i64_chars=$chars64 i64_sum=$sum64 f32_chars=$charsf32 f32_scaled_sum=$sumf32 f64_chars=$charsf64 f64_scaled_sum=$sumf64');
}
