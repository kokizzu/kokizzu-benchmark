export function toolchainVersionMatches(record, toolchainId, version) {
  const savedVersion = record.version ?? record.compiler ?? record.compilerVersion ?? '';
  return record.toolchainId === toolchainId && savedVersion === (version ?? '');
}
