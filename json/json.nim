import std/[algorithm, json, os, sequtils, strutils, tables]

const RecordCount = 10_000
const Rounds = 100

type
  DynKind = enum
    dNull, dBool, dInt, dFloat, dString, dArray, dObject
  DynValue = object
    case kind: DynKind
    of dNull: discard
    of dBool: boolValue: bool
    of dInt: intValue: int64
    of dFloat: floatValue: float64
    of dString: stringValue: string
    of dArray: arrayValue: seq[DynValue]
    of dObject: objectValue: Table[string, DynValue]
  NestedRecord = object
    enabled: bool
    label: string
    ratio: float64
    values: array[3, int32]
  RecordValue = object
    active: bool
    count: int32
    fraction32: float32
    fraction64: float64
    id: int64
    label: string
    nested: NestedRecord
    nullable: OptionInt32
    samples: array[4, int64]
    tags: array[3, string]
  OptionInt32 = object
    hasValue: bool
    value: int32
  Input = object
    expected: string
    mapValue: DynValue
    recordValue: RecordValue

proc fail(message: string) {.noreturn.} =
  raise newException(ValueError, message)

proc fromNode(node: JsonNode): DynValue =
  case node.kind
  of JNull:
    result = DynValue(kind: dNull)
  of JBool:
    result = DynValue(kind: dBool, boolValue: node.getBool())
  of JInt:
    result = DynValue(kind: dInt, intValue: node.getInt())
  of JFloat:
    result = DynValue(kind: dFloat, floatValue: node.getFloat())
  of JString:
    result = DynValue(kind: dString, stringValue: node.getStr())
  of JArray:
    result = DynValue(kind: dArray, arrayValue: @[])
    for item in node:
      result.arrayValue.add(fromNode(item))
  of JObject:
    result = DynValue(kind: dObject, objectValue: initTable[string, DynValue]())
    for key, value in node:
      result.objectValue[key] = fromNode(value)

proc toNode(value: DynValue): JsonNode =
  case value.kind
  of dNull: result = newJNull()
  of dBool: result = newJBool(value.boolValue)
  of dInt: result = newJInt(value.intValue)
  of dFloat: result = newJFloat(value.floatValue)
  of dString: result = newJString(value.stringValue)
  of dArray:
    result = newJArray()
    for item in value.arrayValue:
      result.add(toNode(item))
  of dObject:
    result = newJObject()
    var keys = toSeq(value.objectValue.keys)
    keys.sort()
    for key in keys:
      result[key] = toNode(value.objectValue[key])

proc equal(left, right: DynValue): bool =
  if left.kind != right.kind: return false
  case left.kind
  of dNull: true
  of dBool: left.boolValue == right.boolValue
  of dInt: left.intValue == right.intValue
  of dFloat: left.floatValue == right.floatValue
  of dString: left.stringValue == right.stringValue
  of dArray:
    if left.arrayValue.len != right.arrayValue.len: return false
    for index in 0 ..< left.arrayValue.len:
      if not equal(left.arrayValue[index], right.arrayValue[index]): return false
    true
  of dObject:
    if left.objectValue.len != right.objectValue.len: return false
    for key, value in left.objectValue:
      if key notin right.objectValue or not equal(value, right.objectValue[key]): return false
    true

proc recordFromNode(node: JsonNode): RecordValue =
  let nestedNode = node["nested"]
  let nestedValues = nestedNode["values"]
  result.active = node["active"].getBool()
  result.count = int32(node["count"].getInt())
  result.fraction32 = float32(node["fraction32"].getFloat())
  result.fraction64 = node["fraction64"].getFloat()
  result.id = node["id"].getInt()
  result.label = node["label"].getStr()
  result.nested.enabled = nestedNode["enabled"].getBool()
  result.nested.label = nestedNode["label"].getStr()
  result.nested.ratio = nestedNode["ratio"].getFloat()
  for index in 0 .. 2: result.nested.values[index] = int32(nestedValues[index].getInt())
  if node["nullable"].kind != JNull:
    result.nullable = OptionInt32(hasValue: true, value: int32(node["nullable"].getInt()))
  for index in 0 .. 3: result.samples[index] = node["samples"][index].getInt()
  for index in 0 .. 2: result.tags[index] = node["tags"][index].getStr()

