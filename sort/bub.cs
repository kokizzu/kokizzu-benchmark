using System;

internal static class Program
{
    private const int N = 200_000;

    private static int NextRandom(ref long state)
    {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        return (int)state;
    }

    private static void Main()
    {
        var values = new int[N];
        long state = 1;
        for (var index = 0; index < values.Length; index++) values[index] = NextRandom(ref state);

        for (var end = values.Length - 1; end > 0; end--)
            for (var index = 0; index < end; index++)
                if (values[index] > values[index + 1])
                    (values[index], values[index + 1]) = (values[index + 1], values[index]);

        for (var index = 1; index < values.Length; index++)
            if (values[index] < values[index - 1]) { Console.Write("!"); return; }
    }
}
