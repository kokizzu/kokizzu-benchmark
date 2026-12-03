using Printf

const RECORDS = 10_000
const ROUNDS = 100

mutable struct JsonParser
    bytes::Vector{UInt8}
    pos::Int
end

struct NestedRecord
    enabled::Bool
    label::String
    ratio::Float64
    values::Vector{Int32}
end

struct RecordValue
    active::Bool
    count::Int32
    fraction32::Float32
    fraction64::Float64
    id::Int64
    label::String
    nested::NestedRecord
    nullable::Union{Nothing,Int32}
    samples::Vector{Int64}
    tags::Vector{String}
end

function skip_space!(parser::JsonParser)
    bytes = parser.bytes
    while parser.pos <= length(bytes) && bytes[parser.pos] in (0x20, 0x09, 0x0a, 0x0d)
        parser.pos += 1
    end
end

function expect!(parser::JsonParser, expected::UInt8)
    parser.pos <= length(parser.bytes) && parser.bytes[parser.pos] == expected || error("invalid JSON at byte $(parser.pos)")
    parser.pos += 1
end

function read_hex4!(parser::JsonParser)
    value = 0
    for _ in 1:4
        parser.pos <= length(parser.bytes) || error("truncated JSON unicode escape")
        digit = parser.bytes[parser.pos]
        parser.pos += 1
        value = value * 16 + (digit in 0x30:0x39 ? Int(digit - 0x30) :
            digit in 0x41:0x46 ? Int(digit - 0x41 + 10) :
            digit in 0x61:0x66 ? Int(digit - 0x61 + 10) : error("invalid JSON unicode escape"))
    end
    return value
end

function parse_string!(parser::JsonParser)
    expect!(parser, 0x22)
    output = IOBuffer()
    bytes = parser.bytes
    while parser.pos <= length(bytes)
        byte = bytes[parser.pos]
        parser.pos += 1
        if byte == 0x22
            return String(take!(output))
        elseif byte == 0x5c
            parser.pos <= length(bytes) || error("truncated JSON escape")
            escape = bytes[parser.pos]
            parser.pos += 1
            if escape == 0x22 || escape == 0x5c || escape == 0x2f
                write(output, escape)
            elseif escape == 0x62
                write(output, 0x08)
            elseif escape == 0x66
                write(output, 0x0c)
            elseif escape == 0x6e
                write(output, 0x0a)
            elseif escape == 0x72
                write(output, 0x0d)
            elseif escape == 0x74
                write(output, 0x09)
            elseif escape == 0x75
                codepoint = read_hex4!(parser)
                if 0xd800 <= codepoint <= 0xdbff
                    parser.pos + 5 <= length(bytes) && bytes[parser.pos] == 0x5c && bytes[parser.pos + 1] == 0x75 || error("invalid JSON surrogate pair")
                    parser.pos += 2
                    low = read_hex4!(parser)
                    0xdc00 <= low <= 0xdfff || error("invalid JSON surrogate pair")
                    codepoint = 0x10000 + ((codepoint - 0xd800) << 10) + low - 0xdc00
                elseif 0xdc00 <= codepoint <= 0xdfff
                    error("unpaired JSON surrogate")
                end
                print(output, Char(codepoint))
            else
                error("invalid JSON escape")
            end
        else
            byte >= 0x20 || error("unescaped control character in JSON string")
            write(output, byte)
        end
    end
    error("unterminated JSON string")
end

function parse_number!(parser::JsonParser)
    start = parser.pos
    bytes = parser.bytes
    while parser.pos <= length(bytes) && bytes[parser.pos] in (0x2d, 0x2b, 0x2e, 0x45, 0x65, 0x30:0x39...)
        parser.pos += 1
    end
    token = String(bytes[start:parser.pos - 1])
    if occursin('.', token) || occursin('e', token) || occursin('E', token)
        return parse(Float64, token)
    end
    return parse(Int64, token)
end

function parse_value!(parser::JsonParser)
    skip_space!(parser)
    parser.pos <= length(parser.bytes) || error("unexpected end of JSON")
    byte = parser.bytes[parser.pos]
    if byte == 0x7b
        parser.pos += 1
        result = Dict{String,Any}()
        skip_space!(parser)
        if parser.pos <= length(parser.bytes) && parser.bytes[parser.pos] == 0x7d
            parser.pos += 1
            return result
        end
        while true
            skip_space!(parser)
            key = parse_string!(parser)
            skip_space!(parser)
            expect!(parser, 0x3a)
            result[key] = parse_value!(parser)
            skip_space!(parser)
            parser.pos <= length(parser.bytes) || error("unterminated JSON object")
            separator = parser.bytes[parser.pos]
            parser.pos += 1
            separator == 0x7d && return result
            separator == 0x2c || error("invalid JSON object separator")
        end
    elseif byte == 0x5b
        parser.pos += 1
        result = Any[]
        skip_space!(parser)
        if parser.pos <= length(parser.bytes) && parser.bytes[parser.pos] == 0x5d
            parser.pos += 1
            return result
        end
        while true
            push!(result, parse_value!(parser))
            skip_space!(parser)
            parser.pos <= length(parser.bytes) || error("unterminated JSON array")
            separator = parser.bytes[parser.pos]
            parser.pos += 1
            separator == 0x5d && return result
            separator == 0x2c || error("invalid JSON array separator")
        end
    elseif byte == 0x22
        return parse_string!(parser)
    elseif byte == 0x74 && parser.pos + 3 <= length(parser.bytes) && parser.bytes[parser.pos:parser.pos + 3] == collect(codeunits("true"))
        parser.pos += 4
        return true
    elseif byte == 0x66 && parser.pos + 4 <= length(parser.bytes) && parser.bytes[parser.pos:parser.pos + 4] == collect(codeunits("false"))
        parser.pos += 5
        return false
    elseif byte == 0x6e && parser.pos + 3 <= length(parser.bytes) && parser.bytes[parser.pos:parser.pos + 3] == collect(codeunits("null"))
        parser.pos += 4
        return nothing
    end
    return parse_number!(parser)
