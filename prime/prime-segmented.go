package main

import "fmt"

func main() {
	const target = 199999999
	const segmentOdds = 32768
	const ceiling = target + segmentOdds*2
	basePrimes := []int{3}
	for candidate := 5; candidate*candidate <= ceiling; candidate += 2 {
		isPrime := true
		for _, prime := range basePrimes {
			if prime*prime > candidate {
				break
			}
			if candidate%prime == 0 {
				isPrime = false
				break
			}
		}
		if isPrime {
			basePrimes = append(basePrimes, candidate)
		}
	}
	composite := make([]bool, segmentOdds)
	segmentLow := 3
	primeCount := 0
	for {
		segmentHigh := segmentLow + (segmentOdds-1)*2
		if segmentHigh > ceiling {
			segmentHigh = ceiling
		}
		candidateCount := (segmentHigh-segmentLow)/2 + 1
		for index := 0; index < candidateCount; index++ {
			composite[index] = false
		}
		for _, prime := range basePrimes {
			square := prime * prime
			if square > segmentHigh {
				break
			}
			first := ((segmentLow + prime - 1) / prime) * prime
			if first < square {
				first = square
			}
			if first%2 == 0 {
				first += prime
			}
			for index := (first - segmentLow) / 2; index < candidateCount; index += prime {
				composite[index] = true
			}
		}
		for index := 0; index < candidateCount; index++ {
			if !composite[index] {
				prime := segmentLow + index*2
				primeCount++
				if primeCount%100000 == 0 {
					fmt.Println(prime)
				}
				if prime > target {
					return
				}
			}
		}
		segmentLow = segmentHigh + 2
	}
}
