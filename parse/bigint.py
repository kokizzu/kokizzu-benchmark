from __future__ import print_function
import io

COUNT = 496
REPETITIONS = 1000
WIDTHS = [128, 256, 512, 1024, 2048]
PAIR_COUNTS = [256, 128, 64, 32, 16]
MOD = 1000000007
try:
    bigint = long
except NameError:
    bigint = int

with io.open('data/bigint.tsv', 'r', encoding='ascii') as stream:
    rows = stream.read().splitlines()
if len(rows) != COUNT:
    raise ValueError('wrong bigint input size')
pairs = []
for row in rows:
    fields = row.split('\t')
    if len(fields) != 2:
        raise ValueError('bad bigint row')
    pairs.append((bigint(fields[0]), bigint(fields[1])))
sum_groups = [[0, 0, 0, 0] for _ in WIDTHS]
offset = 0
for group, pair_count in enumerate(PAIR_COUNTS):
    for repetition in range(REPETITIONS):
        for a, b in pairs[offset:offset + pair_count]:
            values = (a + b, a * b, a // b, a % b)
            for i, value in enumerate(values):
                sum_groups[group][i] = (sum_groups[group][i] + value % MOD) % MOD
    offset += pair_count
for group, width in enumerate(WIDTHS):
    print('bits=%d add=%d mul=%d div=%d rem=%d' % ((width,) + tuple(sum_groups[group])))
