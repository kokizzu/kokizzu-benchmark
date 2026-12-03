Option Strict On

Imports System
Imports System.Collections
Imports System.Collections.Generic
Imports System.Globalization
Imports System.IO
Imports System.Linq
Imports System.Text
Imports System.Text.Json
Imports System.Text.Json.Serialization

Public NotInheritable Class NestedRecord
    <JsonPropertyName("enabled"), JsonPropertyOrder(0)>
    Public Property Enabled As Boolean
    <JsonPropertyName("label"), JsonPropertyOrder(1)>
    Public Property Label As String = ""
    <JsonPropertyName("ratio"), JsonPropertyOrder(2)>
    Public Property Ratio As Double
    <JsonPropertyName("values"), JsonPropertyOrder(3)>
    Public Property Values As Integer() = Array.Empty(Of Integer)()
End Class

Public NotInheritable Class RecordValue
    <JsonPropertyName("active"), JsonPropertyOrder(0)>
    Public Property Active As Boolean
    <JsonPropertyName("count"), JsonPropertyOrder(1)>
    Public Property Count As Integer
    <JsonPropertyName("fraction32"), JsonPropertyOrder(2)>
    Public Property Fraction32 As Single
    <JsonPropertyName("fraction64"), JsonPropertyOrder(3)>
    Public Property Fraction64 As Double
    <JsonPropertyName("id"), JsonPropertyOrder(4)>
    Public Property Id As Long
    <JsonPropertyName("label"), JsonPropertyOrder(5)>
    Public Property Label As String = ""
    <JsonPropertyName("nested"), JsonPropertyOrder(6)>
    Public Property Nested As NestedRecord = New NestedRecord()
    <JsonPropertyName("nullable"), JsonPropertyOrder(7)>
    Public Property NullableValue As Integer?
    <JsonPropertyName("samples"), JsonPropertyOrder(8)>
    Public Property Samples As Long() = Array.Empty(Of Long)()
    <JsonPropertyName("tags"), JsonPropertyOrder(9)>
    Public Property Tags As String() = Array.Empty(Of String)()
End Class

Public NotInheritable Class JsonInput
    Public Property Expected As String = ""
    Public Property Value As RecordValue = New RecordValue()
    Public Property Map As Dictionary(Of String, Object) = New Dictionary(Of String, Object)(StringComparer.Ordinal)
End Class

