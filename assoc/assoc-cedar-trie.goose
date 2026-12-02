import os;
import std;

const HEX = "0123456789aBcDeF";
const INITIAL_TABLE_SIZE = 1024;

struct cedar_node {
    base: i32,
    first_edge: i32,
    edge_count: i32,
    terminal: i32,
    key_len: i32,
    value: i64,
}

struct cedar_edge {
    code: i32,
    child: i32,
    next: i32,
}

fn new_node(nodes: cedar_node[>..]&) -> i32 {
    let index = nodes.len as i32;
    nodes.push(cedar_node { 0, -1, 0, 0, 0, 0 });
    return index;
}

fn ensure_table_capacity(owners: i32[>..]&, children: i32[>..]&, required: i64) {
    if owners.len >= required { return; }
    var capacity = if owners.len > 0 { owners.len } else { INITIAL_TABLE_SIZE };
    while capacity < required { capacity *= 2; }
    owners.resize(capacity, 0);
    children.resize(capacity, 0);
}

fn find_child(
    nodes: cedar_node[>..]&, owners: i32[>..]&, children: i32[>..]&, state: i32, code: i32,
) -> i32 {
    let slot = nodes[state].base + code;
    if slot < owners.len as i32 && owners[slot] == state + 1 { return children[slot]; }
    return -1;
}

fn find_base(
    nodes: cedar_node[>..]&, edges: cedar_edge[>..]&, owners: i32[>..]&, children: i32[>..]&,
    state: i32, extra_code: i32, next_base: i32&,
) -> i32 {
    var candidate = next_base;
    loop {
        var fits = true;
        var edge = nodes[state].first_edge;
        while edge >= 0 {
            let slot = candidate + edges[edge].code;
            ensure_table_capacity(owners, children, slot as i64 + 1);
            if owners[slot] != 0 {
                fits = false;
                break;
            }
            edge = edges[edge].next;
        }
        let extra_slot = candidate + extra_code;
        ensure_table_capacity(owners, children, extra_slot as i64 + 1);
        if owners[extra_slot] != 0 { fits = false; }
        if fits {
            next_base = candidate + 1;
            return candidate;
        }
        candidate += 1;
        next_base = candidate;
    }
}

fn add_transition(
    nodes: cedar_node[>..]&, edges: cedar_edge[>..]&, owners: i32[>..]&, children: i32[>..]&,
    state: i32, code: i32, next_base: i32&,
) -> i32 {
    let child = new_node(nodes);
    var base = nodes[state].base;
    if nodes[state].edge_count == 0 {
        base = find_base(nodes, edges, owners, children, state, code, next_base);
        nodes[state].base = base;
    } else {
        let direct_slot = base + code;
        ensure_table_capacity(owners, children, direct_slot as i64 + 1);
        if owners[direct_slot] != 0 {
            var edge = nodes[state].first_edge;
            while edge >= 0 {
                let old_slot = base + edges[edge].code;
                owners[old_slot] = 0;
                children[old_slot] = 0;
                edge = edges[edge].next;
            }
            base = find_base(nodes, edges, owners, children, state, code, next_base);
            nodes[state].base = base;
            edge = nodes[state].first_edge;
            while edge >= 0 {
                let new_slot = base + edges[edge].code;
                owners[new_slot] = state + 1;
                children[new_slot] = edges[edge].child;
                edge = edges[edge].next;
            }
        }
    }

    let edge_index = edges.len as i32;
    edges.push(cedar_edge { code, child, nodes[state].first_edge });
    nodes[state].first_edge = edge_index;
    nodes[state].edge_count += 1;
    let slot = base + code;
    owners[slot] = state + 1;
    children[slot] = child;
    return child;
}

fn insert(
    nodes: cedar_node[>..]&, edges: cedar_edge[>..]&, owners: i32[>..]&, children: i32[>..]&,
    key: const u8[:], initial: i64, increment: i64, duplicates: i64&, next_base: i32&,
) {
    var state: i32 = 0;
    var index = 0;
    while index < key.len {
        let code = key[index] as i32;
        var child = find_child(nodes, owners, children, state, code);
        if child < 0 { child = add_transition(nodes, edges, owners, children, state, code, next_base); }
        state = child;
        index += 1;
    }

    var terminal = find_child(nodes, owners, children, state, 0);
    if terminal >= 0 {
        nodes[terminal].value += increment;
        duplicates += 1;
        return;
    }
    terminal = add_transition(nodes, edges, owners, children, state, 0, next_base);
    nodes[terminal].terminal = 1;
    nodes[terminal].key_len = key.len as i32;
    nodes[terminal].value = initial;
}

fn add_decimal_key(
    nodes: cedar_node[>..]&, edges: cedar_edge[>..]&, owners: i32[>..]&, children: i32[>..]&,
    value: i64, initial: i64, increment: i64, duplicates: i64&, next_base: i32&,
) {
    var key: u8[..16] = [];
    format(key, value);
    insert(nodes, edges, owners, children, key, initial, increment, duplicates, next_base);
}

fn add_reversed_hex_key(
    nodes: cedar_node[>..]&, edges: cedar_edge[>..]&, owners: i32[>..]&, children: i32[>..]&,
    value: i64, initial: i64, increment: i64, duplicates: i64&, next_base: i32&,
) {
    var key: u8[..16] = [];
    var remaining = value;
    while remaining > 0 {
        key.push(HEX[remaining % 16]);
        remaining /= 16;
    }
    insert(nodes, edges, owners, children, key, initial, increment, duplicates, next_base);
}

fn first_digit(value: i64) -> i64 {
    var result = value;
    while result > 10 { result /= 10; }
    return result;
}

fn main() {
    let argv = args();
    let max_data = if argv.len > 1 && argv[1] == "small" { 1230000 } else { 12000000 };

    var nodes: cedar_node[>..] = [];
    var edges: cedar_edge[>..] = [];
    var owners: i32[>..] = [];
    var children: i32[>..] = [];
    new_node(nodes);
    var next_base: i32 = 1;

    var dup1 = 0;
    var dup2 = 0;
    var dup3 = 0;
    var z = max_data;
    while z > 0 {
        let val2 = max_data - z;
        let val3 = max_data * 2 - z;
        add_decimal_key(nodes, edges, owners, children, z, z, val2, dup1, next_base);
        add_decimal_key(nodes, edges, owners, children, val2, val2, val3, dup2, next_base);
        add_reversed_hex_key(nodes, edges, owners, children, val3, val3, z, dup3, next_base);
        z -= 1;
    }

    print(dup1, " ", dup2, " ", dup3);
    var total = 0;
    var verify = 0;
    var count = 0;
    var node = 0;
    while node < nodes.len {
        if nodes[node].terminal != 0 {
            total += first_digit(nodes[node].value);
            verify += nodes[node].key_len;
            count += 1;
        }
        node += 1;
    }
    print(total, " ", verify, " ", count);
}
