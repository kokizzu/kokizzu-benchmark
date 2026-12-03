local ffi = require('ffi')
local bit = require('bit')

ffi.cdef[[
typedef struct cJSON {
    struct cJSON *next;
    struct cJSON *prev;
    struct cJSON *child;
    int type;
    char *valuestring;
    int valueint;
    double valuedouble;
    char *string;
} cJSON;
cJSON *cJSON_Parse(const char *value);
char *cJSON_PrintUnformatted(const cJSON *item);
void cJSON_Delete(cJSON *item);
void cJSON_free(void *object);
cJSON *cJSON_CreateNull(void);
cJSON *cJSON_CreateBool(int boolean);
cJSON *cJSON_CreateNumber(double number);
cJSON *cJSON_CreateString(const char *string);
cJSON *cJSON_CreateArray(void);
cJSON *cJSON_CreateObject(void);
int cJSON_AddItemToArray(cJSON *array, cJSON *item);
int cJSON_AddItemToObject(cJSON *object, const char *string, cJSON *item);
cJSON *cJSON_GetObjectItemCaseSensitive(const cJSON *object, const char *string);
cJSON *cJSON_GetArrayItem(const cJSON *array, int index);
int cJSON_GetArraySize(const cJSON *array);
]]

ffi.cdef[[
typedef struct JsonNestedRecord {
    bool enabled;
    char label[32];
    double ratio;
    int32_t values[3];
} JsonNestedRecord;
typedef struct JsonRecord {
    bool active;
    int32_t count;
    float fraction32;
    double fraction64;
    int64_t id;
    char label[64];
    JsonNestedRecord nested;
    bool nullable_present;
    int32_t nullable;
    int64_t samples[4];
    char tags[3][16];
} JsonRecord;
]]

local jsonlib = ffi.load('libcjson.so.1')
local NULL = {}
local JSON_NULL = 4
local JSON_FALSE = 1
local JSON_TRUE = 2
local JSON_NUMBER = 8
local JSON_STRING = 16
local JSON_ARRAY = 32
local JSON_OBJECT = 64
local RECORDS = 10000
local ROUNDS = 100

local function must(ok, message)
  if not ok then error(message or 'JSON operation failed') end
end

local function parse_node(text)
  local node = jsonlib.cJSON_Parse(text)
  if node == nil then error('cJSON parse failed') end
  return node
end

local function node_kind(node)
  return bit.band(node.type, 0xff)
end

local function map_from_node(node)
  local kind = node_kind(node)
  if kind == JSON_NULL then return NULL end
  if kind == JSON_FALSE then return false end
  if kind == JSON_TRUE then return true end
  if kind == JSON_NUMBER then return tonumber(node.valuedouble) end
  if kind == JSON_STRING then return ffi.string(node.valuestring) end
  if kind == JSON_ARRAY then
    local result = {}
    local count = jsonlib.cJSON_GetArraySize(node)
    for index = 0, count - 1 do
      result[index + 1] = map_from_node(jsonlib.cJSON_GetArrayItem(node, index))
    end
    return result
  end
  if kind == JSON_OBJECT then
    local result = {}
    local child = node.child
    while child ~= nil do
      result[ffi.string(child.string)] = map_from_node(child)
      child = child.next
    end
    return result
  end
  error('unsupported cJSON node type: ' .. tostring(kind))
end

