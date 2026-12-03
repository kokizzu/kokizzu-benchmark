<?php
declare(strict_types=1);

const RECORDS = 10000;
const ROUNDS = 100;

final class NestedRecord implements JsonSerializable
{
    public function __construct(
        public bool $enabled,
        public string $label,
        public float $ratio,
        public array $values,
    ) {}

    public function jsonSerialize(): array
    {
        return ['enabled' => $this->enabled, 'label' => $this->label, 'ratio' => $this->ratio, 'values' => $this->values];
    }
}

final class RecordValue implements JsonSerializable
{
    public function __construct(
        public bool $active,
        public int $count,
        public float $fraction32,
        public float $fraction64,
        public int $id,
        public string $label,
        public NestedRecord $nested,
        public ?int $nullable,
        public array $samples,
        public array $tags,
    ) {}

    public static function empty(): self
    {
        return new self(false, 0, 0.0, 0.0, 0, '', new NestedRecord(false, '', 0.0, []), null, [], []);
    }

    public static function fromMap(array $value): self
    {
        $nested = $value['nested'];
        return new self(
            $value['active'], $value['count'], $value['fraction32'], $value['fraction64'], $value['id'], $value['label'],
            new NestedRecord($nested['enabled'], $nested['label'], $nested['ratio'], $nested['values']),
            $value['nullable'], $value['samples'], $value['tags'],
        );
    }

    public function jsonSerialize(): array
    {
        return [
            'active' => $this->active,
            'count' => $this->count,
            'fraction32' => $this->fraction32,
            'fraction64' => $this->fraction64,
            'id' => $this->id,
            'label' => $this->label,
            'nested' => $this->nested,
            'nullable' => $this->nullable,
            'samples' => $this->samples,
            'tags' => $this->tags,
        ];
    }
}

$mode = $argv[1] ?? '';
if (!in_array($mode, ['map', 'record'], true)) throw new RuntimeException('expected map or record mode');
$items = [];
foreach (file('data/records.tsv', FILE_IGNORE_NEW_LINES) as $line) {
    $tab = strpos($line, "\t");
    if ($tab === false) throw new RuntimeException('invalid JSON fixture row');
    $expected = substr($line, $tab + 1);
    $map = json_decode($expected, true, 512, JSON_THROW_ON_ERROR);
    $items[] = [$expected, $map, RecordValue::fromMap($map)];
}
if (count($items) !== RECORDS) throw new RuntimeException('wrong JSON fixture row count');

$jsonBytes = 0;
$verified = 0;
for ($round = 0; $round < ROUNDS; ++$round) {
    foreach ($items as [$expected, $dynamicMap, $value]) {
        $jsonText = '';
        if ($mode === 'map') {
            $source = $dynamicMap;
            $jsonText = json_encode($source, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
            if ($jsonText !== $expected) throw new RuntimeException('map serialization mismatch');
            $jsonBytes += strlen($jsonText);
            ++$verified;
            $wire = $jsonText;
            $jsonText = '';
            $target = [];
            $target = json_decode($wire, true, 512, JSON_THROW_ON_ERROR);
            if ($target !== $source) throw new RuntimeException('map deserialization mismatch');
            ++$verified;
        } else {
            $source = $value;
            $jsonText = json_encode($source, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
            if ($jsonText !== $expected) throw new RuntimeException('record serialization mismatch');
            $jsonBytes += strlen($jsonText);
            ++$verified;
            $wire = $jsonText;
            $jsonText = '';
            $target = RecordValue::empty();
            $target = RecordValue::fromMap(json_decode($wire, true, 512, JSON_THROW_ON_ERROR));
            if ($target != $source) throw new RuntimeException('record deserialization mismatch');
            ++$verified;
        }
    }
}
$operations = count($items) * ROUNDS;
if ($verified !== $operations * 2) throw new RuntimeException('verification operation count mismatch');
printf("kind=%s records=%d rounds=%d operations=%d json_bytes=%d verified=%d\n", $mode, count($items), ROUNDS, $operations, $jsonBytes, $verified);
