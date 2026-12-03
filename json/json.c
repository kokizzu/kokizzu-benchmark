#define _POSIX_C_SOURCE 200809L
#include <json-glib/json-glib.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

enum { RECORD_COUNT = 10000, ROUNDS = 100 };

typedef struct {
    gboolean enabled;
    gchar *label;
    gdouble ratio;
    gint32 values[3];
} NestedRecord;

typedef struct {
    gboolean active;
    gint32 count;
    gfloat fraction32;
    gdouble fraction64;
    gint64 id;
    gchar *label;
    NestedRecord nested;
    gboolean has_nullable;
    gint32 nullable;
    gint64 samples[4];
    gchar *tags[3];
} RecordValue;

typedef struct {
    gchar *expected;
    RecordValue value;
} Input;

static void fail(const gchar *message) {
    fprintf(stderr, "%s\n", message);
    exit(1);
}

static void check_error(gboolean ok, GError *error) {
    if (!ok) {
        const gchar *message = error ? error->message : "JSON operation failed";
        fail(message);
    }
}

static void clear_record(RecordValue *value) {
    g_free(value->label);
    g_free(value->nested.label);
    for (gsize i = 0; i < 3; ++i) g_free(value->tags[i]);
    memset(value, 0, sizeof(*value));
}

static void record_from_node(JsonNode *root, RecordValue *value) {
    if (!JSON_NODE_HOLDS_OBJECT(root)) fail("fixture record is not an object");
    JsonObject *object = json_node_get_object(root);
    value->active = json_object_get_boolean_member(object, "active");
    value->count = (gint32)json_object_get_int_member(object, "count");
    value->fraction32 = (gfloat)json_object_get_double_member(object, "fraction32");
    value->fraction64 = json_object_get_double_member(object, "fraction64");
    value->id = json_object_get_int_member(object, "id");
    value->label = g_strdup(json_object_get_string_member(object, "label"));

    JsonObject *nested = json_object_get_object_member(object, "nested");
    value->nested.enabled = json_object_get_boolean_member(nested, "enabled");
    value->nested.label = g_strdup(json_object_get_string_member(nested, "label"));
    value->nested.ratio = json_object_get_double_member(nested, "ratio");
    JsonArray *nested_values = json_object_get_array_member(nested, "values");
    for (gsize i = 0; i < 3; ++i) value->nested.values[i] = (gint32)json_array_get_int_element(nested_values, i);

    JsonNode *nullable = json_object_get_member(object, "nullable");
    value->has_nullable = nullable && !JSON_NODE_HOLDS_NULL(nullable);
    if (value->has_nullable) value->nullable = (gint32)json_node_get_int(nullable);

    JsonArray *samples = json_object_get_array_member(object, "samples");
    for (gsize i = 0; i < 4; ++i) value->samples[i] = json_array_get_int_element(samples, i);
    JsonArray *tags = json_object_get_array_member(object, "tags");
    for (gsize i = 0; i < 3; ++i) value->tags[i] = g_strdup(json_array_get_string_element(tags, i));
}

static void parse_record(const gchar *wire, RecordValue *target) {
    JsonParser *parser = json_parser_new();
    GError *error = NULL;
    gboolean ok = json_parser_load_from_data(parser, wire, -1, &error);
    check_error(ok, error);
    record_from_node(json_parser_get_root(parser), target);
    g_object_unref(parser);
}

static gboolean records_equal(const RecordValue *a, const RecordValue *b) {
    if (a->active != b->active || a->count != b->count || a->fraction32 != b->fraction32 ||
        a->fraction64 != b->fraction64 || a->id != b->id || g_strcmp0(a->label, b->label) != 0 ||
        a->nested.enabled != b->nested.enabled || g_strcmp0(a->nested.label, b->nested.label) != 0 ||
        a->nested.ratio != b->nested.ratio || a->has_nullable != b->has_nullable ||
        (a->has_nullable && a->nullable != b->nullable)) return FALSE;
    for (gsize i = 0; i < 3; ++i) if (a->nested.values[i] != b->nested.values[i] || g_strcmp0(a->tags[i], b->tags[i]) != 0) return FALSE;
    for (gsize i = 0; i < 4; ++i) if (a->samples[i] != b->samples[i]) return FALSE;
    return TRUE;
}

