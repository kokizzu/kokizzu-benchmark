local COUNT, MOD = 496, 1000000007
local REPETITIONS = 1000
local WIDTHS, PAIR_COUNTS = {128, 256, 512, 1024, 2048}, {256, 128, 64, 32, 16}
local luaPath = package.path
package.path = ''
local bigint = require('bigint')
package.path = luaPath
local modulus, zero = bigint:new(MOD), bigint:new(0)

local function checksum(value)
  local reduced = value % modulus
  return reduced:tonumber()
end

local pairs = {}
for line in io.lines('data/bigint.tsv') do
  local left, right = line:match('^(%d+)\t(%d+)$')
  if not right then error('bad bigint row') end
  local a, b = bigint:new(left), bigint:new(right)
  if b == zero then error('division by zero input') end
  pairs[#pairs + 1] = {a, b}
end
if #pairs ~= COUNT then error('wrong bigint input size') end

local offset = 1
for group = 1, #WIDTHS do
  local sums = {0, 0, 0, 0}
  local finish = offset + PAIR_COUNTS[group] - 1
  for repetition = 1, REPETITIONS do
    for i = offset, finish do
      local a, b = pairs[i][1], pairs[i][2]
      sums[1] = (sums[1] + checksum(a + b)) % MOD
      sums[2] = (sums[2] + checksum(a * b)) % MOD
      sums[3] = (sums[3] + checksum(a / b)) % MOD
      sums[4] = (sums[4] + checksum(a % b)) % MOD
    end
  end
  io.write(string.format('bits=%d add=%.0f mul=%.0f div=%.0f rem=%.0f\n', WIDTHS[group], sums[1], sums[2], sums[3], sums[4]))
  offset = finish + 1
end