Public Module JsonBench
    Private Const RecordCount As Integer = 10000
    Private Const Rounds As Integer = 100
    Private ReadOnly JsonOptions As New JsonSerializerOptions With {.WriteIndented = False}

    Public Function Main(args As String()) As Integer
        If args.Length <> 1 OrElse (args(0) <> "map" AndAlso args(0) <> "record") Then Throw New ArgumentException("expected map or record mode")
        Dim mode = args(0)
        Dim inputs = ReadInputs()
        If inputs.Length <> RecordCount Then Throw New InvalidDataException($"expected {RecordCount} fixture rows, got {inputs.Length}")
        Dim jsonBytes As Long = 0
        Dim verified As Long = 0
        For Each unused In Enumerable.Range(0, Rounds)
            For Each item In inputs
                Dim jsonText As String = String.Empty
                If mode = "map" Then
                    Dim source = item.Map
                    jsonText = JsonSerializer.Serialize(source, JsonOptions)
                    If Not String.Equals(jsonText, item.Expected, StringComparison.Ordinal) Then Throw New InvalidDataException("map serialization mismatch")
                    jsonBytes += Encoding.UTF8.GetByteCount(jsonText)
                    verified += 1
                    Dim wire = jsonText
                    jsonText = String.Empty
                    Dim target As New Dictionary(Of String, Object)(StringComparer.Ordinal)
                    target = ToMap(JsonSerializer.Deserialize(Of JsonElement)(wire))
                    If Not DeepEqual(source, target) Then Throw New InvalidDataException("map deserialization mismatch")
                    verified += 1
                Else
                    Dim source = item.Value
                    jsonText = JsonSerializer.Serialize(source, JsonOptions)
                    If Not String.Equals(jsonText, item.Expected, StringComparison.Ordinal) Then Throw New InvalidDataException("record serialization mismatch")
                    jsonBytes += Encoding.UTF8.GetByteCount(jsonText)
                    verified += 1
                    Dim wire = jsonText
                    jsonText = String.Empty
                    Dim target As New RecordValue()
                    target = JsonSerializer.Deserialize(Of RecordValue)(wire, JsonOptions)
                    If target Is Nothing OrElse Not RecordEqual(source, target) Then Throw New InvalidDataException("record deserialization mismatch")
                    verified += 1
                End If
            Next
        Next
        Dim operations = CLng(inputs.Length) * Rounds
        If verified <> operations * 2 Then Throw New InvalidDataException("verification operation count mismatch")
        Console.WriteLine($"kind={mode} records={inputs.Length} rounds={Rounds} operations={operations} json_bytes={jsonBytes} verified={verified}")
        Return 0
    End Function

    Private Function ReadInputs() As JsonInput()
        Dim items As New List(Of JsonInput)(RecordCount)
        Dim index = 0
        For Each line In File.ReadLines("data/records.tsv")
            Dim tab = line.IndexOf(ControlChars.Tab)
            If tab < 0 Then Throw New InvalidDataException("invalid JSON fixture row")
            Dim seed = ULong.Parse(line.AsSpan(0, tab), CultureInfo.InvariantCulture)
            Dim expected = line.Substring(tab + 1)
            Dim value = RecordFor(seed, index)
            items.Add(New JsonInput With {.Expected = expected, .Value = value, .Map = MapFor(value)})
            index += 1
        Next
        Return items.ToArray()
    End Function

    Private Function RecordFor(seed As ULong, index As Integer) As RecordValue
        Dim fraction As Double = CDbl(2UL * (seed Mod 8UL) + 1UL)
        Dim nullableValue As Integer? = Nothing
        If seed Mod 4UL <> 0UL Then nullableValue = CInt(seed Mod 65536UL)
        Return New RecordValue With {
            .Active = (seed And 1UL) <> 0UL,
            .Count = CInt(seed Mod 2000001UL) - 1000000,
            .Fraction32 = CSng(fraction / 16.0),
            .Fraction64 = fraction / 32.0,
            .Id = CLng(seed Mod 9000000000000000UL),
            .Label = $"rec-{index.ToString("D5", CultureInfo.InvariantCulture)}-{(seed Mod 97UL).ToString("D2", CultureInfo.InvariantCulture)}",
            .Nested = New NestedRecord With {
                .Enabled = (seed And 2UL) <> 0UL,
                .Label = $"nest-{(seed Mod 9973UL).ToString("D4", CultureInfo.InvariantCulture)}-{(index Mod 31).ToString("D2", CultureInfo.InvariantCulture)}",
                .Ratio = fraction / 64.0,
                .Values = {CInt(seed Mod 997UL), CInt(seed \ 7UL Mod 997UL), CInt(seed \ 73UL Mod 997UL)}
            },
            .NullableValue = nullableValue,
            .Samples = {CLng(seed Mod 100000UL), CLng(seed \ 11UL Mod 100000UL), CLng(seed \ 113UL Mod 100000UL), CLng(seed \ 997UL Mod 100000UL)},
            .Tags = {$"tag-{(seed Mod 97UL).ToString("D2", CultureInfo.InvariantCulture)}", $"tag-{(index Mod 31).ToString("D2", CultureInfo.InvariantCulture)}", $"tag-{(seed \ 17UL Mod 89UL).ToString("D2", CultureInfo.InvariantCulture)}"}
        }
    End Function

    Private Function MapFor(value As RecordValue) As Dictionary(Of String, Object)
        Dim nested As New Dictionary(Of String, Object)(StringComparer.Ordinal) From {
            {"enabled", value.Nested.Enabled}, {"label", value.Nested.Label}, {"ratio", value.Nested.Ratio},
            {"values", value.Nested.Values.Select(Function(x) CObj(CLng(x))).ToList()}
        }
        Dim nullable As Object = If(value.NullableValue.HasValue, CObj(CLng(value.NullableValue.Value)), Nothing)
        Return New Dictionary(Of String, Object)(StringComparer.Ordinal) From {
            {"active", value.Active}, {"count", CLng(value.Count)}, {"fraction32", CDbl(value.Fraction32)},
            {"fraction64", value.Fraction64}, {"id", value.Id}, {"label", value.Label}, {"nested", nested},
            {"nullable", nullable}, {"samples", value.Samples.Select(Function(x) CObj(x)).ToList()},
            {"tags", value.Tags.Select(Function(x) CObj(x)).ToList()}
        }
    End Function

    Private Function ToMap(value As JsonElement) As Dictionary(Of String, Object)
        Dim result As New Dictionary(Of String, Object)(StringComparer.Ordinal)
        For Each propertyValue In value.EnumerateObject()
            result(propertyValue.Name) = ToDynamic(propertyValue.Value)
        Next
        Return result
    End Function

    Private Function ToDynamic(value As JsonElement) As Object
        Select Case value.ValueKind
            Case JsonValueKind.Object
                Return ToMap(value)
            Case JsonValueKind.Array
                Return value.EnumerateArray().Select(Function(item) ToDynamic(item)).ToList()
            Case JsonValueKind.String
                Return CObj(value.GetString())
            Case JsonValueKind.Number
                Dim integerValue As Long
                If value.TryGetInt64(integerValue) Then Return integerValue
                Return value.GetDouble()
            Case JsonValueKind.True
                Return True
            Case JsonValueKind.False
                Return False
            Case JsonValueKind.Null
                Return Nothing
            Case Else
                Throw New InvalidDataException("unsupported JSON token")
        End Select
    End Function

    Private Function DeepEqual(left As Object, right As Object) As Boolean
        Dim leftMap = TryCast(left, Dictionary(Of String, Object))
        Dim rightMap = TryCast(right, Dictionary(Of String, Object))
        If leftMap IsNot Nothing AndAlso rightMap IsNot Nothing Then
            If leftMap.Count <> rightMap.Count Then Return False
            For Each pair In leftMap
                If Not rightMap.ContainsKey(pair.Key) OrElse Not DeepEqual(pair.Value, rightMap(pair.Key)) Then Return False
            Next
            Return True
        End If
        Dim leftList = TryCast(left, IList)
        Dim rightList = TryCast(right, IList)
        If leftList IsNot Nothing AndAlso rightList IsNot Nothing Then
            If leftList.Count <> rightList.Count Then Return False
            For i = 0 To leftList.Count - 1
                If Not DeepEqual(leftList(i), rightList(i)) Then Return False
            Next
            Return True
        End If
        Return Object.Equals(left, right)
    End Function

    Private Function RecordEqual(a As RecordValue, b As RecordValue) As Boolean
        Return a.Active = b.Active AndAlso a.Count = b.Count AndAlso a.Fraction32 = b.Fraction32 AndAlso a.Fraction64 = b.Fraction64 AndAlso
            a.Id = b.Id AndAlso a.Label = b.Label AndAlso Object.Equals(a.NullableValue, b.NullableValue) AndAlso
            a.Nested.Enabled = b.Nested.Enabled AndAlso a.Nested.Label = b.Nested.Label AndAlso a.Nested.Ratio = b.Nested.Ratio AndAlso
            a.Nested.Values.SequenceEqual(b.Nested.Values) AndAlso a.Samples.SequenceEqual(b.Samples) AndAlso a.Tags.SequenceEqual(b.Tags)
    End Function
End Module
