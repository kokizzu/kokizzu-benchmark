export const PRIME_TARGET = 24_999_999;
export const SEGMENTED_PRIME_TARGET = 199_999_999;

export function expectedPrimeCheckpoints(target) {
  let limit = target + 4096;
  while (true) {
    const composite = new Uint8Array(limit + 1);
    for (let candidate = 3; candidate * candidate <= limit; candidate += 2) {
      if (composite[candidate]) continue;
      for (let multiple = candidate * candidate; multiple <= limit; multiple += candidate * 2) composite[multiple] = 1;
    }
    const checkpoints = [];
    let oddPrimeCount = 0;
    for (let candidate = 3; candidate <= limit; candidate += 2) {
      if (composite[candidate]) continue;
      oddPrimeCount += 1;
      if (oddPrimeCount % 100_000 === 0) checkpoints.push(String(candidate));
      if (candidate > target) return checkpoints;
    }
    limit *= 2;
  }
}
