const COUNT = 496
const REPETITIONS = 1000
const WIDTHS = (128, 256, 512, 1024, 2048)
const PAIR_COUNTS = (256, 128, 64, 32, 16)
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
    offset = 1
    for (group, pair_count) in enumerate(PAIR_COUNTS)
        sums = fill(BigInt(0), 4)
        for repetition in 1:REPETITIONS
            for (a, b) in pairs[offset:offset + pair_count - 1]
                values = (a + b, a * b, div(a, b), rem(a, b))
                for i in 1:4
                    sums[i] = mod(sums[i] + mod(values[i], MODULUS), MODULUS)
                end
            end
        end
        println("bits=$(WIDTHS[group]) add=$(sums[1]) mul=$(sums[2]) div=$(sums[3]) rem=$(sums[4])")
        offset += pair_count
    end
end

main()
