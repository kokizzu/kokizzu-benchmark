package main

import (
	"bufio"
	"fmt"
	"math/big"
	"os"
	"strings"
)

const count = 496
const repetitions = 1000

var widths = [5]int{128, 256, 512, 1024, 2048}
var pairCounts = [5]int{256, 128, 64, 32, 16}

type pair struct { a, b big.Int }

func accumulate(sum *big.Int, value *big.Int, modulus *big.Int) {
	var reduced big.Int
	reduced.Mod(value, modulus)
	sum.Add(sum, &reduced)
	sum.Mod(sum, modulus)
}

func main() {
	file, err := os.Open("data/bigint.tsv")
	if err != nil { panic(err) }
	defer file.Close()
	pairs := make([]pair, 0, count)
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		fields := strings.Split(scanner.Text(), "\t")
		if len(fields) != 2 { panic("bad bigint row") }
		var p pair
		if _, ok := p.a.SetString(fields[0], 10); !ok { panic("bad left bigint") }
		if _, ok := p.b.SetString(fields[1], 10); !ok { panic("bad right bigint") }
		pairs = append(pairs, p)
	}
	if err := scanner.Err(); err != nil { panic(err) }
	if len(pairs) != count { panic("wrong bigint input size") }
	modulus := big.NewInt(1000000007)
	var sums [5][4]big.Int
	var value big.Int
	offset := 0
	for group := 0; group < len(widths); group++ {
		for repetition := 0; repetition < repetitions; repetition++ {
			for i := offset; i < offset+pairCounts[group]; i++ {
				p := &pairs[i]
				value.Add(&p.a, &p.b); accumulate(&sums[group][0], &value, modulus)
				value.Mul(&p.a, &p.b); accumulate(&sums[group][1], &value, modulus)
				value.Quo(&p.a, &p.b); accumulate(&sums[group][2], &value, modulus)
				value.Rem(&p.a, &p.b); accumulate(&sums[group][3], &value, modulus)
			}
		}
		offset += pairCounts[group]
	}
	for group, width := range widths {
		fmt.Printf("bits=%d add=%s mul=%s div=%s rem=%s\n", width,
			sums[group][0].String(), sums[group][1].String(), sums[group][2].String(), sums[group][3].String())
	}
}
