using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

sealed class NestedRecord
{
    [JsonPropertyName("enabled"), JsonPropertyOrder(0)] public bool Enabled { get; set; }
    [JsonPropertyName("label"), JsonPropertyOrder(1)] public string Label { get; set; } = "";
    [JsonPropertyName("ratio"), JsonPropertyOrder(2)] public double Ratio { get; set; }
    [JsonPropertyName("values"), JsonPropertyOrder(3)] public int[] Values { get; set; } = [];
}

sealed class Record
{
    [JsonPropertyName("active"), JsonPropertyOrder(0)] public bool Active { get; set; }
    [JsonPropertyName("count"), JsonPropertyOrder(1)] public int Count { get; set; }
    [JsonPropertyName("fraction32"), JsonPropertyOrder(2)] public float Fraction32 { get; set; }
    [JsonPropertyName("fraction64"), JsonPropertyOrder(3)] public double Fraction64 { get; set; }
    [JsonPropertyName("id"), JsonPropertyOrder(4)] public long Id { get; set; }
    [JsonPropertyName("label"), JsonPropertyOrder(5)] public string Label { get; set; } = "";
    [JsonPropertyName("nested"), JsonPropertyOrder(6)] public NestedRecord Nested { get; set; } = new();
    [JsonPropertyName("nullable"), JsonPropertyOrder(7)] public int? Nullable { get; set; }
    [JsonPropertyName("samples"), JsonPropertyOrder(8)] public long[] Samples { get; set; } = [];
    [JsonPropertyName("tags"), JsonPropertyOrder(9)] public string[] Tags { get; set; } = [];
}

readonly record struct Input(ulong Seed, string Expected, Record Value, Dictionary<string, object> Map);

static class JsonBench
{
    const int RecordCount = 10_000;
    const int Rounds = 100;
    static readonly JsonSerializerOptions Options = new() { WriteIndented = false };

    static int Main(string[] args)
    {
        if (args.Length != 1 || args[0] is not ("map" or "record")) throw new ArgumentException("expected map or record mode");
        var mode = args[0];
        var inputs = ReadInputs();
        if (inputs.Length != RecordCount) throw new InvalidDataException($"expected {RecordCount} fixture rows, got {inputs.Length}");
        long jsonBytes = 0;
        long verified = 0;
        foreach (var _ in Enumerable.Range(0, Rounds))
        foreach (var item in inputs)
        {
            string jsonText = string.Empty;
            if (mode == "map")
            {
                var source = item.Map;
                jsonText = JsonSerializer.Serialize(source, Options);
                if (!StringComparer.Ordinal.Equals(jsonText, item.Expected)) throw new InvalidDataException("map serialization mismatch");
                jsonBytes += Encoding.UTF8.GetByteCount(jsonText);
                verified++;
                var wire = jsonText;
                jsonText = string.Empty;
                Dictionary<string, object> target = new();
                target = ToMap(JsonSerializer.Deserialize<JsonElement>(wire));
                if (!DeepEqual(source, target)) throw new InvalidDataException("map deserialization mismatch");
                verified++;
            }
            else
            {
                var source = item.Value;
                jsonText = JsonSerializer.Serialize(source, Options);
                if (!StringComparer.Ordinal.Equals(jsonText, item.Expected)) throw new InvalidDataException("record serialization mismatch");
                jsonBytes += Encoding.UTF8.GetByteCount(jsonText);
                verified++;
                var wire = jsonText;
                jsonText = string.Empty;
                Record target = new();
                target = JsonSerializer.Deserialize<Record>(wire, Options) ?? throw new InvalidDataException("record decode returned null");
                if (!RecordEqual(source, target)) throw new InvalidDataException("record deserialization mismatch");
                verified++;
            }
        }
        var operations = (long)inputs.Length * Rounds;
        if (verified != operations * 2) throw new InvalidDataException("verification operation count mismatch");
        Console.WriteLine($"kind={mode} records={inputs.Length} rounds={Rounds} operations={operations} json_bytes={jsonBytes} verified={verified}");
        return 0;
    }

    static Input[] ReadInputs()
    {
        var items = new List<Input>(RecordCount);
        var index = 0;
        foreach (var line in File.ReadLines("data/records.tsv"))
        {
            var tab = line.IndexOf('\t');
            if (tab < 0) throw new InvalidDataException("invalid JSON fixture row");
            var seed = ulong.Parse(line.AsSpan(0, tab), CultureInfo.InvariantCulture);
            var expected = line[(tab + 1)..];
            var value = RecordFor(seed, index++);
            items.Add(new Input(seed, expected, value, MapFor(value)));
        }
        return items.ToArray();
    }

