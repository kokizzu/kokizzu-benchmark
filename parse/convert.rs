use std::fs;

const COUNT: usize = 10_000;
const BATCHES: usize = 16;

fn main() {
    let input = fs::read_to_string("data/conversions.tsv").expect("read conversions.tsv");
    let mut values32 = Vec::<i32>::with_capacity(COUNT);
    let mut values64 = Vec::<i64>::with_capacity(COUNT);
    let mut scaled = Vec::<u32>::with_capacity(COUNT);
    for line in input.lines() {
        let fields: Vec<&str> = line.split('\t').collect();
        assert_eq!(fields.len(), 3, "bad conversion row");
        values32.push(fields[0].parse().expect("i32"));
        values64.push(fields[1].parse().expect("i64"));
        scaled.push(fields[2].parse().expect("float scale"));
    }
    assert_eq!(values32.len(), COUNT);

    let mut text32 = Vec::with_capacity(COUNT);
    let mut text64 = Vec::with_capacity(COUNT);
    let mut textf32 = Vec::with_capacity(COUNT);
    let mut textf64 = Vec::with_capacity(COUNT);
    let mut chars32 = 0usize;
    let mut chars64 = 0usize;
    let mut charsf32 = 0usize;
    let mut charsf64 = 0usize;
    let mut sum32 = 0i64;
    let mut sum64 = 0i64;
    let mut sumf32 = 0i64;
    let mut sumf64 = 0i64;
    for _ in 0..BATCHES {
      text32.clear(); text64.clear(); textf32.clear(); textf64.clear();
      chars32 = 0; chars64 = 0; charsf32 = 0; charsf64 = 0;
      sum32 = 0; sum64 = 0; sumf32 = 0; sumf64 = 0;
      for i in 0..COUNT {
        text32.push(values32[i].to_string());
        text64.push(values64[i].to_string());
        textf32.push(format!("{:.5}", scaled[i] as f32 / 100_000.0_f32));
        textf64.push(format!("{:.5}", scaled[i] as f64 / 100_000.0_f64));
      }
      chars32 = text32.iter().map(String::len).sum();
      chars64 = text64.iter().map(String::len).sum();
      charsf32 = textf32.iter().map(String::len).sum();
      charsf64 = textf64.iter().map(String::len).sum();
      sum32 = text32.iter().map(|s| s.parse::<i32>().unwrap() as i64).sum();
      sum64 = text64.iter().map(|s| s.parse::<i64>().unwrap()).sum();
      sumf32 = textf32.iter().map(|s| (s.parse::<f32>().unwrap() * 100_000.0_f32 + 0.5_f32) as i64).sum();
      sumf64 = textf64.iter().map(|s| (s.parse::<f64>().unwrap() * 100_000.0_f64 + 0.5_f64) as i64).sum();
    }
    println!("i32_chars={chars32} i32_sum={sum32} i64_chars={chars64} i64_sum={sum64} f32_chars={charsf32} f32_scaled_sum={sumf32} f64_chars={charsf64} f64_scaled_sum={sumf64}");
}
