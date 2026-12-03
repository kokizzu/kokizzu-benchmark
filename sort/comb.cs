using System;

internal static class Program
{
    private const int N = 10_000_000;

    private static int NextRandom(ref long state)
    {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        return (int)state;
    }

    private static int NewGap(int gap)
    {
        gap = (int)(gap / 1.3);
        if (gap == 9 || gap == 10) return 11;
        return gap < 1 ? 1 : gap;
    }

    private static void Main()
    {
        var values = new int[N];
        long state = 1;
        for (var index = 0; index < values.Length; index++) values[index] = NextRandom(ref state);

        var gap = values.Length;
        bool swapped;
        do
        {
            swapped = false;
            gap = NewGap(gap);
            for (var index = 0; index < values.Length - gap; index++)
            {
                if (values[index] <= values[index + gap]) continue;
                (values[index], values[index + gap]) = (values[index + gap], values[index]);
                swapped = true;
            }
        } while (gap > 1 || swapped);

        for (var index = 1; index < values.Length; index++)
            if (values[index] < values[index - 1]) { Console.Write("!"); return; }
    }
}
