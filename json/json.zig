const std = @import("std");

const record_count: usize = 10_000;
const rounds: usize = 100;

const NestedRecord = struct {
    enabled: bool,
    label: []const u8,
    ratio: f64,
    values: [3]i32,
};

const RecordValue = struct {
    active: bool,
    count: i32,
    fraction32: f32,
    fraction64: f64,
    id: i64,
    label: []const u8,
    nested: NestedRecord,
    nullable: ?i32,
    samples: [4]i64,
    tags: [3][]const u8,
};

const Input = struct {
    expected: []const u8,
    dynamic_value: std.json.Value,
    record_value: RecordValue,
};

extern "c" fn printf(format: [*:0]const u8, ...) c_int;

fn recordEqual(a: RecordValue, b: RecordValue) bool {
    if (a.active != b.active or a.count != b.count or a.fraction32 != b.fraction32 or
        a.fraction64 != b.fraction64 or a.id != b.id or !std.mem.eql(u8, a.label, b.label) or
        a.nested.enabled != b.nested.enabled or !std.mem.eql(u8, a.nested.label, b.nested.label) or
        a.nested.ratio != b.nested.ratio or a.nullable != b.nullable) return false;
    for (a.nested.values, b.nested.values) |left, right| if (left != right) return false;
    for (a.samples, b.samples) |left, right| if (left != right) return false;
    for (a.tags, b.tags) |left, right| if (!std.mem.eql(u8, left, right)) return false;
    return true;
}

fn readInputs(allocator: std.mem.Allocator, io: std.Io) ![]Input {
    const text = try std.Io.Dir.cwd().readFileAlloc(io, "data/records.tsv", allocator, .unlimited);
    const items = try allocator.alloc(Input, record_count);
    var count: usize = 0;
    var lines = std.mem.splitScalar(u8, text, '\n');
    while (lines.next()) |line| {
        if (line.len == 0) continue;
        const tab = std.mem.indexOfScalar(u8, line, '\t') orelse return error.InvalidFixtureRow;
        if (count >= record_count) return error.TooManyFixtureRows;
        const expected = line[tab + 1 ..];
        const dynamic_parsed = try std.json.parseFromSlice(std.json.Value, allocator, expected, .{});
        const record_parsed = try std.json.parseFromSlice(RecordValue, allocator, expected, .{});
        items[count] = .{
            .expected = expected,
            .dynamic_value = dynamic_parsed.value,
            .record_value = record_parsed.value,
        };
        count += 1;
    }
    if (count != record_count) return error.WrongFixtureCount;
    return items;
}

pub fn main(init: std.process.Init) !void {
    const allocator = std.heap.page_allocator;
    var args = std.process.Args.Iterator.init(init.minimal.args);
    _ = args.next();
    const mode = args.next() orelse return error.ExpectedMode;
    if (args.next() != null) return error.ExpectedMode;
    if (!std.mem.eql(u8, mode, "map") and !std.mem.eql(u8, mode, "record")) return error.ExpectedMode;
    const is_map = std.mem.eql(u8, mode, "map");
    const items = try readInputs(allocator, init.io);
    var arena = std.heap.ArenaAllocator.init(allocator);
    defer arena.deinit();
    var json_bytes: u64 = 0;
    var verified: u64 = 0;
    for (0..rounds) |_| {
        _ = arena.reset(.free_all);
        const round_allocator = arena.allocator();
        for (items) |item| {
            var json_text: []const u8 = "";
            if (is_map) {
                const source = item.dynamic_value;
                json_text = try std.json.Stringify.valueAlloc(round_allocator, source, .{});
                if (!std.mem.eql(u8, json_text, item.expected)) return error.MapSerializationMismatch;
                json_bytes += json_text.len;
                verified += 1;
                const wire = json_text;
                json_text = "";
                var target = std.json.Value{ .null = {} };
                const decoded = try std.json.parseFromSlice(std.json.Value, round_allocator, wire, .{});
                target = decoded.value;
                const roundtrip = try std.json.Stringify.valueAlloc(round_allocator, target, .{});
                if (!std.mem.eql(u8, roundtrip, item.expected)) return error.MapDeserializationMismatch;
                verified += 1;
            } else {
                const source = item.record_value;
                json_text = try std.json.Stringify.valueAlloc(round_allocator, source, .{});
                if (!std.mem.eql(u8, json_text, item.expected)) return error.RecordSerializationMismatch;
                json_bytes += json_text.len;
                verified += 1;
                const wire = json_text;
                json_text = "";
                var target = RecordValue{
                    .active = false,
                    .count = 0,
                    .fraction32 = 0,
                    .fraction64 = 0,
                    .id = 0,
                    .label = "",
                    .nested = .{ .enabled = false, .label = "", .ratio = 0, .values = .{ 0, 0, 0 } },
                    .nullable = null,
                    .samples = .{ 0, 0, 0, 0 },
                    .tags = .{ "", "", "" },
                };
                const decoded = try std.json.parseFromSlice(RecordValue, round_allocator, wire, .{});
                target = decoded.value;
                if (!recordEqual(source, target)) return error.RecordDeserializationMismatch;
                verified += 1;
            }
        }
    }
    const operations: u64 = @as(u64, @intCast(items.len)) * rounds;
    if (verified != operations * 2) return error.VerificationCountMismatch;
    _ = printf("kind=%.*s records=%llu rounds=%llu operations=%llu json_bytes=%llu verified=%llu\n", @as(c_int, @intCast(mode.len)), mode.ptr, @as(c_ulonglong, record_count), @as(c_ulonglong, rounds), @as(c_ulonglong, operations), @as(c_ulonglong, json_bytes), @as(c_ulonglong, verified));
}