end

function parse_json(text::AbstractString)
    parser = JsonParser(collect(codeunits(text)), 1)
    value = parse_value!(parser)
    skip_space!(parser)
    parser.pos == length(parser.bytes) + 1 || error("trailing JSON data")
    return value
end

function write_string!(output::IOBuffer, value::String)
    write(output, UInt8('"'))
    for character in value
        if character == '"'
            write(output, "\\\"")
        elseif character == '\\'
            write(output, "\\\\")
        elseif character == '\b'
            write(output, "\\b")
        elseif character == '\f'
            write(output, "\\f")
        elseif character == '\n'
            write(output, "\\n")
        elseif character == '\r'
            write(output, "\\r")
        elseif character == '\t'
            write(output, "\\t")
        elseif Int(character) < 0x20
            write(output, @sprintf("\\u%04x", Int(character)))
        else
            print(output, character)
        end
    end
    write(output, UInt8('"'))
end

function write_json!(output::IOBuffer, value)
    if value === nothing
        write(output, "null")
    elseif value isa Bool
        write(output, value ? "true" : "false")
    elseif value isa AbstractString
        write_string!(output, String(value))
    elseif value isa Integer
        print(output, value)
    elseif value isa AbstractFloat
        isfinite(value) || error("JSON cannot encode a non-finite number")
        print(output, value)
    elseif value isa AbstractDict
        write(output, UInt8('{'))
        first = true
        for key in sort!(collect(keys(value)))
            first || write(output, UInt8(','))
            first = false
            write_string!(output, String(key))
            write(output, UInt8(':'))
            write_json!(output, value[key])
        end
        write(output, UInt8('}'))
    elseif value isa AbstractVector || value isa Tuple
        write(output, UInt8('['))
        first = true
        for element in value
            first || write(output, UInt8(','))
            first = false
            write_json!(output, element)
        end
        write(output, UInt8(']'))
    else
        error("unsupported JSON value $(typeof(value))")
    end
end

function encode_json(value, output::IOBuffer)
    truncate(output, 0)
    seekstart(output)
    write_json!(output, value)
    return String(take!(output))
end

function record_from_map(value::Dict{String,Any})
    nested = value["nested"]::Dict{String,Any}
    nullable_value = value["nullable"]
    nullable = nullable_value === nothing ? nothing : Int32(nullable_value)
    nested_record = NestedRecord(
        nested["enabled"], nested["label"], nested["ratio"], Int32.(nested["values"]))
    return RecordValue(
        value["active"], Int32(value["count"]), Float32(value["fraction32"]),
        Float64(value["fraction64"]), Int64(value["id"]), value["label"], nested_record,
        nullable, Int64.(value["samples"]), String.(value["tags"]))
end

function record_to_map(value::RecordValue)
    return Dict{String,Any}(
        "active" => value.active,
        "count" => value.count,
        "fraction32" => value.fraction32,
        "fraction64" => value.fraction64,
        "id" => value.id,
        "label" => value.label,
        "nested" => Dict{String,Any}(
            "enabled" => value.nested.enabled,
            "label" => value.nested.label,
            "ratio" => value.nested.ratio,
            "values" => value.nested.values),
        "nullable" => value.nullable,
        "samples" => value.samples,
        "tags" => value.tags)
end

function records_equal(left::RecordValue, right::RecordValue)
    return left.active == right.active && left.count == right.count &&
        left.fraction32 == right.fraction32 && left.fraction64 == right.fraction64 &&
        left.id == right.id && left.label == right.label &&
        left.nested.enabled == right.nested.enabled && left.nested.label == right.nested.label &&
        left.nested.ratio == right.nested.ratio && left.nested.values == right.nested.values &&
        left.nullable == right.nullable && left.samples == right.samples && left.tags == right.tags
end

function read_inputs()
    items = Tuple{String,Dict{String,Any},RecordValue}[]
    for line in eachline("data/records.tsv")
        fields = split(line, '\t'; limit=2)
        length(fields) == 2 || error("invalid JSON fixture row")
        value = parse_json(fields[2])::Dict{String,Any}
        push!(items, (fields[2], value, record_from_map(value)))
    end
    length(items) == RECORDS || error("wrong JSON fixture row count")
    return items
end

function main()
    length(ARGS) == 1 && ARGS[1] in ("map", "record") || error("expected map or record mode")
    mode = ARGS[1]
    items = read_inputs()
    output = IOBuffer()
    json_bytes = 0
    verified = 0
    for _ in 1:ROUNDS
        for (expected, map_value, record_value) in items
            json_text = ""
            if mode == "map"
                source = map_value
                json_text = encode_json(source, output)
                json_text == expected || error("map serialization mismatch")
                json_bytes += ncodeunits(json_text)
                verified += 1
                target = nothing
                target = parse_json(json_text)
                target == source || error("map deserialization mismatch")
                verified += 1
            else
                source = record_value
                json_text = encode_json(record_to_map(source), output)
                json_text == expected || error("record serialization mismatch")
                json_bytes += ncodeunits(json_text)
                verified += 1
                target = nothing
                target = record_from_map(parse_json(json_text))
                records_equal(source, target) || error("record deserialization mismatch")
                verified += 1
            end
        end
    end
    operations = length(items) * ROUNDS
    verified == operations * 2 || error("verification operation count mismatch")
    println("kind=$mode records=$(length(items)) rounds=$ROUNDS operations=$operations json_bytes=$json_bytes verified=$verified")
end

main()
