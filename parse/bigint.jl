const COUNT = 1000
const BATCHES = 16
const MODULUS = BigInt(1_000_000_007)

function main()
    rows = readlines("data/bigint.tsv")
    length(rows) == COUNT || error("wrong bigint input size")
    pairs = Tuple{BigInt,BigInt}[]
    for line in rows
        fields = split(line, '\t')
        length(fields) == 2 || error("bad bigint row")
        push!(pairs, (parse(BigInt, fields[1]), parse(BigInt, fields[2])))
    end
    sums = fill(BigInt(0), 4)
    for _ in 1:BATCHES
        sums = fill(BigInt(0), 4)
        for (a, b) in pairs
            values = (a + b, a * b, div(a, b), rem(a, b))
            for i in 1:4
                sums[i] = mod(sums[i] + mod(values[i], MODULUS), MODULUS)
            end
        end
    end
    println("add=$(sums[1]) mul=$(sums[2]) div=$(sums[3]) rem=$(sums[4])")
end

main()
