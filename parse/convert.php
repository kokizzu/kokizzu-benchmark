<?php
const COUNT = 10000;
const BATCHES = 16;
$values32 = []; $values64 = []; $scaled = [];
foreach (file('data/conversions.tsv', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
    $fields = explode("\t", $line);
    if (count($fields) !== 3) throw new RuntimeException('bad conversion row');
    $values32[] = (int)$fields[0]; $values64[] = (int)$fields[1]; $scaled[] = (int)$fields[2];
}
if (count($values32) !== COUNT) throw new RuntimeException('wrong conversion input size');
$text32 = []; $text64 = []; $textf32 = []; $textf64 = [];
$chars32 = 0; $chars64 = 0; $charsf32 = 0; $charsf64 = 0;
$sum32 = 0; $sum64 = 0; $sumf32 = 0; $sumf64 = 0;
for ($batch = 0; $batch < BATCHES; $batch++) {
    $text32 = []; $text64 = []; $textf32 = []; $textf64 = [];
    $chars32 = 0; $chars64 = 0; $charsf32 = 0; $charsf64 = 0;
    $sum32 = 0; $sum64 = 0; $sumf32 = 0; $sumf64 = 0;
for ($i = 0; $i < COUNT; $i++) {
    $text32[] = (string)$values32[$i]; $text64[] = (string)$values64[$i];
    $f32 = unpack('f', pack('f', $scaled[$i] / 100000.0))[1];
    $textf32[] = sprintf('%.5f', $f32); $textf64[] = sprintf('%.5f', $scaled[$i] / 100000.0);
    $chars32 += strlen($text32[$i]); $chars64 += strlen($text64[$i]);
    $charsf32 += strlen($textf32[$i]); $charsf64 += strlen($textf64[$i]);
}
for ($i = 0; $i < COUNT; $i++) {
    $p32 = (int)$text32[$i]; $p64 = (int)$text64[$i];
    $pf32 = unpack('f', pack('f', (float)$textf32[$i]))[1]; $pf64 = (float)$textf64[$i];
    $sum32 += $p32; $sum64 += $p64;
    $sumf32 += (int)floor($pf32 * 100000.0 + 0.5); $sumf64 += (int)floor($pf64 * 100000.0 + 0.5);
}
}
echo "i32_chars=$chars32 i32_sum=$sum32 i64_chars=$chars64 i64_sum=$sum64 f32_chars=$charsf32 f32_scaled_sum=$sumf32 f64_chars=$charsf64 f64_scaled_sum=$sumf64\n";
