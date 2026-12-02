using Printf

const COUNT = 10000
const BATCHES = 16

function main()
rows = readlines("data/conversions.tsv")
length(rows) == COUNT || error("wrong conversion input size")
values32 = Vector{Int32}(undef, COUNT)
values64 = Vector{Int64}(undef, COUNT)
scaled = Vector{UInt32}(undef, COUNT)
for (i, line) in enumerate(rows)
    fields = split(line, '\t')
    length(fields) == 3 || error("bad conversion row")
    values32[i] = parse(Int32, fields[1])
    values64[i] = parse(Int64, fields[2])
    scaled[i] = parse(UInt32, fields[3])
end

text32 = Vector{String}(undef, COUNT)
text64 = Vector{String}(undef, COUNT)
textf32 = Vector{String}(undef, COUNT)
textf64 = Vector{String}(undef, COUNT)
chars32 = chars64 = charsf32 = charsf64 = 0
sum32 = Int64(0); sum64 = Int64(0); sumf32 = Int64(0); sumf64 = Int64(0)
for batch in 1:BATCHES
chars32 = chars64 = charsf32 = charsf64 = 0
sum32 = Int64(0); sum64 = Int64(0); sumf32 = Int64(0); sumf64 = Int64(0)
for i in 1:COUNT
    text32[i] = string(values32[i]); text64[i] = string(values64[i])
    textf32[i] = @sprintf("%.5f", Float32(scaled[i]) / 100000f0)
    textf64[i] = @sprintf("%.5f", Float64(scaled[i]) / 100000.0)
    chars32 += ncodeunits(text32[i]); chars64 += ncodeunits(text64[i])
    charsf32 += ncodeunits(textf32[i]); charsf64 += ncodeunits(textf64[i])
end
for i in 1:COUNT
    p32 = parse(Int32, text32[i]); p64 = parse(Int64, text64[i])
    pf32 = parse(Float32, textf32[i]); pf64 = parse(Float64, textf64[i])
    sum32 += p32; sum64 += p64
    sumf32 += floor(Int64, Float64(pf32) * 100000 + 0.5)
    sumf64 += floor(Int64, pf64 * 100000 + 0.5)
end
end
println("i32_chars=$chars32 i32_sum=$sum32 i64_chars=$chars64 i64_sum=$sum64 f32_chars=$charsf32 f32_scaled_sum=$sumf32 f64_chars=$charsf64 f64_scaled_sum=$sumf64")
end

main()
