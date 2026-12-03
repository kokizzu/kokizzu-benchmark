using System;
using System.Globalization;
using System.IO;

internal static class ConversionBench
{
    private const int Count = 10_000;
    private const int Batches = 16;
    private static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;

    private static int Main()
    {
        var lines = File.ReadAllLines("data/conversions.tsv");
        if (lines.Length != Count) throw new InvalidDataException("wrong conversion input size");

        var values32 = new int[Count];
        var values64 = new long[Count];
        var scaled = new uint[Count];
        for (var i = 0; i < Count; i++)
        {
            var fields = lines[i].Split('\t');
            if (fields.Length != 3) throw new InvalidDataException("bad conversion row");
            values32[i] = int.Parse(fields[0], NumberStyles.Integer, Invariant);
            values64[i] = long.Parse(fields[1], NumberStyles.Integer, Invariant);
            scaled[i] = uint.Parse(fields[2], NumberStyles.Integer, Invariant);
        }

        var text32 = new string[Count];
        var text64 = new string[Count];
        var textf32 = new string[Count];
        var textf64 = new string[Count];
        long chars32 = 0, chars64 = 0, charsf32 = 0, charsf64 = 0;
        long sum32 = 0, sum64 = 0, sumf32 = 0, sumf64 = 0;

        for (var batch = 0; batch < Batches; batch++)
        {
            chars32 = chars64 = charsf32 = charsf64 = 0;
            sum32 = sum64 = sumf32 = sumf64 = 0;
            for (var i = 0; i < Count; i++)
            {
                text32[i] = values32[i].ToString(Invariant);
                text64[i] = values64[i].ToString(Invariant);
                textf32[i] = ((float)scaled[i] / 100_000f).ToString("F5", Invariant);
                textf64[i] = ((double)scaled[i] / 100_000d).ToString("F5", Invariant);
                chars32 += text32[i].Length;
                chars64 += text64[i].Length;
                charsf32 += textf32[i].Length;
                charsf64 += textf64[i].Length;
            }

            for (var i = 0; i < Count; i++)
            {
                var parsed32 = int.Parse(text32[i], NumberStyles.Integer, Invariant);
                var parsed64 = long.Parse(text64[i], NumberStyles.Integer, Invariant);
                var parsedf32 = float.Parse(textf32[i], NumberStyles.Float, Invariant);
                var parsedf64 = double.Parse(textf64[i], NumberStyles.Float, Invariant);
                sum32 += parsed32;
                sum64 += parsed64;
                sumf32 += (long)MathF.Round(parsedf32 * 100_000f, MidpointRounding.AwayFromZero);
                sumf64 += (long)Math.Round(parsedf64 * 100_000d, MidpointRounding.AwayFromZero);
            }
        }

        Console.WriteLine(FormattableString.Invariant(
            $"i32_chars={chars32} i32_sum={sum32} i64_chars={chars64} i64_sum={sum64} f32_chars={charsf32} f32_scaled_sum={sumf32} f64_chars={charsf64} f64_scaled_sum={sumf64}"));
        return 0;
    }
}
