import os;
import std;

const HEX = "0123456789aBcDeF";
const DENSE_FANOUT = 8;
const RADIX_WIDTH = 16;

struct judy_node {
    first_edge: i32,
    edge_count: i32,
    depth: i32,
    dense_start: i32,
    value: i64,
}

struct judy_edge {
    character: u8,
    child: i32,
    next: i32,
}

fn new_node(nodes: judy_node[>..]&, depth: i32) -> i32 {
    let index = nodes.len as i32;
    nodes.push(judy_node { -1, 0, depth, -1, 0 });
    return index;
}

fn radix_code(character: u8) -> i32 {
    if character >= 48 && character <= 57 { return (character - 48) as i32; }
    if character == 97 { return 10; }
    if character == 66 { return 11; }
    if character == 99 { return 12; }
    if character == 68 { return 13; }
    if character == 101 { return 14; }
    if character == 70 { return 15; }
    return 0;
}

fn find_child(
    nodes: judy_node[>..]&,
    edges: judy_edge[>..]&,
    dense_children: i32[>..]&,
    node: i32,
    character: u8,
) -> i32 {
    let dense_start = nodes[node].dense_start;
    if dense_start >= 0 { return dense_children[dense_start + radix_code(character)]; }
    var edge = nodes[node].first_edge;
    while edge >= 0 {
        if edges[edge].character == character { return edges[edge].child; }
        edge = edges[edge].next;
    }
    return -1;
}

fn add_child(
    nodes: judy_node[>..]&,
    edges: judy_edge[>..]&,
    dense_children: i32[>..]&,
    node: i32,
    character: u8,
) -> i32 {
    let child = new_node(nodes, nodes[node].depth + 1);
    if nodes[node].dense_start >= 0 {
        dense_children[nodes[node].dense_start + radix_code(character)] = child;
        nodes[node].edge_count += 1;
        return child;
    }

    let edge = edges.len as i32;
    edges.push(judy_edge { character, child, nodes[node].first_edge });
    nodes[node].first_edge = edge;
    nodes[node].edge_count += 1;
    if nodes[node].edge_count == DENSE_FANOUT {
        let dense_start = dense_children.len as i32;
        var code = 0;
        while code < RADIX_WIDTH {
            dense_children.push(-1);
            code += 1;
        }
        var current = nodes[node].first_edge;
        while current >= 0 {
            dense_children[dense_start + radix_code(edges[current].character)] = edges[current].child;
            current = edges[current].next;
        }
        nodes[node].dense_start = dense_start;
    }
    return child;
}

// Judy-style adaptive byte trie: sparse nodes use compact edges and high-fanout nodes promote to 16-way slots.
fn set_or_inc(
    nodes: judy_node[>..]&,
    edges: judy_edge[>..]&,
    dense_children: i32[>..]&,
    key: const u8[:],
    initial: i64,
    increment: i64,
    duplicates: i64&,
) {
    var node: i32 = 0;
    var index = 0;
    while index < key.len {
        let character = key[index];
        var child = find_child(nodes, edges, dense_children, node, character);
        if child < 0 { child = add_child(nodes, edges, dense_children, node, character); }
        node = child;
        index += 1;
    }

    if nodes[node].value != 0 {
        nodes[node].value += increment;
        duplicates += 1;
    } else {
        // Zero is reserved as Judy's missing-value marker, so stored values are offset by one.
        nodes[node].value = initial + 1;
    }
}

fn add_decimal_key(
    nodes: judy_node[>..]&, edges: judy_edge[>..]&, dense_children: i32[>..]&,
    value: i64, initial: i64, increment: i64, duplicates: i64&,
) {
    var key: u8[..16] = [];
    format(key, value);
    set_or_inc(nodes, edges, dense_children, key, initial, increment, duplicates);
}

fn add_reversed_hex_key(
    nodes: judy_node[>..]&, edges: judy_edge[>..]&, dense_children: i32[>..]&,
    value: i64, initial: i64, increment: i64, duplicates: i64&,
) {
    var key: u8[..16] = [];
    var remaining = value;
    while remaining > 0 {
        key.push(HEX[remaining % 16]);
        remaining /= 16;
    }
    set_or_inc(nodes, edges, dense_children, key, initial, increment, duplicates);
}

fn first_digit(value: i64) -> i64 {
    var result = value;
    while result > 10 { result /= 10; }
    return result;
}

fn main() {
    let argv = args();
    let max_data = if argv.len > 1 && argv[1] == "small" { 1230000 } else { 12000000 };
    var nodes: judy_node[>..] = [];
    var edges: judy_edge[>..] = [];
    var dense_children: i32[>..] = [];
    new_node(nodes, 0);

    var dup1 = 0;
    var dup2 = 0;
    var dup3 = 0;
    var z = max_data;
    while z > 0 {
        let val2 = max_data - z;
        let val3 = max_data * 2 - z;
        add_decimal_key(nodes, edges, dense_children, z, z, val2, dup1);
        add_decimal_key(nodes, edges, dense_children, val2, val2, val3, dup2);
        add_reversed_hex_key(nodes, edges, dense_children, val3, val3, z, dup3);
        z -= 1;
    }

    print(dup1, " ", dup2, " ", dup3);
    var total = 0;
    var verify = 0;
    var count = 0;
    var node = 0;
    while node < nodes.len {
        if nodes[node].value != 0 {
            total += first_digit(nodes[node].value - 1);
            verify += nodes[node].depth;
            count += 1;
        }
        node += 1;
    }
    print(total, " ", verify, " ", count);
}
