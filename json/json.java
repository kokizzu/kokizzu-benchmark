import java.io.BufferedReader;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

final class JsonBench {
    private static final int RECORDS = 10_000;
    private static final int ROUNDS = 100;

    private static final class NestedRecord {
        boolean enabled;
        String label;
        double ratio;
        int[] values = new int[3];
    }

    private static final class RecordValue {
        boolean active;
        int count;
        float fraction32;
        double fraction64;
        long id;
        String label;
        NestedRecord nested = new NestedRecord();
        Integer nullable;
        long[] samples = new long[4];
        String[] tags = new String[3];
    }

    private record Input(String expected, TreeMap<String, Object> mapValue, RecordValue recordValue) {}

    private static final class Parser {
        private final String text;
        private int index;

        Parser(String text) { this.text = text; }

        Object parse() {
            skipSpace();
            Object value = readValue();
            skipSpace();
            if (index != text.length()) throw new IllegalArgumentException("trailing JSON data");
            return value;
        }

        private Object readValue() {
            skipSpace();
            if (index >= text.length()) throw new IllegalArgumentException("unexpected end of JSON");
            return switch (text.charAt(index)) {
                case '{' -> readObject();
                case '[' -> readArray();
                case '"' -> readString();
                case 't' -> readLiteral("true", Boolean.TRUE);
                case 'f' -> readLiteral("false", Boolean.FALSE);
                case 'n' -> readLiteral("null", null);
                default -> readNumber();
            };
        }

        private TreeMap<String, Object> readObject() {
            index++;
            TreeMap<String, Object> result = new TreeMap<>();
            skipSpace();
            if (consume('}')) return result;
            while (true) {
                skipSpace();
                if (index >= text.length() || text.charAt(index) != '"') throw new IllegalArgumentException("object key must be a string");
                String key = readString();
                skipSpace();
                require(':');
                result.put(key, readValue());
                skipSpace();
                if (consume('}')) return result;
                require(',');
            }
        }

        private List<Object> readArray() {
            index++;
            ArrayList<Object> result = new ArrayList<>();
            skipSpace();
            if (consume(']')) return result;
            while (true) {
                result.add(readValue());
                skipSpace();
                if (consume(']')) return result;
                require(',');
            }
        }

        private String readString() {
            require('"');
            StringBuilder result = new StringBuilder();
            while (index < text.length()) {
                char ch = text.charAt(index++);
                if (ch == '"') return result.toString();
                if (ch != '\\') { result.append(ch); continue; }
                if (index >= text.length()) throw new IllegalArgumentException("truncated JSON escape");
                char escaped = text.charAt(index++);
                switch (escaped) {
                    case '"', '\\', '/' -> result.append(escaped);
                    case 'b' -> result.append('\b');
                    case 'f' -> result.append('\f');
                    case 'n' -> result.append('\n');
                    case 'r' -> result.append('\r');
                    case 't' -> result.append('\t');
                    case 'u' -> {
                        if (index + 4 > text.length()) throw new IllegalArgumentException("truncated unicode escape");
                        result.append((char) Integer.parseInt(text.substring(index, index + 4), 16));
                        index += 4;
                    }
                    default -> throw new IllegalArgumentException("invalid JSON escape");
                }
            }
            throw new IllegalArgumentException("unterminated JSON string");
        }

        private Object readNumber() {
            int start = index;
            if (consume('-')) { /* sign */ }
            while (index < text.length() && Character.isDigit(text.charAt(index))) index++;
            boolean decimal = false;
            if (consume('.')) {
                decimal = true;
                while (index < text.length() && Character.isDigit(text.charAt(index))) index++;
            }
            if (index < text.length() && (text.charAt(index) == 'e' || text.charAt(index) == 'E')) {
                decimal = true;
                index++;
                if (index < text.length() && (text.charAt(index) == '+' || text.charAt(index) == '-')) index++;
                while (index < text.length() && Character.isDigit(text.charAt(index))) index++;
            }
            String number = text.substring(start, index);
            if (decimal) return Double.valueOf(number);
            return Long.valueOf(number);
        }

