/**
 * Phone number utilities (client-side)
 *
 * Uses libphonenumber-js for parsing/validation.
 * Mirrors the server-side utils in packages/shared — but client-side only
 * (no Node.js crypto; hashing is done server-side after transmission).
 */
import { parsePhoneNumber, isValidPhoneNumber, AsYouType } from 'libphonenumber-js';

const DEFAULT_REGION = 'NG'; // Nigeria

/** Validate a phone number (accepts +234 or 0 prefix) */
export function isValidNigerianPhone(raw: string): boolean {
  try {
    return isValidPhoneNumber(raw, DEFAULT_REGION);
  } catch {
    return false;
  }
}

/**
 * Normalize to E.164 format (+2348012345678)
 * Handles:
 *   "08012345678"   → "+2348012345678"
 *   "+2348012345678" → "+2348012345678"
 *   "2348012345678"  → "+2348012345678"
 */
export function normalizePhone(raw: string): string | null {
  try {
    const cleaned = raw.trim().replace(/\s+/g, '');
    const parsed = parsePhoneNumber(cleaned, DEFAULT_REGION);
    if (!parsed?.isValid()) return null;
    return parsed.format('E.164');
  } catch {
    return null;
  }
}

/** Format for display: +234 801 234 5678 */
export function formatPhoneDisplay(e164: string): string {
  try {
    const parsed = parsePhoneNumber(e164);
    return parsed?.formatInternational() ?? e164;
  } catch {
    return e164;
  }
}

/** Mask for privacy display: +234801***4567 */
export function maskPhone(e164: string): string {
  if (e164.length < 8) return e164;
  const prefix = e164.slice(0, 7); // +234801
  const suffix = e164.slice(-4);   // 4567
  return `${prefix}***${suffix}`;
}

/**
 * As-you-type formatter — returns formatted string as user types.
 * Use in phone input field onChange.
 */
export function formatAsYouType(partial: string): string {
  const formatter = new AsYouType(DEFAULT_REGION);
  return formatter.input(partial);
}

/** Extract the national number (without country code) for display */
export function getNationalNumber(e164: string): string {
  try {
    const parsed = parsePhoneNumber(e164);
    return parsed?.nationalNumber ?? e164;
  } catch {
    return e164;
  }
}

/** Nigerian carrier detection (best-effort by number prefix) */
export type NigerianCarrier = 'MTN' | 'Airtel' | 'Glo' | '9mobile' | 'Unknown';

const CARRIER_PREFIXES: Record<string, NigerianCarrier> = {
  '0803': 'MTN', '0806': 'MTN', '0703': 'MTN', '0706': 'MTN', '0813': 'MTN',
  '0816': 'MTN', '0810': 'MTN', '0814': 'MTN', '0903': 'MTN', '0906': 'MTN',
  '0802': 'Airtel', '0808': 'Airtel', '0708': 'Airtel', '0812': 'Airtel',
  '0701': 'Airtel', '0901': 'Airtel', '0902': 'Airtel', '0904': 'Airtel',
  '0907': 'Airtel', '0912': 'Airtel',
  '0805': 'Glo', '0807': 'Glo', '0705': 'Glo', '0815': 'Glo',
  '0811': 'Glo', '0905': 'Glo',
  '0809': '9mobile', '0818': '9mobile', '0817': '9mobile', '0909': '9mobile',
  '0908': '9mobile',
};

export function detectCarrier(e164: string): NigerianCarrier {
  try {
    const parsed = parsePhoneNumber(e164, 'NG');
    if (!parsed || parsed.country !== 'NG') return 'Unknown';
    const national = `0${parsed.nationalNumber.slice(0, 3)}`;
    return CARRIER_PREFIXES[national] ?? 'Unknown';
  } catch {
    return 'Unknown';
  }
}
