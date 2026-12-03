using System;

internal static class Program
{
    private const int N = 10_000_000;

    private static int NextRandom(ref long state)
    {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        return (int)state;
    }

    private static void SortPhase(int[] values, int gap)
    {
        for (var index = gap; index < values.Length; index++)
        {
            var value = values[index];
            var insertAt = index;
            while (insertAt >= gap && values[insertAt - gap] > value)
            {
                values[insertAt] = values[insertAt - gap];
                insertAt -= gap;
            }
            values[insertAt] = value;
        }
    }

    private static void Main()
    {
        var values = new int[N];
        long state = 1;
        for (var index = 0; index < values.Length; index++) values[index] = NextRandom(ref state);

        for (var gap = values.Length / 2; gap > 701; gap /= 2) SortPhase(values, gap);
        SortPhase(values, 701);
        SortPhase(values, 301);
        SortPhase(values, 132);
        SortPhase(values, 57);
        SortPhase(values, 23);
        SortPhase(values, 10);
        SortPhase(values, 4);
        SortPhase(values, 1);

        for (var index = 1; index < values.Length; index++)
            if (values[index] < values[index - 1]) { Console.Write("!"); return; }
    }
}