        private Object readLiteral(String token, Object value) {
            if (!text.startsWith(token, index)) throw new IllegalArgumentException("invalid JSON literal");
            index += token.length();
            return value;
        }

        private boolean consume(char expected) {
            if (index < text.length() && text.charAt(index) == expected) { index++; return true; }
            return false;
        }

        private void require(char expected) {
            if (!consume(expected)) throw new IllegalArgumentException("expected '" + expected + "'");
        }

        private void skipSpace() {
            while (index < text.length() && Character.isWhitespace(text.charAt(index))) index++;
        }
    }

    private static final class Writer {
        private final StringBuilder out = new StringBuilder(256);

        static String write(Object value) {
            Writer writer = new Writer();
            writer.value(value);
            return writer.out.toString();
        }

        private void value(Object value) {
            if (value == null) { out.append("null"); return; }
            if (value instanceof String text) { string(text); return; }
            if (value instanceof Boolean bool) { out.append(bool ? "true" : "false"); return; }
            if (value instanceof Float number) { out.append(Float.toString(number)); return; }
            if (value instanceof Number number) { out.append(number); return; }
            if (value instanceof Map<?, ?> map) {
                out.append('{');
                boolean first = true;
                for (Map.Entry<?, ?> entry : new TreeMap<>((Map<String, Object>) map).entrySet()) {
                    if (!first) out.append(',');
                    first = false;
                    string((String) entry.getKey()); out.append(':'); value(entry.getValue());
                }
                out.append('}');
                return;
            }
            if (value instanceof Iterable<?> sequence) {
                out.append('[');
                boolean first = true;
                for (Object item : sequence) {
                    if (!first) out.append(',');
                    first = false;
                    value(item);
                }
                out.append(']');
                return;
            }
            throw new IllegalArgumentException("unsupported JSON value " + value.getClass());
        }

        private void string(String value) {
            out.append('"');
            for (int i = 0; i < value.length(); i++) {
                char ch = value.charAt(i);
                switch (ch) {
                    case '"' -> out.append("\\\"");
                    case '\\' -> out.append("\\\\");
                    case '\b' -> out.append("\\b");
                    case '\f' -> out.append("\\f");
                    case '\n' -> out.append("\\n");
                    case '\r' -> out.append("\\r");
                    case '\t' -> out.append("\\t");
                    default -> { if (ch < 0x20) out.append(String.format("\\u%04x", (int) ch)); else out.append(ch); }
                }
            }
            out.append('"');
        }
    }

    private static RecordValue recordFromMap(Map<String, Object> map) {
        RecordValue record = new RecordValue();
        record.active = (Boolean) map.get("active");
        record.count = Math.toIntExact((Long) map.get("count"));
        record.fraction32 = ((Number) map.get("fraction32")).floatValue();
        record.fraction64 = ((Number) map.get("fraction64")).doubleValue();
        record.id = (Long) map.get("id");
        record.label = (String) map.get("label");
        Map<String, Object> nested = (Map<String, Object>) map.get("nested");
        record.nested.enabled = (Boolean) nested.get("enabled");
        record.nested.label = (String) nested.get("label");
        record.nested.ratio = ((Number) nested.get("ratio")).doubleValue();
        List<Object> nestedValues = (List<Object>) nested.get("values");
        for (int i = 0; i < 3; i++) record.nested.values[i] = Math.toIntExact((Long) nestedValues.get(i));
        record.nullable = map.get("nullable") == null ? null : Math.toIntExact((Long) map.get("nullable"));
        List<Object> samples = (List<Object>) map.get("samples");
        for (int i = 0; i < 4; i++) record.samples[i] = (Long) samples.get(i);
        List<Object> tags = (List<Object>) map.get("tags");
        for (int i = 0; i < 3; i++) record.tags[i] = (String) tags.get(i);
        return record;
    }

