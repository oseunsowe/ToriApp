/**
 * Mask phone number for logs and display.
 * +2348012345678 → +234801***5678
 */
export function maskPhone(phone: string): string {
  return phone.replace(/(\+234\d{3})\d{3}(\d{4})/, '$1***$2');
}

/**
 * Normalize a Nigerian phone number to E.164 (+234...) format.
 * Handles: 08012345678, 8012345678, +2348012345678
 */
export function normalizeNigerianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');

  if (digits.startsWith('234') && digits.length === 13) {
    return `+${digits}`;
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return `+234${digits.slice(1)}`;
  }
  if (digits.length === 10) {
    return `+234${digits}`;
  }

  throw new Error(`Cannot normalize phone number: ${maskPhone(raw)}`);
}

/**
 * Hash a phone number for contact sync / storage.
 * Uses SHA-256 — deterministic, one-way.
 */
export async function hashPhone(phone: string): Promise<string> {
  const normalized = normalizeNigerianPhone(phone);
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}
