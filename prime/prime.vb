Imports System
Imports System.Collections.Generic

Module Program
    Sub Main()
        Const target As Integer = 24999999
        Dim primes As New List(Of Integer) From {3}
        Dim candidate As Integer = 3
        While True
            candidate += 2
            Dim isPrime As Boolean = True
            For Each prime As Integer In primes
                If prime * prime > candidate Then Exit For
                If candidate Mod prime = 0 Then
                    isPrime = False
                    Exit For
                End If
            Next
            If Not isPrime Then Continue While
            primes.Add(candidate)
            If primes.Count Mod 100000 = 0 Then Console.WriteLine(candidate)
            If candidate > target Then Exit While
        End While
    End Sub
End Module
