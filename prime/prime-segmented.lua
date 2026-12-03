local target = 199999999
local segment_odds = 32768
local ceiling = target + segment_odds * 2
local base_primes = {3}
local candidate = 5
while candidate * candidate <= ceiling do
  local is_prime = true
  for _, prime in ipairs(base_primes) do
    if prime * prime > candidate then break end
    if candidate % prime == 0 then is_prime = false; break end
  end
  if is_prime then base_primes[#base_primes + 1] = candidate end
  candidate = candidate + 2
end

local composite = {}
for index = 1, segment_odds do composite[index] = false end
local segment_low = 3
local prime_count = 0
while true do
  local segment_high = math.min(segment_low + (segment_odds - 1) * 2, ceiling)
  local candidate_count = math.floor((segment_high - segment_low) / 2) + 1
  for index = 1, candidate_count do composite[index] = false end
  for _, prime in ipairs(base_primes) do
    local square = prime * prime
    if square > segment_high then break end
    local first = math.floor((segment_low + prime - 1) / prime) * prime
    if first < square then first = square end
    if first % 2 == 0 then first = first + prime end
    local index = math.floor((first - segment_low) / 2) + 1
    while index <= candidate_count do
      composite[index] = true
      index = index + prime
    end
  end
  for index = 1, candidate_count do
    if not composite[index] then
      local prime = segment_low + (index - 1) * 2
      prime_count = prime_count + 1
      if prime_count % 100000 == 0 then print(prime) end
      if prime > target then os.exit(0) end
    end
  end
  segment_low = segment_high + 2
end
