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

        for (var index = 1; index < values.Length; index++)
        {
            var value = values[index];
            var low = 0;
            var high = index;
            while (low < high)
            {
                var middle = low + (high - low) / 2;
                if (values[middle] <= value) low = middle + 1;
                else high = middle;
            }
            Array.Copy(values, low, values, low + 1, index - low);
            values[low] = value;
        }

        for (var index = 1; index < values.Length; index++)
            if (values[index] < values[index - 1]) { Console.Write("!"); return; }
    }
}
