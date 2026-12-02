import std;

const N = 10000000;

fn new_gap(gap: i64) -> i64 {
    let next = gap * 10 / 13;
    if next == 9 || next == 10 { return 11; }
    if next < 1 { return 1; }
    return next;
}

fn main() {
    var values: u8[..16][>..] = [];
    for i in N {
        var value: u8[..16] = [];
        format(value, N - i);
        values.push(value);
    }

    var gap = values.len;
    var swapped = false;
    loop {
        swapped = false;
        gap = new_gap(gap);
        for i in 0..(values.len - gap) {
            if compare(values[i], values[i + gap]) > 0 {
                swapped = true;
                swap(values[i], values[i + gap]);
            }
        }
        if !(gap > 1 || swapped) { break; }
    }

    var sorted = true;
    for i in 1..values.len { if compare(values[i], values[i - 1]) < 0 { sorted = false; } }
    if !sorted { print("!"); }
}
