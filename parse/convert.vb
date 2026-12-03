Option Strict On

Imports System
Imports System.Globalization
Imports System.IO

Module ConversionBench
    Private Const Count As Integer = 10000
    Private Const Batches As Integer = 16
    Private ReadOnly Invariant As CultureInfo = CultureInfo.InvariantCulture

    Public Function Main() As Integer
        Dim lines = File.ReadAllLines("data/conversions.tsv")
        If lines.Length <> Count Then Throw New InvalidDataException("wrong conversion input size")

        Dim values32(Count - 1) As Integer
        Dim values64(Count - 1) As Long
        Dim scaled(Count - 1) As UInteger
        For i = 0 To Count - 1
            Dim fields = lines(i).Split(ControlChars.Tab)
            If fields.Length <> 3 Then Throw New InvalidDataException("bad conversion row")
            values32(i) = Integer.Parse(fields(0), NumberStyles.Integer, Invariant)
            values64(i) = Long.Parse(fields(1), NumberStyles.Integer, Invariant)
            scaled(i) = UInteger.Parse(fields(2), NumberStyles.Integer, Invariant)
        Next

        Dim text32(Count - 1) As String
        Dim text64(Count - 1) As String
        Dim textf32(Count - 1) As String
        Dim textf64(Count - 1) As String
        Dim chars32 As Long = 0, chars64 As Long = 0, charsf32 As Long = 0, charsf64 As Long = 0
        Dim sum32 As Long = 0, sum64 As Long = 0, sumf32 As Long = 0, sumf64 As Long = 0

        For batch = 0 To Batches - 1
            chars32 = 0 : chars64 = 0 : charsf32 = 0 : charsf64 = 0
            sum32 = 0 : sum64 = 0 : sumf32 = 0 : sumf64 = 0
            For i = 0 To Count - 1
                text32(i) = values32(i).ToString(Invariant)
                text64(i) = values64(i).ToString(Invariant)
                textf32(i) = (CSng(scaled(i)) / 100000.0F).ToString("F5", Invariant)
                textf64(i) = (CDbl(scaled(i)) / 100000.0R).ToString("F5", Invariant)
                chars32 += text32(i).Length
                chars64 += text64(i).Length
                charsf32 += textf32(i).Length
                charsf64 += textf64(i).Length
            Next

            For i = 0 To Count - 1
                Dim parsed32 = Integer.Parse(text32(i), NumberStyles.Integer, Invariant)
                Dim parsed64 = Long.Parse(text64(i), NumberStyles.Integer, Invariant)
                Dim parsedf32 = Single.Parse(textf32(i), NumberStyles.Float, Invariant)
                Dim parsedf64 = Double.Parse(textf64(i), NumberStyles.Float, Invariant)
                sum32 += parsed32
                sum64 += parsed64
                sumf32 += CLng(MathF.Round(parsedf32 * 100000.0F, MidpointRounding.AwayFromZero))
                sumf64 += CLng(Math.Round(parsedf64 * 100000.0R, MidpointRounding.AwayFromZero))
            Next
        Next

        Console.WriteLine(String.Format(Invariant,
            "i32_chars={0} i32_sum={1} i64_chars={2} i64_sum={3} f32_chars={4} f32_scaled_sum={5} f64_chars={6} f64_scaled_sum={7}",
            chars32, sum32, chars64, sum64, charsf32, sumf32, charsf64, sumf64))
        Return 0
    End Function
End Module
