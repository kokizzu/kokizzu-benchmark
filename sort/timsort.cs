using System;
using System.Collections.Generic;

internal static class Program
{
    private const int N = 10_000_000;

    private readonly struct Run
    {
        public Run(int start, int length) { Start = start; Length = length; }
        public int Start { get; }
        public int Length { get; }
    }

    private static int NextRandom(ref long state)
    {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        return (int)state;
    }

    private static int MinRunLength(int length)
    {
        var remainder = 0;
        while (length >= 64)
        {
            remainder |= length & 1;
            length >>= 1;
        }
        return length + remainder;
    }

    private static int CountRunAndMakeAscending(int[] values, int start)
    {
        if (start + 1 == values.Length) return 1;
        var end = start + 2;
        if (values[start + 1] < values[start])
        {
            while (end < values.Length && values[end] < values[end - 1]) end++;
            Array.Reverse(values, start, end - start);
        }
        else
        {
            while (end < values.Length && values[end] >= values[end - 1]) end++;
        }
        return end - start;
    }

    private static void BinaryInsertionSort(int[] values, int low, int high, int start)
    {
        if (start == low) start++;
        for (; start < high; start++)
        {
            var pivot = values[start];
            var left = low;
            var right = start;
            while (left < right)
            {
                var middle = left + (right - left) / 2;
                if (pivot < values[middle]) right = middle;
                else left = middle + 1;
            }
            Array.Copy(values, left, values, left + 1, start - left);
            values[left] = pivot;
        }
    }

    private static void MergeAt(int[] values, int[] temporary, List<Run> runs, int at)
    {
        var start = runs[at].Start;
        var leftLength = runs[at].Length;
        var rightLength = runs[at + 1].Length;
        var rightStart = start + leftLength;
        if (values[rightStart - 1] <= values[rightStart])
        {
            runs[at] = new Run(start, leftLength + rightLength);
            runs.RemoveAt(at + 1);
            return;
        }

        Array.Copy(values, start, temporary, 0, leftLength);
        var left = 0;
        var right = rightStart;
        var end = rightStart + rightLength;
        var output = start;
        while (left < leftLength && right < end)
        {
            if (temporary[left] <= values[right]) values[output++] = temporary[left++];
            else values[output++] = values[right++];
        }
        while (left < leftLength) values[output++] = temporary[left++];
        runs[at] = new Run(start, leftLength + rightLength);
        runs.RemoveAt(at + 1);
    }

    private static void MergeCollapse(int[] values, int[] temporary, List<Run> runs)
    {
        while (runs.Count > 1)
        {
            var index = runs.Count - 2;
            var mustMerge = (index > 0 && runs[index - 1].Length <= runs[index].Length + runs[index + 1].Length) ||
                            (index > 1 && runs[index - 2].Length <= runs[index - 1].Length + runs[index].Length);
            if (mustMerge)
            {
                if (index > 0 && runs[index - 1].Length < runs[index + 1].Length) index--;
                MergeAt(values, temporary, runs, index);
            }
            else if (runs[index].Length <= runs[index + 1].Length) MergeAt(values, temporary, runs, index);
            else break;
        }
    }

    private static void TimSort(int[] values)
    {
        if (values.Length < 2) return;
        var temporary = new int[values.Length];
        var runs = new List<Run>(64);
        var minRun = MinRunLength(values.Length);
        var start = 0;
        while (start < values.Length)
        {
            var runLength = CountRunAndMakeAscending(values, start);
            var forcedLength = Math.Min(minRun, values.Length - start);
            if (runLength < forcedLength)
            {
                BinaryInsertionSort(values, start, start + forcedLength, start + runLength);
                runLength = forcedLength;
            }
            runs.Add(new Run(start, runLength));
            MergeCollapse(values, temporary, runs);
            start += runLength;
        }

        while (runs.Count > 1)
        {
            var index = runs.Count - 2;
            if (index > 0 && runs[index - 1].Length < runs[index + 1].Length) index--;
            MergeAt(values, temporary, runs, index);
        }
    }

    private static void Main()
    {
        var values = new int[N];
        long state = 1;
        for (var index = 0; index < values.Length; index++) values[index] = NextRandom(ref state);
        TimSort(values);

        for (var index = 1; index < values.Length; index++)
            if (values[index] < values[index - 1]) { Console.Write("!"); return; }
    }
}
