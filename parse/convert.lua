local ffi = require('ffi')
ffi.cdef[[
int snprintf(char *str, size_t size, const char *format, ...);
long long strtoll(const char *nptr, char **endptr, int base);
]]

local COUNT = 10000
local values32, values64, scaled = {}, {}, {}
for line in io.lines('data/conversions.tsv') do
  local a, b, c = line:match('^(%-?%d+)\t(%-?%d+)\t(%d+)$')
  if not c then error('bad conversion row') end
  values32[#values32 + 1] = tonumber(a)
  values64[#values64 + 1] = ffi.new('int64_t', tonumber(b))
  scaled[#scaled + 1] = tonumber(c)
end
if #values32 ~= COUNT then error('wrong conversion input size') end

local function int64_text(value)
  local buf = ffi.new('char[32]')
  if ffi.C.snprintf(buf, 32, '%lld', value) < 0 then error('int64 format failed') end
  return ffi.string(buf)
end
local text32, text64, textf32, textf64 = {}, {}, {}, {}
local chars32, chars64, charsf32, charsf64 = 0, 0, 0, 0
local sum32, sumf32, sumf64 = 0, 0, 0
local sum64 = ffi.new('int64_t', 0)
for batch = 1, 16 do
  text32, text64, textf32, textf64 = {}, {}, {}, {}
  chars32, chars64, charsf32, charsf64 = 0, 0, 0, 0
  sum32, sumf32, sumf64 = 0, 0, 0
  sum64 = ffi.new('int64_t', 0)
for i = 1, COUNT do
  text32[i] = string.format('%d', values32[i])
  text64[i] = int64_text(values64[i])
  local f32 = tonumber(ffi.new('float', scaled[i] / 100000.0))
  textf32[i] = string.format('%.5f', f32)
  textf64[i] = string.format('%.5f', scaled[i] / 100000.0)
  chars32 = chars32 + #text32[i]; chars64 = chars64 + #text64[i]
  charsf32 = charsf32 + #textf32[i]; charsf64 = charsf64 + #textf64[i]
end
for i = 1, COUNT do
  sum32 = sum32 + tonumber(text32[i])
  sum64 = sum64 + ffi.C.strtoll(text64[i], nil, 10)
  local p32 = tonumber(ffi.new('float', tonumber(textf32[i])))
  local p64 = tonumber(textf64[i])
  sumf32 = sumf32 + math.floor(p32 * 100000.0 + 0.5)
  sumf64 = sumf64 + math.floor(p64 * 100000.0 + 0.5)
end
end
io.write(string.format('i32_chars=%d i32_sum=%d i64_chars=%d i64_sum=%s f32_chars=%d f32_scaled_sum=%d f64_chars=%d f64_scaled_sum=%d\n', chars32, sum32, chars64, int64_text(sum64), charsf32, sumf32, charsf64, sumf64))