    private static TreeMap<String, Object> recordToMap(RecordValue record) {
        TreeMap<String, Object> nested = new TreeMap<>();
        nested.put("enabled", record.nested.enabled);
        nested.put("label", record.nested.label);
        nested.put("ratio", record.nested.ratio);
        ArrayList<Object> nestedValues = new ArrayList<>(3);
        for (int value : record.nested.values) nestedValues.add((long) value);
        nested.put("values", nestedValues);
        TreeMap<String, Object> result = new TreeMap<>();
        result.put("active", record.active);
        result.put("count", (long) record.count);
        result.put("fraction32", record.fraction32);
        result.put("fraction64", record.fraction64);
        result.put("id", record.id);
        result.put("label", record.label);
        result.put("nested", nested);
        result.put("nullable", record.nullable == null ? null : record.nullable.longValue());
        ArrayList<Object> samples = new ArrayList<>(4);
        for (long value : record.samples) samples.add(value);
        result.put("samples", samples);
        ArrayList<Object> tags = new ArrayList<>(3);
        for (String value : record.tags) tags.add(value);
        result.put("tags", tags);
        return result;
    }

    private static boolean recordsEqual(RecordValue a, RecordValue b) {
        return a.active == b.active && a.count == b.count && a.fraction32 == b.fraction32 &&
                a.fraction64 == b.fraction64 && a.id == b.id && a.label.equals(b.label) &&
                a.nested.enabled == b.nested.enabled && a.nested.label.equals(b.nested.label) && a.nested.ratio == b.nested.ratio &&
                java.util.Arrays.equals(a.nested.values, b.nested.values) && java.util.Objects.equals(a.nullable, b.nullable) &&
                java.util.Arrays.equals(a.samples, b.samples) && java.util.Arrays.equals(a.tags, b.tags);
    }

    private static List<Input> readInputs() throws IOException {
        ArrayList<Input> items = new ArrayList<>(RECORDS);
        try (BufferedReader reader = Files.newBufferedReader(Path.of("data/records.tsv"))) {
            String line;
            while ((line = reader.readLine()) != null) {
                int tab = line.indexOf('\t');
                if (tab < 0) throw new IllegalArgumentException("invalid JSON fixture row");
                String expected = line.substring(tab + 1);
                TreeMap<String, Object> map = (TreeMap<String, Object>) new Parser(expected).parse();
                items.add(new Input(expected, map, recordFromMap(map)));
            }
        }
        return items;
    }

    public static void main(String[] args) throws Exception {
        if (args.length != 1 || !(args[0].equals("map") || args[0].equals("record"))) throw new IllegalArgumentException("expected map or record mode");
        String mode = args[0];
        List<Input> items = readInputs();
        if (items.size() != RECORDS) throw new IllegalStateException("wrong JSON fixture row count");
        long jsonBytes = 0;
        long verified = 0;
        for (int round = 0; round < ROUNDS; round++) {
            for (Input item : items) {
                String jsonText = "";
                if (mode.equals("map")) {
                    TreeMap<String, Object> source = item.mapValue();
                    jsonText = Writer.write(source);
                    if (!jsonText.equals(item.expected())) throw new IllegalStateException("map serialization mismatch");
                    jsonBytes += jsonText.getBytes(java.nio.charset.StandardCharsets.UTF_8).length;
                    verified++;
                    String wire = jsonText;
                    jsonText = "";
                    TreeMap<String, Object> target = new TreeMap<>();
                    target = (TreeMap<String, Object>) new Parser(wire).parse();
                    if (!target.equals(source)) throw new IllegalStateException("map deserialization mismatch");
                    verified++;
                } else {
                    RecordValue source = item.recordValue();
                    jsonText = Writer.write(recordToMap(source));
                    if (!jsonText.equals(item.expected())) throw new IllegalStateException("record serialization mismatch");
                    jsonBytes += jsonText.getBytes(java.nio.charset.StandardCharsets.UTF_8).length;
                    verified++;
                    String wire = jsonText;
                    jsonText = "";
                    RecordValue target = new RecordValue();
                    target = recordFromMap((Map<String, Object>) new Parser(wire).parse());
                    if (!recordsEqual(source, target)) throw new IllegalStateException("record deserialization mismatch");
                    verified++;
                }
            }
        }
        long operations = (long) items.size() * ROUNDS;
        if (verified != operations * 2) throw new IllegalStateException("verification operation count mismatch");
        System.out.printf("kind=%s records=%d rounds=%d operations=%d json_bytes=%d verified=%d%n", mode, items.size(), ROUNDS, operations, jsonBytes, verified);
    }
}
