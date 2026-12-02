import os;
import std;

const HEX = "0123456789aBcDeF";
const BUCKET_LIMIT = 16384;
const BUCKET_HASH_SLOTS = 4096;

struct hat_node {
    depth: i64,
    first_child: i32,
    bucket_start: i32,
    bucket_count: i32,
}

struct hat_edge {
    character: u16,
    child: i32,
    next: i32,
}

struct hat_entry {
    key_start: i32,
    key_len: i32,
    value: i32,
    next: i32,
}

fn new_node(nodes: hat_node[>..]&, depth: i64) -> i32 {
    let index = nodes.len as i32;
    nodes.push(hat_node { depth, -1, -1, 0 });
    return index;
}

fn allocate_bucket(slots: i32[>..]&) -> i32 {
    let start = slots.len as i32;
    var slot = 0;
    while slot < BUCKET_HASH_SLOTS {
        slots.push(-1);
        slot += 1;
    }
    return start;
}

fn bucket_slot(key: const u8[:]) -> i32 {
    return (hash(key) % BUCKET_HASH_SLOTS as u64) as i32;
}

fn key_suffix(key: const u8[:], depth: i64) -> const u8[:] {
    if key.len > depth { return key[depth..key.len]; }
    return key[0..0];
}

fn find_child(nodes: hat_node[>..]&, edges: hat_edge[>..]&, node: i32, character: u16) -> i32 {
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
    node: i32,
    character: u16,
) -> i32 {
    let child = new_node(nodes, nodes[node].depth + 1);
    let edge = edges.len as i32;
    edges.push(hat_edge { character, child, nodes[node].first_child });
    nodes[node].first_child = edge;
    return child;
}

fn burst_bucket(
    nodes: hat_node[>..]&,
    edges: hat_edge[>..]&,
    entries: hat_entry[>..]&,
    key_arena: u8[>..]&,
    bucket_slots: i32[>..]&,
    node: i32,
) {
    var pending_entries: i32[>..<] = [];
    var slot = 0;
    while slot < BUCKET_HASH_SLOTS {
        var entry = bucket_slots[nodes[node].bucket_start + slot];
        while entry >= 0 {
            pending_entries.push(entry);
            entry = entries[entry].next;
        }
        slot += 1;
    }

    let reusable_bucket = nodes[node].bucket_start;
    slot = 0;
    while slot < BUCKET_HASH_SLOTS {
        bucket_slots[reusable_bucket + slot] = -1;
        slot += 1;
    }

    var reused_bucket = false;
    var index = 0;
    while index < pending_entries.len {
        let entry = pending_entries[index];
        let key_start = entries[entry].key_start as i64;
        let key_end = key_start + entries[entry].key_len as i64;
        let key = key_arena[key_start..key_end];
        let character: u16 = if entries[entry].key_len as i64 > nodes[node].depth
            { key_arena[key_start + nodes[node].depth] as u16 }
            else { 256 };
        var child = find_child(nodes, edges, node, character);
        if child < 0 { child = add_child(nodes, edges, node, character); }
        if nodes[child].bucket_start < 0 {
            if !reused_bucket {
                nodes[child].bucket_start = reusable_bucket;
                reused_bucket = true;
            } else {
                nodes[child].bucket_start = allocate_bucket(bucket_slots);
            }
        }

        let suffix = key_suffix(key, nodes[child].depth);
        let hash_slot = nodes[child].bucket_start + bucket_slot(suffix);
        entries[entry].next = bucket_slots[hash_slot];
        bucket_slots[hash_slot] = entry;
        nodes[child].bucket_count += 1;
        index += 1;
    }

    nodes[node].bucket_start = -1;
    nodes[node].bucket_count = 0;
}

fn insert(
    nodes: hat_node[>..]&,
    edges: hat_edge[>..]&,
    entries: hat_entry[>..]&,
    key_arena: u8[>..]&,
    bucket_slots: i32[>..]&,
    key: const u8[:],
    initial: i64,
    increment: i64,
    duplicates: i64&,
) {
    var node: i32 = 0;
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

        if nodes[node].bucket_start < 0 {
            nodes[node].bucket_start = allocate_bucket(bucket_slots);
        }
        let suffix = key_suffix(key, nodes[node].depth);
        let hash_slot = nodes[node].bucket_start + bucket_slot(suffix);
        var entry = bucket_slots[hash_slot];
        while entry >= 0 {
            let key_start = entries[entry].key_start as i64;
            let key_end = key_start + entries[entry].key_len as i64;
            if entries[entry].key_len as i64 == key.len && key_arena[key_start..key_end] == key {
                entries[entry].value += increment as i32;
                duplicates += 1;
                return;
            }
            entry = entries[entry].next;
        }

        let key_start = key_arena.len as i32;
        key_arena.append(key);
        let entry_index = entries.len as i32;
        entries.push(hat_entry {
            key_start,
            key.len as i32,
            initial as i32,
            bucket_slots[hash_slot],
        });
        bucket_slots[hash_slot] = entry_index;
        nodes[node].bucket_count += 1;
        if nodes[node].bucket_count > BUCKET_LIMIT {
            burst_bucket(nodes, edges, entries, key_arena, bucket_slots, node);
        }
        return;
    }
}

fn add_decimal_key(
    nodes: hat_node[>..]&,
    edges: hat_edge[>..]&,
    entries: hat_entry[>..]&,
    key_arena: u8[>..]&,
    bucket_slots: i32[>..]&,
    value: i64,
    initial: i64,
    increment: i64,
    duplicates: i64&,
) {
    var key: u8[..16] = [];
    format(key, value);
    insert(nodes, edges, entries, key_arena, bucket_slots, key, initial, increment, duplicates);
}

fn add_reversed_hex_key(
    nodes: hat_node[>..]&,
    edges: hat_edge[>..]&,
    entries: hat_entry[>..]&,
    key_arena: u8[>..]&,
    bucket_slots: i32[>..]&,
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
    insert(nodes, edges, entries, key_arena, bucket_slots, key, initial, increment, duplicates);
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
    var bucket_slots: i32[>..] = [];
    new_node(nodes, 0);

    var dup1 = 0;
    var dup2 = 0;
    var dup3 = 0;
    var z = max_data;
    while z > 0 {
        let val2 = max_data - z;
        let val3 = max_data * 2 - z;
        add_decimal_key(nodes, edges, entries, key_arena, bucket_slots, z, z, val2, dup1);
        add_decimal_key(nodes, edges, entries, key_arena, bucket_slots, val2, val2, val3, dup2);
        add_reversed_hex_key(nodes, edges, entries, key_arena, bucket_slots, val3, val3, z, dup3);
        z -= 1;
    }

    print(dup1, " ", dup2, " ", dup3);
    var pending: i32[>..<] = [0];
    var total = 0;
    var verify = 0;
    var count = 0;
    while pending.len > 0 {
        let current = pending.pop();
        if nodes[current].first_child < 0 {
            var slot = 0;
            while slot < BUCKET_HASH_SLOTS {
                var entry = bucket_slots[nodes[current].bucket_start + slot];
                while entry >= 0 {
                    total += first_digit(entries[entry].value as i64);
                    verify += entries[entry].key_len as i64;
                    count += 1;
                    entry = entries[entry].next;
                }
                slot += 1;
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