static gchar *serialize_record(const RecordValue *value) {
    JsonBuilder *builder = json_builder_new();
    json_builder_begin_object(builder);
    json_builder_set_member_name(builder, "active"); json_builder_add_boolean_value(builder, value->active);
    json_builder_set_member_name(builder, "count"); json_builder_add_int_value(builder, value->count);
    json_builder_set_member_name(builder, "fraction32"); json_builder_add_double_value(builder, value->fraction32);
    json_builder_set_member_name(builder, "fraction64"); json_builder_add_double_value(builder, value->fraction64);
    json_builder_set_member_name(builder, "id"); json_builder_add_int_value(builder, value->id);
    json_builder_set_member_name(builder, "label"); json_builder_add_string_value(builder, value->label);
    json_builder_set_member_name(builder, "nested");
    json_builder_begin_object(builder);
    json_builder_set_member_name(builder, "enabled"); json_builder_add_boolean_value(builder, value->nested.enabled);
    json_builder_set_member_name(builder, "label"); json_builder_add_string_value(builder, value->nested.label);
    json_builder_set_member_name(builder, "ratio"); json_builder_add_double_value(builder, value->nested.ratio);
    json_builder_set_member_name(builder, "values"); json_builder_begin_array(builder);
    for (gsize i = 0; i < 3; ++i) json_builder_add_int_value(builder, value->nested.values[i]);
    json_builder_end_array(builder); json_builder_end_object(builder);
    json_builder_set_member_name(builder, "nullable");
    if (value->has_nullable) json_builder_add_int_value(builder, value->nullable); else json_builder_add_null_value(builder);
    json_builder_set_member_name(builder, "samples"); json_builder_begin_array(builder);
    for (gsize i = 0; i < 4; ++i) json_builder_add_int_value(builder, value->samples[i]);
    json_builder_end_array(builder);
    json_builder_set_member_name(builder, "tags"); json_builder_begin_array(builder);
    for (gsize i = 0; i < 3; ++i) json_builder_add_string_value(builder, value->tags[i]);
    json_builder_end_array(builder);
    json_builder_end_object(builder);

    JsonNode *root = json_builder_get_root(builder);
    JsonGenerator *generator = json_generator_new();
    json_generator_set_root(generator, root);
    json_generator_set_pretty(generator, FALSE);
    gchar *result = json_generator_to_data(generator, NULL);
    g_object_unref(generator);
    json_node_free(root);
    g_object_unref(builder);
    return result;
}

static Input *read_inputs(void) {
    FILE *file = fopen("data/records.tsv", "r");
    if (!file) fail("cannot open data/records.tsv");
    Input *items = calloc(RECORD_COUNT, sizeof(Input));
    if (!items) fail("cannot allocate fixture inputs");
    gchar *line = NULL;
    size_t capacity = 0;
    ssize_t length;
    gsize count = 0;
    while ((length = getline(&line, &capacity, file)) >= 0) {
        while (length > 0 && (line[length - 1] == '\n' || line[length - 1] == '\r')) line[--length] = '\0';
        gchar *tab = strchr(line, '\t');
        if (!tab || count >= RECORD_COUNT) fail("invalid JSON fixture row count");
        items[count].expected = g_strdup(tab + 1);
        JsonParser *parser = json_parser_new();
        GError *error = NULL;
        gboolean ok = json_parser_load_from_data(parser, items[count].expected, -1, &error);
        check_error(ok, error);
        record_from_node(json_parser_get_root(parser), &items[count].value);
        g_object_unref(parser);
        ++count;
    }
    free(line);
    fclose(file);
    if (count != RECORD_COUNT) fail("wrong JSON fixture row count");
    return items;
}

int main(int argc, char **argv) {
    if (argc != 2 || strcmp(argv[1], "record") != 0) fail("expected record mode");
    Input *items = read_inputs();
    guint64 json_bytes = 0;
    guint64 verified = 0;
    for (gsize round = 0; round < ROUNDS; ++round) {
        for (gsize i = 0; i < RECORD_COUNT; ++i) {
            gchar *json_text = NULL;
            json_text = serialize_record(&items[i].value);
            if (strcmp(json_text, items[i].expected) != 0) fail("record serialization mismatch");
            json_bytes += strlen(json_text);
            ++verified;
            gchar *wire = json_text;
            json_text = NULL;
            RecordValue target = {0};
            parse_record(wire, &target);
            if (!records_equal(&items[i].value, &target)) fail("record deserialization mismatch");
            ++verified;
            g_free(wire);
            clear_record(&target);
        }
    }
    guint64 operations = (guint64)RECORD_COUNT * ROUNDS;
    if (verified != operations * 2) fail("verification operation count mismatch");
    printf("kind=record records=%d rounds=%d operations=%llu json_bytes=%llu verified=%llu\n", RECORD_COUNT, ROUNDS,
        (unsigned long long)operations, (unsigned long long)json_bytes, (unsigned long long)verified);
    for (gsize i = 0; i < RECORD_COUNT; ++i) {
        g_free(items[i].expected);
        clear_record(&items[i].value);
    }
    free(items);
    return 0;
}
