using System;
using System.Globalization;
using System.IO;
using System.Numerics;

internal static class BigIntegerBench
{
    private const int Count = 496;
    private const int Repetitions = 1000;
    private static readonly int[] Widths = { 128, 256, 512, 1024, 2048 };
    private static readonly int[] PairCounts = { 256, 128, 64, 32, 16 };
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

        var sums = new BigInteger[5, 4];
        var offset = 0;
        for (var group = 0; group < Widths.Length; group++)
        {
            for (var repetition = 0; repetition < Repetitions; repetition++)
            {
                for (var i = offset; i < offset + PairCounts[group]; i++)
                {
                    sums[group, 0] = (sums[group, 0] + (left[i] + right[i]) % Modulus) % Modulus;
                    sums[group, 1] = (sums[group, 1] + (left[i] * right[i]) % Modulus) % Modulus;
                    sums[group, 2] = (sums[group, 2] + (left[i] / right[i]) % Modulus) % Modulus;
                    sums[group, 3] = (sums[group, 3] + (left[i] % right[i]) % Modulus) % Modulus;
                }
            }
            offset += PairCounts[group];
        }

        for (var group = 0; group < Widths.Length; group++)
            Console.WriteLine(FormattableString.Invariant(
                $"bits={Widths[group]} add={sums[group, 0]} mul={sums[group, 1]} div={sums[group, 2]} rem={sums[group, 3]}"));
        return 0;
    }
}
