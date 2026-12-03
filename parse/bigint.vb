Option Strict On

Imports System
Imports System.Globalization
Imports System.IO
Imports System.Numerics

Module BigIntegerBench
    Private Const Count As Integer = 1000
    Private Const Batches As Integer = 16
    Private ReadOnly Modulus As New BigInteger(1000000007)
    Private ReadOnly Invariant As CultureInfo = CultureInfo.InvariantCulture

    Public Function Main() As Integer
        Dim lines = File.ReadAllLines("data/bigint.tsv")
        If lines.Length <> Count Then Throw New InvalidDataException("wrong bigint input size")
        Dim left(Count - 1) As BigInteger
        Dim right(Count - 1) As BigInteger
        For i = 0 To Count - 1
            Dim fields = lines(i).Split(ControlChars.Tab)
            If fields.Length <> 2 Then Throw New InvalidDataException("bad bigint row")
            left(i) = BigInteger.Parse(fields(0), Invariant)
            right(i) = BigInteger.Parse(fields(1), Invariant)
            If right(i).IsZero Then Throw New InvalidDataException("division by zero input")
        Next

        Dim sums(3) As BigInteger
        For batch = 0 To Batches - 1
            Array.Clear(sums)
            For i = 0 To Count - 1
                sums(0) = BigInteger.Remainder(sums(0) + BigInteger.Remainder(left(i) + right(i), Modulus), Modulus)
                sums(1) = BigInteger.Remainder(sums(1) + BigInteger.Remainder(left(i) * right(i), Modulus), Modulus)
                sums(2) = BigInteger.Remainder(sums(2) + BigInteger.Remainder(BigInteger.Divide(left(i), right(i)), Modulus), Modulus)
                sums(3) = BigInteger.Remainder(sums(3) + BigInteger.Remainder(BigInteger.Remainder(left(i), right(i)), Modulus), Modulus)
            Next
        Next

        Console.WriteLine(String.Format(Invariant, "add={0} mul={1} div={2} rem={3}",
            sums(0).ToString(Invariant), sums(1).ToString(Invariant), sums(2).ToString(Invariant), sums(3).ToString(Invariant)))
        Return 0
    End Function
End Module
