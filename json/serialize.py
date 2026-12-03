from __future__ import print_function

from collections import namedtuple
import io
import json
import sys


RECORDS = 10000
ROUNDS = 100
NestedRecord = namedtuple('NestedRecord', 'enabled label ratio values')
Record = namedtuple('Record', 'active count fraction32 fraction64 id label nested nullable samples tags')


def record_for(seed, index):
    fraction = 2 * (seed % 8) + 1
    nested = NestedRecord(
        bool(seed & 2),
        'nest-{0:04d}-{1:02d}'.format(seed % 9973, index % 31),
        fraction / 64.0,
        [seed % 997, seed // 7 % 997, seed // 73 % 997],
    )
    return Record(
        bool(seed & 1),
        seed % 2000001 - 1000000,
        fraction / 16.0,
        fraction / 32.0,
        seed % 9000000000000000,
        'rec-{0:05d}-{1:02d}'.format(index, seed % 97),
        nested,
        None if seed % 4 == 0 else seed % 65536,
        [seed % 100000, seed // 11 % 100000, seed // 113 % 100000, seed // 997 % 100000],
        ['tag-{0:02d}'.format(seed % 97), 'tag-{0:02d}'.format(index % 31), 'tag-{0:02d}'.format(seed // 17 % 89)],
    )


def record_map(value):
    return {
        'active': value.active,
        'count': value.count,
        'fraction32': value.fraction32,
        'fraction64': value.fraction64,
        'id': value.id,
        'label': value.label,
        'nested': {
            'enabled': value.nested.enabled,
            'label': value.nested.label,
            'ratio': value.nested.ratio,
            'values': value.nested.values,
        },
        'nullable': value.nullable,
        'samples': value.samples,
        'tags': value.tags,
    }


def record_from_map(value):
    nested = value['nested']
    return Record(
        value['active'], value['count'], value['fraction32'], value['fraction64'], value['id'], value['label'],
        NestedRecord(nested['enabled'], nested['label'], nested['ratio'], nested['values']), value['nullable'],
        value['samples'], value['tags'],
    )


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in ('map', 'record'):
        raise ValueError('expected map or record mode')
    mode = sys.argv[1]
    items = []
    with io.open('data/records.tsv', 'r', encoding='utf-8') as source_file:
        for index, line in enumerate(source_file):
            seed_text, expected = line.rstrip('\n').split('\t', 1)
            value = record_for(int(seed_text), index)
            items.append((expected, value, record_map(value)))
    if len(items) != RECORDS:
        raise ValueError('expected {0} fixture rows, got {1}'.format(RECORDS, len(items)))

    json_bytes = 0
    verified = 0
    for unused_round in range(ROUNDS):
        for expected, value, dynamic_map in items:
            json_text = ''
            if mode == 'map':
                source = dynamic_map
                json_text = json.dumps(source, sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
                if json_text != expected:
                    raise ValueError('map serialization mismatch')
                json_bytes += len(json_text.encode('utf-8'))
                verified += 1
                wire = json_text
                json_text = ''
                target = {}
                target = json.loads(wire)
                if target != source:
                    raise ValueError('map deserialization mismatch')
                verified += 1
            else:
                source = value
                json_text = json.dumps(record_map(source), sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
                if json_text != expected:
                    raise ValueError('record serialization mismatch')
                json_bytes += len(json_text.encode('utf-8'))
                verified += 1
                wire = json_text
                json_text = ''
                target = Record(False, 0, 0.0, 0.0, 0, '', NestedRecord(False, '', 0.0, []), None, [], [])
                target = record_from_map(json.loads(wire))
                if target != source:
                    raise ValueError('record deserialization mismatch')
                verified += 1

    operations = len(items) * ROUNDS
    if verified != operations * 2:
        raise ValueError('verification operation count mismatch')
    print('kind={0} records={1} rounds={2} operations={3} json_bytes={4} verified={5}'.format(
        mode, len(items), ROUNDS, operations, json_bytes, verified))


if __name__ == '__main__':
    main()
