import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const requestedMode = process.argv[2] ?? 'plan';
const segmentedOnly = requestedMode.startsWith('segmented-');
const mode = segmentedOnly ? requestedMode.slice('segmented-'.length) : requestedMode;
const configName = segmentedOnly ? 'SEGMENTED_PRIME_TARGET' : 'PRIME_TARGET';
const requestedTarget = Number((process.argv[3] ?? (segmentedOnly ? '199999999' : '24999999')).replaceAll('_', ''));
const extensions = new Set(['.c', '.cc', '.cpp', '.cr', '.cs', '.dart', '.go', '.goose', '.java', '.jl', '.js', '.lua', '.nim', '.php', '.py', '.rb', '.rs', '.v', '.vb', '.zig']);
const configPath = path.join(root, 'scripts/prime-workload-config.mjs');
const configText = fs.readFileSync(configPath, 'utf8');
const configMatch = configText.match(new RegExp(`export const ${configName} = ([\\d_]+);`));

if (!['plan', 'apply', 'verify'].includes(mode)) throw new Error('usage: resize-prime-workload.mjs plan|apply|verify|segmented-plan|segmented-apply|segmented-verify [target]');
if (!Number.isSafeInteger(requestedTarget) || requestedTarget < 3) throw new Error(`invalid target: ${process.argv[3]}`);
if (!configMatch) throw new Error(`${configName} is missing from scripts/prime-workload-config.mjs`);

const configuredTarget = Number(configMatch[1].replaceAll('_', ''));
if (mode === 'verify' && configuredTarget !== requestedTarget) {
  throw new Error(`configured target is ${configuredTarget}; expected ${requestedTarget}`);
}

function parseInteger(token) {
  return Number(token.replaceAll('_', ''));
}

function formatInteger(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '_');
}

function integerTokens(text) {
  return [...text.matchAll(/(?<![A-Za-z0-9_])[\d][\d_]*(?![A-Za-z0-9_])/g)];
}

function targetCount(text, target) {
  return integerTokens(text).filter((match) => parseInteger(match[0]) === target).length;
}

function primeSourcePaths() {
  return fs.readdirSync(path.join(root, 'prime'), { withFileTypes: true })
    .filter((entry) => entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase()) &&
      (!segmentedOnly || /^prime[-_]segmented\./i.test(entry.name)))
    .map((entry) => `prime/${entry.name}`)
    .sort();
}

const sourcePaths = primeSourcePaths();
const sourceContents = new Map(sourcePaths.map((relative) => [relative, fs.readFileSync(path.join(root, relative), 'utf8')]));
for (const [relative, text] of sourceContents) {
  const count = targetCount(text, configuredTarget);
  if (count !== 1) throw new Error(`${relative}: expected one ${configuredTarget} target, found ${count}`);
}

function requiredOddBasePrimeCapacity(target) {
  const limit = Math.floor(Math.sqrt(target + 32_768 * 2));
  const composite = new Uint8Array(limit + 1);
  let count = 0;
  for (let candidate = 3; candidate <= limit; candidate += 2) {
    if (composite[candidate]) continue;
    count += 1;
    if (candidate * candidate <= limit) {
      for (let multiple = candidate * candidate; multiple <= limit; multiple += candidate * 2) composite[multiple] = 1;
    }
  }
  return Math.ceil((count + 16) / 100) * 100;
}

const capacity = segmentedOnly
  ? requiredOddBasePrimeCapacity(requestedTarget)
  : Math.ceil((requestedTarget / Math.log(requestedTarget) * 1.35) / 100_000) * 100_000;
const capacityPaths = segmentedOnly ? ['prime/prime-segmented.zig'] : ['prime/prime-division.zig', 'prime/prime.v'];
const capacityPatterns = segmentedOnly
  ? new Map([['prime/prime-segmented.zig', /(const base_primes = try allocator\.alloc\(usize, )([\d_]+)(\);)/]])
  : new Map([
    ['prime/prime-division.zig', /(const prime_capacity: usize = )([\d_]+)(;)/],
    ['prime/prime.v', /(primes := \[\]int\{cap: )([\d_]+)(\})/],
  ]);
