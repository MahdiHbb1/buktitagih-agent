/**
 * Client-side preview redaction mirroring agent-service/app/services/redactor.py.
 * Case-insensitive literal masking plus normalized Indonesian phone variants.
 */

const REDACTED_TOKEN = '[DISENSOR]';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPhonePatterns(value: string): RegExp[] {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 7) return [];
  const localBody = digits.startsWith('62')
    ? digits.slice(2)
    : digits.startsWith('0')
      ? digits.slice(1)
      : digits;
  if (localBody.length < 6) return [];
  const spacedDigits = localBody
    .split('')
    .map((ch) => escapeRegExp(ch))
    .join('[\\s-]*');
  return [new RegExp(`(?:\\+?62[\\s-]*|0)${spacedDigits}`, 'gi')];
}

export function applyPreviewRedaction(text: string, values: string[]): string {
  if (!text || values.length === 0) return text;
  let result = text;
  const cleaned = [...new Set(values.map((v) => v.trim()).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  for (const value of cleaned) {
    for (const phoneRe of buildPhonePatterns(value)) {
      result = result.replace(phoneRe, REDACTED_TOKEN);
    }
    result = result.replace(new RegExp(escapeRegExp(value), 'gi'), REDACTED_TOKEN);
  }
  return result;
}
