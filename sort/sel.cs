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

        for (var index = 0; index < values.Length - 1; index++)
        {
            var best = index;
            for (var candidate = index + 1; candidate < values.Length; candidate++)
                if (values[best] > values[candidate]) best = candidate;
            if (best != index) (values[index], values[best]) = (values[best], values[index]);
        }

        for (var index = 1; index < values.Length; index++)
            if (values[index] < values[index - 1]) { Console.Write("!"); return; }
    }
}
