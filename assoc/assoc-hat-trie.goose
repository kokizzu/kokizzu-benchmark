import os;
import std;
import dictionary;

const HEX = "0123456789aBcDeF";
const BUCKET_LIMIT = 64;

struct hat_node {
    depth: i64,
    first_child: i64,
    first_entry: i64,
    bucket_count: i64,
}

struct hat_edge {
    character: u16,
    child: i64,
    next: i64,
}

struct hat_entry {
    key_start: i64,
    key_len: i64,
    key_hash: u64,
    value: i64,
    next: i64,
}

fn new_node(nodes: hat_node[>..]&, depth: i64) -> i64 {
    let index = nodes.len;
    nodes.push(hat_node { depth, -1, -1, 0 });
    return index;
}

fn find_child(nodes: hat_node[>..]&, edges: hat_edge[>..]&, node: i64, character: u16) -> i64 {
    var edge = nodes[node].first_child;
    while edge >= 0 {
        if edges[edge].character == character { return edges[edge].child; }
        edge = edges[edge].next;
    }
    return -1;
}

fn add_child(
    nodes: hat_node[>..]&,
    edges: hat_edge[>..]&,
    node: i64,
    character: u16,
) -> i64 {
    let child = new_node(nodes, nodes[node].depth + 1);
    let edge = edges.len;
    edges.push(hat_edge { character, child, nodes[node].first_child });
    nodes[node].first_child = edge;
    return child;
}

fn burst_bucket(
    nodes: hat_node[>..]&,
    edges: hat_edge[>..]&,
    entries: hat_entry[>..]&,
    key_arena: u8[>..]&,
    node: i64,
) {
    var entry = nodes[node].first_entry;
    nodes[node].first_entry = -1;
    nodes[node].bucket_count = 0;
    while entry >= 0 {
        let next = entries[entry].next;
        let character: u16 = if entries[entry].key_len > nodes[node].depth
            { key_arena[entries[entry].key_start + nodes[node].depth] as u16 }
            else { 256 };
        var child = find_child(nodes, edges, node, character);
        if child < 0 { child = add_child(nodes, edges, node, character); }
        entries[entry].next = nodes[child].first_entry;
        nodes[child].first_entry = entry;
        nodes[child].bucket_count += 1;
        entry = next;
    }
}

fn insert(
    nodes: hat_node[>..]&,
    edges: hat_edge[>..]&,
    entries: hat_entry[>..]&,
    key_arena: u8[>..]&,
    key: const u8[:],
    initial: i64,
    increment: i64,
    duplicates: i64&,
) {
    let key_hash = hash(key);
    var node = 0;
    loop {
        if nodes[node].first_child >= 0 {
            let character: u16 = if key.len > nodes[node].depth
                { key[nodes[node].depth] as u16 }
                else { 256 };
            var child = find_child(nodes, edges, node, character);
            if child < 0 { child = add_child(nodes, edges, node, character); }
            node = child;
            continue;
        }

        var entry = nodes[node].first_entry;
        while entry >= 0 {
            if entries[entry].key_hash == key_hash && entries[entry].key_len == key.len &&
                key_arena[entries[entry].key_start..(entries[entry].key_start + entries[entry].key_len)] == key {
                entries[entry].value += increment;
                duplicates += 1;
                return;
            }
            entry = entries[entry].next;
        }

        let key_start = key_arena.len;
        key_arena.append(key);
        let entry_index = entries.len;
        entries.push(hat_entry { key_start, key.len, key_hash, initial, nodes[node].first_entry });
        nodes[node].first_entry = entry_index;
        nodes[node].bucket_count += 1;
        if nodes[node].bucket_count > BUCKET_LIMIT {
            burst_bucket(nodes, edges, entries, key_arena, node);
        }
        return;
    }
}

fn add_decimal_key(
    nodes: hat_node[>..]&,
    edges: hat_edge[>..]&,
    entries: hat_entry[>..]&,
    key_arena: u8[>..]&,
    value: i64,
    initial: i64,
    increment: i64,
    duplicates: i64&,
) {
    var key: u8[..16] = [];
    format(key, value);
    insert(nodes, edges, entries, key_arena, key, initial, increment, duplicates);
}

fn add_reversed_hex_key(
    nodes: hat_node[>..]&,
    edges: hat_edge[>..]&,
    entries: hat_entry[>..]&,
    key_arena: u8[>..]&,
    value: i64,
    initial: i64,
    increment: i64,
    duplicates: i64&,
) {
    var key: u8[..16] = [];
    var remaining = value;
    while remaining > 0 {
        key.push(HEX[remaining % 16]);
        remaining /= 16;
    }
    insert(nodes, edges, entries, key_arena, key, initial, increment, duplicates);
}

fn first_digit(value: i64) -> i64 {
    var result = value;
    while result > 10 { result /= 10; }
    return result;
}

fn main() {
    let argv = args();
    let max_data = if argv.len > 1 && argv[1] == "small" { 1230000 } else { 12000000 };

    var nodes: hat_node[>..] = [];
    var edges: hat_edge[>..] = [];
    var entries: hat_entry[>..] = [];
    var key_arena: u8[>..] = [];
    new_node(nodes, 0);

    var dup1 = 0;
    var dup2 = 0;
    var dup3 = 0;
    var z = max_data;
    while z > 0 {
        let val2 = max_data - z;
        let val3 = max_data * 2 - z;
        add_decimal_key(nodes, edges, entries, key_arena, z, z, val2, dup1);
        add_decimal_key(nodes, edges, entries, key_arena, val2, val2, val3, dup2);
        add_reversed_hex_key(nodes, edges, entries, key_arena, val3, val3, z, dup3);
        z -= 1;
    }

    print(dup1, " ", dup2, " ", dup3);
    var pending: i64[>..<] = [0];
    var total = 0;
    var verify = 0;
    var count = 0;
    while pending.len > 0 {
        let current = pending.pop();
        if nodes[current].first_child < 0 {
            var entry = nodes[current].first_entry;
            while entry >= 0 {
                total += first_digit(entries[entry].value);
                verify += entries[entry].key_len;
                count += 1;
                entry = entries[entry].next;
            }
        } else {
            var edge = nodes[current].first_child;
            while edge >= 0 {
                pending.push(edges[edge].child);
                edge = edges[edge].next;
            }
        }
    }
    print(total, " ", verify, " ", count);
}