local function set_c_string(destination, value)
  must(#value < ffi.sizeof(destination), 'record string is too long')
  ffi.copy(destination, value, #value)
  destination[#value] = 0
end

local function object_member(node, key)
  local value = jsonlib.cJSON_GetObjectItemCaseSensitive(node, key)
  if value == nil then error('missing JSON field: ' .. key) end
  return value
end

local function number_member(node, key)
  local value = object_member(node, key)
  if node_kind(value) ~= JSON_NUMBER then error('expected JSON number: ' .. key) end
  return tonumber(value.valuedouble)
end

local function bool_member(node, key)
  local value = object_member(node, key)
  local kind = node_kind(value)
  if kind == JSON_TRUE then return true end
  if kind == JSON_FALSE then return false end
  error('expected JSON boolean: ' .. key)
end

local function string_member(node, key)
  local value = object_member(node, key)
  if node_kind(value) ~= JSON_STRING then error('expected JSON string: ' .. key) end
  return ffi.string(value.valuestring)
end

local function record_from_node(node)
  local result = ffi.new('JsonRecord')
  result.active = bool_member(node, 'active')
  result.count = number_member(node, 'count')
  result.fraction32 = number_member(node, 'fraction32')
  result.fraction64 = number_member(node, 'fraction64')
  result.id = number_member(node, 'id')
  set_c_string(result.label, string_member(node, 'label'))

  local nested = object_member(node, 'nested')
  result.nested.enabled = bool_member(nested, 'enabled')
  set_c_string(result.nested.label, string_member(nested, 'label'))
  result.nested.ratio = number_member(nested, 'ratio')
  local values = object_member(nested, 'values')
  for index = 0, 2 do result.nested.values[index] = tonumber(jsonlib.cJSON_GetArrayItem(values, index).valuedouble) end

  local nullable = object_member(node, 'nullable')
  if node_kind(nullable) ~= JSON_NULL then
    result.nullable_present = true
    result.nullable = tonumber(nullable.valuedouble)
  end
  local samples = object_member(node, 'samples')
  for index = 0, 3 do result.samples[index] = tonumber(jsonlib.cJSON_GetArrayItem(samples, index).valuedouble) end
  local tags = object_member(node, 'tags')
  for index = 0, 2 do
    local tag = jsonlib.cJSON_GetArrayItem(tags, index)
    set_c_string(result.tags[index], ffi.string(tag.valuestring))
  end
  return result
end

local function record_to_map(value)
  local nested_values = {}
  local samples = {}
  local tags = {}
  for index = 0, 2 do
    nested_values[index + 1] = tonumber(value.nested.values[index])
    tags[index + 1] = ffi.string(value.tags[index])
  end
  for index = 0, 3 do samples[index + 1] = tonumber(value.samples[index]) end
  local nullable = NULL
  if value.nullable_present then nullable = tonumber(value.nullable) end
  return {
    active = value.active,
    count = tonumber(value.count),
    fraction32 = tonumber(value.fraction32),
    fraction64 = tonumber(value.fraction64),
    id = tonumber(value.id),
    label = ffi.string(value.label),
    nested = {
      enabled = value.nested.enabled,
      label = ffi.string(value.nested.label),
      ratio = tonumber(value.nested.ratio),
      values = nested_values,
    },
    nullable = nullable,
    samples = samples,
    tags = tags,
  }
end

local function records_equal(left, right)
  if left.active ~= right.active or left.count ~= right.count or
      left.fraction32 ~= right.fraction32 or left.fraction64 ~= right.fraction64 or
      left.id ~= right.id or ffi.string(left.label) ~= ffi.string(right.label) or
      left.nested.enabled ~= right.nested.enabled or
      ffi.string(left.nested.label) ~= ffi.string(right.nested.label) or
      left.nested.ratio ~= right.nested.ratio or
      left.nullable_present ~= right.nullable_present then return false end
  if left.nullable_present and left.nullable ~= right.nullable then return false end
  for index = 0, 2 do
    if left.nested.values[index] ~= right.nested.values[index] or
        ffi.string(left.tags[index]) ~= ffi.string(right.tags[index]) then return false end
  end
  for index = 0, 3 do if left.samples[index] ~= right.samples[index] then return false end end
  return true
end

local function maps_equal(left, right)
  if left == NULL or right == NULL then return left == right end
  if type(left) ~= type(right) then return false end
  if type(left) ~= 'table' then return left == right end
  for key, value in pairs(left) do
    if right[key] == nil or not maps_equal(value, right[key]) then return false end
  end
  for key in pairs(right) do if left[key] == nil then return false end end
  return true
end

local function quote_string(value, output)
  output[#output + 1] = '"'
  for index = 1, #value do
    local byte = value:byte(index)
    if byte == 0x22 then output[#output + 1] = '\\"'
    elseif byte == 0x5c then output[#output + 1] = '\\\\'
    elseif byte == 0x08 then output[#output + 1] = '\\b'
    elseif byte == 0x0c then output[#output + 1] = '\\f'
    elseif byte == 0x0a then output[#output + 1] = '\\n'
    elseif byte == 0x0d then output[#output + 1] = '\\r'
    elseif byte == 0x09 then output[#output + 1] = '\\t'
    elseif byte < 0x20 then output[#output + 1] = string.format('\\u%04x', byte)
    else output[#output + 1] = value:sub(index, index) end
  end
  output[#output + 1] = '"'
end

local function write_json(value, output)
  if value == NULL then
    output[#output + 1] = 'null'
  elseif type(value) == 'boolean' then
    output[#output + 1] = value and 'true' or 'false'
  elseif type(value) == 'number' then
    if value == math.floor(value) then output[#output + 1] = string.format('%.0f', value)
    else output[#output + 1] = string.format('%.17g', value) end
  elseif type(value) == 'string' then
    quote_string(value, output)
  elseif type(value) == 'table' then
    local count = #value
    if count > 0 then
      output[#output + 1] = '['
      for index = 1, count do
        if index > 1 then output[#output + 1] = ',' end
        write_json(value[index], output)
      end
      output[#output + 1] = ']'
    else
      local keys = {}
      for key in pairs(value) do keys[#keys + 1] = key end
      table.sort(keys)
      output[#output + 1] = '{'
      for index, key in ipairs(keys) do
        if index > 1 then output[#output + 1] = ',' end
        quote_string(key, output)
        output[#output + 1] = ':'
        write_json(value[key], output)
      end
      output[#output + 1] = '}'
    end
  else
    error('unsupported JSON value: ' .. type(value))
  end
end

local function serialize(value)
  local output = {}
  write_json(value, output)
  return table.concat(output)
end

local function verify_serialized(actual, expected, kind, index)
  if actual == expected then return end
  local position = 1
  while position <= #actual and position <= #expected and actual:byte(position) == expected:byte(position) do
    position = position + 1
  end
  error(string.format('%s serialization mismatch at row %d byte %d\nexpected: %s\nactual:   %s',
    kind, index, position, expected, actual))
end

local function read_inputs()
  local items = {}
  for line in io.lines('data/records.tsv') do
    local tab = line:find('\t', 1, true)
    if not tab then error('invalid JSON fixture row') end
    local expected = line:sub(tab + 1)
    local parsed = parse_node(expected)
    items[#items + 1] = {expected = expected, map = map_from_node(parsed), record = record_from_node(parsed)}
    jsonlib.cJSON_Delete(parsed)
  end
  if #items ~= RECORDS then error('wrong JSON fixture row count') end
  return items
end

local function main()
  if #arg ~= 1 or (arg[1] ~= 'map' and arg[1] ~= 'record') then error('expected map or record mode') end
  local mode = arg[1]
  local items = read_inputs()
  local json_bytes = 0
  local verified = 0
  for _ = 1, ROUNDS do
    for index, item in ipairs(items) do
      local json_text = ''
      if mode == 'map' then
        local source = item.map
        json_text = serialize(source)
        verify_serialized(json_text, item.expected, 'map', index)
        json_bytes = json_bytes + #json_text
        verified = verified + 1
        local target = nil
        local decoded = parse_node(json_text)
        target = map_from_node(decoded)
        jsonlib.cJSON_Delete(decoded)
        if not maps_equal(source, target) then error('map deserialization mismatch') end
        verified = verified + 1
      else
        local source = item.record
        json_text = serialize(record_to_map(source))
        verify_serialized(json_text, item.expected, 'record', index)
        json_bytes = json_bytes + #json_text
        verified = verified + 1
        local target = nil
        local decoded = parse_node(json_text)
        target = record_from_node(decoded)
        jsonlib.cJSON_Delete(decoded)
        if not records_equal(source, target) then error('record deserialization mismatch') end
        verified = verified + 1
      end
    end
  end
  local operations = #items * ROUNDS
  if verified ~= operations * 2 then error('verification operation count mismatch') end
  io.write(string.format('kind=%s records=%d rounds=%d operations=%d json_bytes=%d verified=%d\n',
    mode, #items, ROUNDS, operations, json_bytes, verified))
end

main()