proc recordNode(value: RecordValue): JsonNode =
  result = newJObject()
  result["active"] = newJBool(value.active)
  result["count"] = newJInt(value.count)
  result["fraction32"] = newJFloat(float64(value.fraction32))
  result["fraction64"] = newJFloat(value.fraction64)
  result["id"] = newJInt(value.id)
  result["label"] = newJString(value.label)
  var nested = newJObject()
  nested["enabled"] = newJBool(value.nested.enabled)
  nested["label"] = newJString(value.nested.label)
  nested["ratio"] = newJFloat(value.nested.ratio)
  var nestedValues = newJArray()
  for item in value.nested.values: nestedValues.add(newJInt(item))
  nested["values"] = nestedValues
  result["nested"] = nested
  result["nullable"] = if value.nullable.hasValue: newJInt(value.nullable.value) else: newJNull()
  var samples = newJArray()
  for item in value.samples: samples.add(newJInt(item))
  result["samples"] = samples
  var tags = newJArray()
  for item in value.tags: tags.add(newJString(item))
  result["tags"] = tags

proc recordEqual(left, right: RecordValue): bool =
  left.active == right.active and left.count == right.count and left.fraction32 == right.fraction32 and
  left.fraction64 == right.fraction64 and left.id == right.id and left.label == right.label and
  left.nested.enabled == right.nested.enabled and left.nested.label == right.nested.label and
  left.nested.ratio == right.nested.ratio and left.nested.values == right.nested.values and
  left.nullable.hasValue == right.nullable.hasValue and left.nullable.value == right.nullable.value and
  left.samples == right.samples and left.tags == right.tags

proc readInputs(): seq[Input] =
  for line in readFile("data/records.tsv").splitLines():
    if line.len == 0: continue
    let tab = line.find('\t')
    if tab < 0: fail("invalid JSON fixture row")
    let expected = line[tab + 1 .. ^1]
    let node = parseJson(expected)
    result.add(Input(expected: expected, mapValue: fromNode(node), recordValue: recordFromNode(node)))

proc main() =
  if paramCount() != 1 or paramStr(1) notin ["map", "record"]: fail("expected map or record mode")
  let mode = paramStr(1)
  let items = readInputs()
  if items.len != RecordCount: fail("wrong JSON fixture row count")
  var jsonBytes = 0
  var verified = 0
  for round in 0 ..< Rounds:
    for item in items:
      var jsonText = ""
      if mode == "map":
        let source = item.mapValue
        jsonText = $toNode(source)
        if jsonText != item.expected: fail("map serialization mismatch")
        jsonBytes += jsonText.len
        inc verified
        let wire = jsonText
        jsonText = ""
        var target = DynValue(kind: dNull)
        target = fromNode(parseJson(wire))
        if not equal(source, target): fail("map deserialization mismatch")
        inc verified
      else:
        let source = item.recordValue
        jsonText = $recordNode(source)
        if jsonText != item.expected: fail("record serialization mismatch")
        jsonBytes += jsonText.len
        inc verified
        let wire = jsonText
        jsonText = ""
        var target = RecordValue()
        target = recordFromNode(parseJson(wire))
        if not recordEqual(source, target): fail("record deserialization mismatch")
        inc verified
  let operations = items.len * Rounds
  if verified != operations * 2: fail("verification operation count mismatch")
  echo "kind=", mode, " records=", items.len, " rounds=", Rounds, " operations=", operations, " json_bytes=", jsonBytes, " verified=", verified

main()
