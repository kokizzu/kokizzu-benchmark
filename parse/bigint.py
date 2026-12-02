from __future__ import print_function
import io

COUNT = 1000
BATCHES = 16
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
sums = [0, 0, 0, 0]
for _ in range(BATCHES):
    sums = [0, 0, 0, 0]
    for a, b in pairs:
        values = (a + b, a * b, a // b, a % b)
        for i, value in enumerate(values):
            sums[i] = (sums[i] + value % MOD) % MOD
print('add=%d mul=%d div=%d rem=%d' % tuple(sums))
