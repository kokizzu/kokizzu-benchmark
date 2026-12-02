package main

import (
	"bufio"
	"fmt"
	"math/big"
	"os"
	"strings"
)

const count = 1000
const batches = 16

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
	var sums [4]big.Int
	var value big.Int
	for batch := 0; batch < batches; batch++ {
		sums = [4]big.Int{}
		for i := range pairs {
			p := &pairs[i]
			value.Add(&p.a, &p.b); accumulate(&sums[0], &value, modulus)
			value.Mul(&p.a, &p.b); accumulate(&sums[1], &value, modulus)
			value.Quo(&p.a, &p.b); accumulate(&sums[2], &value, modulus)
			value.Rem(&p.a, &p.b); accumulate(&sums[3], &value, modulus)
		}
	}
	fmt.Printf("add=%s mul=%s div=%s rem=%s\n", sums[0].String(), sums[1].String(), sums[2].String(), sums[3].String())
}
