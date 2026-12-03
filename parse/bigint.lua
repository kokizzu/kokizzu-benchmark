local COUNT, BASE, MOD = 496, 10000, 1000000007
local REPETITIONS = 1000
local WIDTHS, PAIR_COUNTS = {128, 256, 512, 1024, 2048}, {256, 128, 64, 32, 16}
local function zero() return {n = 0, d = {}} end
local function trim(x) while x.n > 0 and x.d[x.n] == 0 do x.d[x.n] = nil; x.n = x.n - 1 end end
local function parse_big(s)
  local x = zero()
  local finish = #s
  while finish > 0 do
    local start = math.max(1, finish - 3)
    x.n = x.n + 1
    x.d[x.n] = tonumber(s:sub(start, finish))
    finish = start - 1
  end
  trim(x)
  return x
end
local function copy(x)
  local r = zero(); r.n = x.n
  for i = 1, x.n do r.d[i] = x.d[i] end
  return r
end
local function cmp(a, b)
  if a.n ~= b.n then return a.n < b.n and -1 or 1 end
  for i = a.n, 1, -1 do if a.d[i] ~= b.d[i] then return a.d[i] < b.d[i] and -1 or 1 end end
  return 0
end
local function add_small(x, value)
  local i = 1
  while value > 0 do
    if i > x.n then x.n = i; x.d[i] = 0 end
    local current = x.d[i] + value
    x.d[i] = current % BASE
    value = math.floor(current / BASE)
    i = i + 1
  end
end
local function mul_small(x, value)
  if value == 0 or x.n == 0 then x.n = 0; x.d = {}; return end
  local carry = 0
  for i = 1, x.n do
    local current = x.d[i] * value + carry
    x.d[i] = current % BASE
    carry = math.floor(current / BASE)
  end
  if carry > 0 then x.n = x.n + 1; x.d[x.n] = carry end
end
local function div_small(x, value)
  local carry = 0
  for i = x.n, 1, -1 do
    local current = carry * BASE + x.d[i]
    x.d[i] = math.floor(current / value)
    carry = current % value
  end
  trim(x)
  return carry
end
local function add(a, b)
  local r = zero(); local n = math.max(a.n, b.n); local carry = 0
  for i = 1, n do
    local current = carry + (a.d[i] or 0) + (b.d[i] or 0)
    r.d[i] = current % BASE; carry = math.floor(current / BASE)
  end
  r.n = n
  if carry > 0 then r.n = n + 1; r.d[r.n] = carry end
  return r
end
local function sub(a, b)
  local r = zero(); local borrow = 0
  for i = 1, a.n do
    local current = a.d[i] - (b.d[i] or 0) - borrow
    if current < 0 then current = current + BASE; borrow = 1 else borrow = 0 end
    r.d[i] = current
  end
  r.n = a.n; trim(r); return r
end
local function mul(a, b)
  local r = zero()
  if a.n == 0 or b.n == 0 then return r end
  r.n = a.n + b.n
  for i = 1, r.n do r.d[i] = 0 end
  for i = 1, a.n do
    local carry = 0
    for j = 1, b.n do
      local k = i + j - 1
      local current = r.d[k] + a.d[i] * b.d[j] + carry
      r.d[k] = current % BASE; carry = math.floor(current / BASE)
    end
    local k = i + b.n
    while carry > 0 do
      local current = r.d[k] + carry
      r.d[k] = current % BASE; carry = math.floor(current / BASE); k = k + 1
    end
  end
  trim(r); return r
end
local function divmod(a, b)
  if b.n == 0 then error('division by zero') end
  local t = copy(a); local bits = {}
  while t.n > 0 do bits[#bits + 1] = div_small(t, 2) end
  local q, rem = zero(), zero()
  for i = #bits, 1, -1 do
    mul_small(q, 2); mul_small(rem, 2); add_small(rem, bits[i])
    if cmp(rem, b) >= 0 then rem = sub(rem, b); add_small(q, 1) end
  end
  return q, rem
end
local function mod_big(x)
  local rem = 0
  for i = x.n, 1, -1 do rem = (rem * BASE + x.d[i]) % MOD end
  return rem
end
local pairs = {}
for line in io.lines('data/bigint.tsv') do
  local a, b = line:match('^(%d+)\t(%d+)$')
  if not b then error('bad bigint row') end
  pairs[#pairs + 1] = {parse_big(a), parse_big(b)}
end
if #pairs ~= COUNT then error('wrong bigint input size') end
local offset = 1
for group = 1, #WIDTHS do
  local sums = {0, 0, 0, 0}
  for repetition = 1, REPETITIONS do
    for i = offset, offset + PAIR_COUNTS[group] - 1 do
      local a, b = pairs[i][1], pairs[i][2]
      local added, product = add(a, b), mul(a, b)
      local quotient, remainder = divmod(a, b)
      local values = {added, product, quotient, remainder}
      for j = 1, 4 do sums[j] = (sums[j] + mod_big(values[j])) % MOD end
    end
  end
  io.write(string.format('bits=%d add=%.0f mul=%.0f div=%.0f rem=%.0f\n', WIDTHS[group], sums[1], sums[2], sums[3], sums[4]))
  offset = offset + PAIR_COUNTS[group]
end