const capacityContents = new Map();
for (const relative of capacityPaths) {
  const text = sourceContents.get(relative);
  const match = text.match(capacityPatterns.get(relative));
  if (!match) throw new Error(`${relative}: fixed prime storage capacity declaration not found`);
  capacityContents.set(relative, { current: parseInteger(match[2]), pattern: capacityPatterns.get(relative) });
}

function formatTargetInSource(text, from, to) {
  return text.replace(/(?<![A-Za-z0-9_])[\d][\d_]*(?![A-Za-z0-9_])/g, (token) => {
    if (parseInteger(token) !== from) return token;
    return token.includes('_') ? formatInteger(to) : String(to);
  });
}

function withCapacity(text, relative) {
  const { pattern } = capacityContents.get(relative);
  return text.replace(pattern, (_whole, before, _old, after) => `${before}${formatInteger(capacity)}${after}`);
}

if (mode === 'plan') {
  if (requestedTarget === configuredTarget) throw new Error('new target must differ from the configured target');
  process.stdout.write(`${segmentedOnly ? 'Segmented-sieve' : 'Prime'} target: ${configuredTarget.toLocaleString('en-US')} → ${requestedTarget.toLocaleString('en-US')} (${(requestedTarget / configuredTarget).toFixed(2)}×)\n`);
  process.stdout.write(`Source implementations: ${sourcePaths.length}; each has exactly one matching target literal.\n`);
  for (const relative of sourcePaths) process.stdout.write(`- ${relative}\n`);
  process.stdout.write('Fixed storage updates:\n');
  for (const relative of capacityPaths) {
    const current = capacityContents.get(relative).current;
    process.stdout.write(`- ${relative}: ${current.toLocaleString('en-US')} → ${capacity.toLocaleString('en-US')} slots\n`);
  }
  process.stdout.write(`The runner checkpoint validation and README description use ${configName} from the shared config.\n`);
  process.stdout.write('No files changed.\n');
} else if (mode === 'apply') {
  if (requestedTarget === configuredTarget) throw new Error('new target must differ from the configured target');
  const updated = new Map();
  for (const [relative, text] of sourceContents) updated.set(relative, formatTargetInSource(text, configuredTarget, requestedTarget));
  for (const relative of capacityPaths) updated.set(relative, withCapacity(updated.get(relative), relative));
  const newConfig = configText.replace(new RegExp(`(export const ${configName} = )[\\d_]+(;)`), (_whole, before, after) => `${before}${formatInteger(requestedTarget)}${after}`);
  if (newConfig === configText) throw new Error('could not update PRIME_TARGET in shared config');
  for (const [relative, text] of updated) fs.writeFileSync(path.join(root, relative), text);
  fs.writeFileSync(configPath, newConfig);
  process.stdout.write(`Updated ${updated.size} ${segmentedOnly ? 'segmented-sieve' : 'prime'} sources and ${configName} to ${requestedTarget.toLocaleString('en-US')}.\n`);
  for (const relative of capacityPaths) process.stdout.write(`- ${relative}: capacity ${capacity.toLocaleString('en-US')}\n`);
} else {
  if (sourcePaths.length === 0) throw new Error('no prime source files found');
  for (const [relative, text] of sourceContents) {
    const count = targetCount(text, requestedTarget);
    if (count !== 1) throw new Error(`${relative}: expected one ${requestedTarget} target, found ${count}`);
  }
  for (const relative of capacityPaths) {
    const match = sourceContents.get(relative).match(capacityPatterns.get(relative));
    if (!match || parseInteger(match[2]) < capacity) throw new Error(`${relative}: capacity is below the required ${capacity}`);
  }
  process.stdout.write(`Verified ${sourcePaths.length} prime source implementations and fixed storage capacities at target ${requestedTarget.toLocaleString('en-US')}.\n`);
}