    static Record RecordFor(ulong seed, int index)
    {
        var fraction = (double)(2 * (seed % 8) + 1);
        return new Record
        {
            Active = (seed & 1) != 0,
            Count = (int)(seed % 2_000_001) - 1_000_000,
            Fraction32 = (float)(fraction / 16),
            Fraction64 = fraction / 32,
            Id = (long)(seed % 9_000_000_000_000_000),
            Label = $"rec-{index:D5}-{seed % 97:D2}",
            Nested = new NestedRecord
            {
                Enabled = (seed & 2) != 0,
                Label = $"nest-{seed % 9_973:D4}-{index % 31:D2}",
                Ratio = fraction / 64,
                Values = [(int)(seed % 997), (int)(seed / 7 % 997), (int)(seed / 73 % 997)],
            },
            Nullable = seed % 4 == 0 ? null : (int)(seed % 65_536),
            Samples = [(long)(seed % 100_000), (long)(seed / 11 % 100_000), (long)(seed / 113 % 100_000), (long)(seed / 997 % 100_000)],
            Tags = [$"tag-{seed % 97:D2}", $"tag-{index % 31:D2}", $"tag-{seed / 17 % 89:D2}"],
        };
    }

    static Dictionary<string, object> MapFor(Record value) => new()
    {
        ["active"] = value.Active,
        ["count"] = (long)value.Count,
        ["fraction32"] = (double)value.Fraction32,
        ["fraction64"] = value.Fraction64,
        ["id"] = value.Id,
        ["label"] = value.Label,
        ["nested"] = new Dictionary<string, object>
        {
            ["enabled"] = value.Nested.Enabled,
            ["label"] = value.Nested.Label,
            ["ratio"] = value.Nested.Ratio,
            ["values"] = value.Nested.Values.Select(x => (object)(long)x).ToList(),
        },
        ["nullable"] = value.Nullable is null ? null : (long)value.Nullable.Value,
        ["samples"] = value.Samples.Cast<object>().ToList(),
        ["tags"] = value.Tags.Cast<object>().ToList(),
    };

    static Dictionary<string, object> ToMap(JsonElement value)
    {
        var result = new Dictionary<string, object>(StringComparer.Ordinal);
        foreach (var property in value.EnumerateObject()) result[property.Name] = ToDynamic(property.Value);
        return result;
    }

    static object ToDynamic(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.Object => ToMap(value),
        JsonValueKind.Array => value.EnumerateArray().Select(ToDynamic).ToList(),
        JsonValueKind.String => value.GetString(),
        JsonValueKind.Number => NumberToDynamic(value),
        JsonValueKind.True => true,
        JsonValueKind.False => false,
        JsonValueKind.Null => null,
        _ => throw new InvalidDataException("unsupported JSON token"),
    };

    static object NumberToDynamic(JsonElement value)
    {
        if (value.TryGetInt64(out var integer)) return integer;
        return value.GetDouble();
    }

    static bool DeepEqual(object left, object right)
    {
        if (left is Dictionary<string, object> leftMap && right is Dictionary<string, object> rightMap)
            return leftMap.Count == rightMap.Count && leftMap.All(pair => rightMap.TryGetValue(pair.Key, out var value) && DeepEqual(pair.Value, value));
        if (left is IList<object> leftList && right is IList<object> rightList)
            return leftList.Count == rightList.Count && leftList.Zip(rightList).All(pair => DeepEqual(pair.First, pair.Second));
        return Equals(left, right);
    }

    static bool RecordEqual(Record a, Record b) => a.Active == b.Active && a.Count == b.Count && a.Fraction32 == b.Fraction32 &&
        a.Fraction64 == b.Fraction64 && a.Id == b.Id && a.Label == b.Label && a.Nullable == b.Nullable &&
        a.Nested.Enabled == b.Nested.Enabled && a.Nested.Label == b.Nested.Label && a.Nested.Ratio == b.Nested.Ratio &&
        a.Nested.Values.SequenceEqual(b.Nested.Values) && a.Samples.SequenceEqual(b.Samples) && a.Tags.SequenceEqual(b.Tags);
}
