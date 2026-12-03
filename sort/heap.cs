using System;

internal static class Program
{
    private const int N = 10_000_000;

    private static int NextRandom(ref long state)
    {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        return (int)state;
    }

    private static void SiftDown(int[] values, int root, int end)
    {
        while (true)
        {
            var child = root * 2 + 1;
            if (child >= end) return;
            if (child + 1 < end && values[child] < values[child + 1]) child++;
            if (values[root] >= values[child]) return;
            (values[root], values[child]) = (values[child], values[root]);
            root = child;
        }
    }

    private static void Main()
    {
        var values = new int[N];
        long state = 1;
        for (var index = 0; index < values.Length; index++) values[index] = NextRandom(ref state);

        for (var start = values.Length / 2 - 1; start >= 0; start--) SiftDown(values, start, values.Length);
        for (var end = values.Length - 1; end > 0; end--)
        {
            (values[0], values[end]) = (values[end], values[0]);
            SiftDown(values, 0, end);
        }

        for (var index = 1; index < values.Length; index++)
            if (values[index] < values[index - 1]) { Console.Write("!"); return; }
    }
}
