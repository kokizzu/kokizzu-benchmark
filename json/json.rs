use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::fs::File;
use std::io::{BufRead, BufReader};

const RECORD_COUNT: usize = 10_000;
const ROUNDS: usize = 100;

#[derive(Clone, Debug, Default, Deserialize, PartialEq, Serialize)]
struct NestedRecord {
    enabled: bool,
    label: String,
    ratio: f64,
    values: [i32; 3],
}

#[derive(Clone, Debug, Default, Deserialize, PartialEq, Serialize)]
struct RecordValue {
    active: bool,
    count: i32,
    fraction32: f32,
    fraction64: f64,
    id: i64,
    label: String,
    nested: NestedRecord,
    nullable: Option<i32>,
    samples: [i64; 4],
    tags: [String; 3],
}

struct Input {
    expected: String,
    map_value: BTreeMap<String, Value>,
    record_value: RecordValue,
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mode = std::env::args().nth(1).ok_or("expected map or record mode")?;
    if mode != "map" && mode != "record" {
        return Err("expected map or record mode".into());
    }

    let mut items = Vec::with_capacity(RECORD_COUNT);
    for line in BufReader::new(File::open("data/records.tsv")?).lines() {
        let line = line?;
        let (_, expected) = line.split_once('\t').ok_or("invalid JSON fixture row")?;
        let map_value = serde_json::from_str::<BTreeMap<String, Value>>(expected)?;
        let record_value = serde_json::from_str::<RecordValue>(expected)?;
        items.push(Input { expected: expected.to_owned(), map_value, record_value });
    }
    if items.len() != RECORD_COUNT {
        return Err(format!("wrong JSON fixture row count: {}", items.len()).into());
    }

    let mut json_bytes = 0usize;
    let mut verified = 0usize;
    for _ in 0..ROUNDS {
        for item in &items {
            let mut json_text = String::new();
            if mode == "map" {
                let source = &item.map_value;
                json_text = serde_json::to_string(source)?;
                if json_text != item.expected {
                    return Err("map serialization mismatch".into());
                }
                json_bytes += json_text.len();
                verified += 1;
                let wire = std::mem::take(&mut json_text);
                let mut target = BTreeMap::<String, Value>::new();
                target = serde_json::from_str(&wire)?;
                if target != *source {
                    return Err("map deserialization mismatch".into());
                }
                verified += 1;
            } else {
                let source = &item.record_value;
                json_text = serde_json::to_string(source)?;
                if json_text != item.expected {
                    return Err("record serialization mismatch".into());
                }
                json_bytes += json_text.len();
                verified += 1;
                let wire = std::mem::take(&mut json_text);
                let mut target = RecordValue::default();
                target = serde_json::from_str(&wire)?;
                if target != *source {
                    return Err("record deserialization mismatch".into());
                }
                verified += 1;
            }
        }
    }
    let operations = items.len() * ROUNDS;
    if verified != operations * 2 {
        return Err("verification operation count mismatch".into());
    }
    println!("kind={mode} records={} rounds={ROUNDS} operations={operations} json_bytes={json_bytes} verified={verified}", items.len());
    Ok(())
}
