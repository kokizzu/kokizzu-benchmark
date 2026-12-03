Imports System
Imports System.Collections.Generic

Module Program
    Sub Main()
        Const target As Integer = 199999999
        Const segmentOdds As Integer = 32768
        Const ceiling As Integer = target + segmentOdds * 2
        Dim basePrimes As New List(Of Integer) From {3}
        Dim candidate As Integer = 5
        While candidate * candidate <= ceiling
            Dim isPrime As Boolean = True
            For Each prime As Integer In basePrimes
                If prime * prime > candidate Then Exit For
                If candidate Mod prime = 0 Then
                    isPrime = False
                    Exit For
                End If
            Next
            If isPrime Then basePrimes.Add(candidate)
            candidate += 2
        End While

        Dim composite(segmentOdds - 1) As Boolean
        Dim segmentLow As Integer = 3
        Dim primeCount As Integer = 0
        While True
            Dim segmentHigh As Integer = segmentLow + (segmentOdds - 1) * 2
            If segmentHigh > ceiling Then segmentHigh = ceiling
            Dim candidateCount As Integer = (segmentHigh - segmentLow) \ 2 + 1
            Array.Clear(composite, 0, candidateCount)
            For Each prime As Integer In basePrimes
                Dim square As Integer = prime * prime
                If square > segmentHigh Then Exit For
                Dim first As Integer = ((segmentLow + prime - 1) \ prime) * prime
                If first < square Then first = square
                If first Mod 2 = 0 Then first += prime
                Dim index As Integer = (first - segmentLow) \ 2
                While index < candidateCount
                    composite(index) = True
                    index += prime
                End While
            Next
            For index As Integer = 0 To candidateCount - 1
                If composite(index) Then Continue For
                Dim prime As Integer = segmentLow + index * 2
                primeCount += 1
                If primeCount Mod 100000 = 0 Then Console.WriteLine(prime)
                If prime > target Then Return
            Next
            segmentLow = segmentHigh + 2
        End While
    End Sub
End Module
