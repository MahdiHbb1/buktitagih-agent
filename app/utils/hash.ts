/** Format long SHA-256 digests into compact readable labels while preserving full copyable value. */
export function formatShortHash(hash: string): string {
  const clean = (hash || '').trim();
  if (clean.length <= 14) return clean;
  return `${clean.slice(0, 8)}...${clean.slice(-4)}`;
}
