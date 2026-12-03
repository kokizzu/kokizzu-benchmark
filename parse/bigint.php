<?php
const COUNT = 496;
const REPETITIONS = 1000;
const WIDTHS = [128, 256, 512, 1024, 2048];
const PAIR_COUNTS = [256, 128, 64, 32, 16];
const BASE = 1000000000;
const MODULUS = 1000000007;

function big_trim(array $x): array {
    while (count($x) > 0 && $x[count($x) - 1] === 0) array_pop($x);
    return $x;
}
function big_parse(string $text): array {
    $x = [];
    for ($end = strlen($text); $end > 0;) {
        $start = max(0, $end - 9);
        $x[] = (int)substr($text, $start, $end - $start);
        $end = $start;
    }
    return big_trim($x);
}
function big_cmp(array $a, array $b): int {
    if (count($a) !== count($b)) return count($a) < count($b) ? -1 : 1;
    for ($i = count($a) - 1; $i >= 0; $i--) if ($a[$i] !== $b[$i]) return $a[$i] < $b[$i] ? -1 : 1;
    return 0;
}
function big_add_small(array &$x, int $value): void {
    $i = 0;
    while ($value > 0) {
        if ($i >= count($x)) $x[] = 0;
        $current = $x[$i] + $value;
        $x[$i] = $current % BASE;
        $value = intdiv($current, BASE);
        $i++;
    }
}
function big_mul_small(array &$x, int $factor): void {
    if ($factor === 0 || count($x) === 0) { $x = []; return; }
    $carry = 0;
    for ($i = 0; $i < count($x); $i++) {
        $current = $x[$i] * $factor + $carry;
        $x[$i] = $current % BASE;
        $carry = intdiv($current, BASE);
    }
    if ($carry > 0) $x[] = $carry;
}
function big_div_small(array &$x, int $divisor): int {
    $carry = 0;
    for ($i = count($x) - 1; $i >= 0; $i--) {
        $current = $carry * BASE + $x[$i];
        $x[$i] = intdiv($current, $divisor);
        $carry = $current % $divisor;
    }
    $x = big_trim($x);
    return $carry;
}
function big_add(array $a, array $b): array {
    $n = max(count($a), count($b)); $r = []; $carry = 0;
    for ($i = 0; $i < $n; $i++) {
        $current = $carry + ($a[$i] ?? 0) + ($b[$i] ?? 0);
        $r[$i] = $current % BASE; $carry = intdiv($current, BASE);
    }
    if ($carry > 0) $r[] = $carry;
    return $r;
}
function big_sub(array $a, array $b): array {
    $r = []; $borrow = 0;
    for ($i = 0; $i < count($a); $i++) {
        $current = $a[$i] - ($b[$i] ?? 0) - $borrow;
        if ($current < 0) { $current += BASE; $borrow = 1; } else $borrow = 0;
        $r[$i] = $current;
    }
    return big_trim($r);
}
function big_mul(array $a, array $b): array {
    if (count($a) === 0 || count($b) === 0) return [];
    $r = array_fill(0, count($a) + count($b), 0);
    for ($i = 0; $i < count($a); $i++) {
        $carry = 0;
        for ($j = 0; $j < count($b); $j++) {
            $k = $i + $j;
            $current = $r[$k] + $a[$i] * $b[$j] + $carry;
            $r[$k] = $current % BASE; $carry = intdiv($current, BASE);
        }
        $k = $i + count($b);
        while ($carry > 0) {
            $current = $r[$k] + $carry;
            $r[$k] = $current % BASE; $carry = intdiv($current, BASE); $k++;
        }
    }
    return big_trim($r);
}
function big_divmod(array $a, array $b): array {
    if (count($b) === 0) throw new DivisionByZeroError();
    $temp = $a; $bits = [];
    while (count($temp) > 0) $bits[] = big_div_small($temp, 2);
    $q = []; $rem = [];
    for ($i = count($bits) - 1; $i >= 0; $i--) {
        big_mul_small($q, 2); big_mul_small($rem, 2); big_add_small($rem, $bits[$i]);
        if (big_cmp($rem, $b) >= 0) { $rem = big_sub($rem, $b); big_add_small($q, 1); }
    }
    return [$q, $rem];
}
function big_mod(array $x): int {
    $rem = 0;
    for ($i = count($x) - 1; $i >= 0; $i--) $rem = ($rem * BASE + $x[$i]) % MODULUS;
    return $rem;
}

$rows = file('data/bigint.tsv', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
if (count($rows) !== COUNT) throw new RuntimeException('wrong bigint input size');
$pairs = [];
foreach ($rows as $line) {
    $fields = explode("\t", $line);
    if (count($fields) !== 2) throw new RuntimeException('bad bigint row');
    $pairs[] = [big_parse($fields[0]), big_parse($fields[1])];
}
$offset = 0;
foreach (PAIR_COUNTS as $group => $pairCount) {
    $sums = [0, 0, 0, 0];
    for ($repetition = 0; $repetition < REPETITIONS; $repetition++) {
        for ($i = $offset; $i < $offset + $pairCount; $i++) {
            [$a, $b] = $pairs[$i];
            $product = big_mul($a, $b);
            [$quotient, $remainder] = big_divmod($a, $b);
            $sums[0] = ($sums[0] + big_mod(big_add($a, $b))) % MODULUS;
            $sums[1] = ($sums[1] + big_mod($product)) % MODULUS;
            $sums[2] = ($sums[2] + big_mod($quotient)) % MODULUS;
            $sums[3] = ($sums[3] + big_mod($remainder)) % MODULUS;
        }
    }
    echo 'bits=' . WIDTHS[$group] . ' add=' . $sums[0] . ' mul=' . $sums[1] . ' div=' . $sums[2] . ' rem=' . $sums[3] . "\n";
    $offset += $pairCount;
}
