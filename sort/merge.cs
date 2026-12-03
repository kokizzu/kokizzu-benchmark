using System;

internal static class Program
{
    private const int N = 10_000_000;

    private static int NextRandom(ref long state)
    {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        return (int)state;
    }

    private static void MergeSort(int[] values, int[] temporary, int low, int high)
    {
        if (high - low < 2) return;
        var middle = low + (high - low) / 2;
        MergeSort(values, temporary, low, middle);
        MergeSort(values, temporary, middle, high);
        var left = low;
        var right = middle;
        var output = low;
        while (left < middle && right < high)
            temporary[output++] = values[left] <= values[right] ? values[left++] : values[right++];
        while (left < middle) temporary[output++] = values[left++];
        while (right < high) temporary[output++] = values[right++];
        Array.Copy(temporary, low, values, low, high - low);
    }

    private static void Main()
    {
        var values = new int[N];
        long state = 1;
        for (var index = 0; index < values.Length; index++) values[index] = NextRandom(ref state);
        MergeSort(values, new int[values.Length], 0, values.Length);

        for (var index = 1; index < values.Length; index++)
            if (values[index] < values[index - 1]) { Console.Write("!"); return; }
    }
}
