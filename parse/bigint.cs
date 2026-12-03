using System;
using System.Globalization;
using System.IO;
using System.Numerics;

internal static class BigIntegerBench
{
    private const int Count = 1_000;
    private const int Batches = 16;
    private static readonly BigInteger Modulus = new(1_000_000_007);
    private static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;

    private static int Main()
    {
        var lines = File.ReadAllLines("data/bigint.tsv");
        if (lines.Length != Count) throw new InvalidDataException("wrong bigint input size");
        var left = new BigInteger[Count];
        var right = new BigInteger[Count];
        for (var i = 0; i < Count; i++)
        {
            var fields = lines[i].Split('\t');
            if (fields.Length != 2) throw new InvalidDataException("bad bigint row");
            left[i] = BigInteger.Parse(fields[0], Invariant);
            right[i] = BigInteger.Parse(fields[1], Invariant);
            if (right[i].IsZero) throw new InvalidDataException("division by zero input");
        }

        var sums = new BigInteger[4];
        for (var batch = 0; batch < Batches; batch++)
        {
            Array.Clear(sums);
            for (var i = 0; i < Count; i++)
            {
                sums[0] = (sums[0] + (left[i] + right[i]) % Modulus) % Modulus;
                sums[1] = (sums[1] + (left[i] * right[i]) % Modulus) % Modulus;
                sums[2] = (sums[2] + (left[i] / right[i]) % Modulus) % Modulus;
                sums[3] = (sums[3] + (left[i] % right[i]) % Modulus) % Modulus;
            }
        }

        Console.WriteLine(FormattableString.Invariant(
            $"add={sums[0]} mul={sums[1]} div={sums[2]} rem={sums[3]}"));
        return 0;
    }
}
