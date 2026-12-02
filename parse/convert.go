package main

import (
	"bufio"
	"fmt"
	"math"
	"os"
	"strconv"
	"strings"
)

const count = 10000
const batches = 16

func main() {
	file, err := os.Open("data/conversions.tsv")
	check(err)
	defer file.Close()
	values32 := make([]int32, 0, count)
	values64 := make([]int64, 0, count)
	scaled := make([]uint32, 0, count)
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		fields := strings.Split(scanner.Text(), "\t")
		if len(fields) != 3 { panic("bad conversion row") }
		a, e1 := strconv.ParseInt(fields[0], 10, 32)
		b, e2 := strconv.ParseInt(fields[1], 10, 64)
		c, e3 := strconv.ParseUint(fields[2], 10, 32)
		check(e1); check(e2); check(e3)
		values32 = append(values32, int32(a)); values64 = append(values64, b); scaled = append(scaled, uint32(c))
	}
	check(scanner.Err())
	if len(values32) != count { panic("wrong conversion input size") }

	text32 := make([]string, count); text64 := make([]string, count)
	textf32 := make([]string, count); textf64 := make([]string, count)
	chars32, chars64, charsf32, charsf64 := 0, 0, 0, 0
	sum32, sum64, sumf32, sumf64 := int64(0), int64(0), int64(0), int64(0)
	for batch := 0; batch < batches; batch++ {
	chars32, chars64, charsf32, charsf64 = 0, 0, 0, 0
	sum32, sum64, sumf32, sumf64 = 0, 0, 0, 0
	for i := range values32 {
		text32[i] = strconv.FormatInt(int64(values32[i]), 10)
		text64[i] = strconv.FormatInt(values64[i], 10)
		textf32[i] = strconv.FormatFloat(float64(float32(scaled[i])/100000), 'f', 5, 32)
		textf64[i] = strconv.FormatFloat(float64(scaled[i])/100000, 'f', 5, 64)
		chars32 += len(text32[i]); chars64 += len(text64[i]); charsf32 += len(textf32[i]); charsf64 += len(textf64[i])
	}
	for i := range text32 {
		a, e1 := strconv.ParseInt(text32[i], 10, 32)
		b, e2 := strconv.ParseInt(text64[i], 10, 64)
		c, e3 := strconv.ParseFloat(textf32[i], 32)
		d, e4 := strconv.ParseFloat(textf64[i], 64)
		check(e1); check(e2); check(e3); check(e4)
		sum32 += a; sum64 += b
		sumf32 += int64(math.Round(c * 100000)); sumf64 += int64(math.Round(d * 100000))
	}
	}
	fmt.Printf("i32_chars=%d i32_sum=%d i64_chars=%d i64_sum=%d f32_chars=%d f32_scaled_sum=%d f64_chars=%d f64_scaled_sum=%d\n", chars32, sum32, chars64, sum64, charsf32, sumf32, charsf64, sumf64)
}

func check(err error) { if err != nil { panic(err) } }
