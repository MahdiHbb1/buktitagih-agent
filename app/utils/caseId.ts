/** Generate a non-enumerable anonymous case/session ID (crypto.randomUUID with safe fallback). */
export function generateCaseId(prefix = 'BT'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
