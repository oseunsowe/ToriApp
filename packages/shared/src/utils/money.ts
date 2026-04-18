import type { Kobo } from '../types/wallet';

/**
 * Convert Naira (NGN) to Kobo.
 * Always use this — never store floats.
 */
export function ngnToKobo(naira: number): Kobo {
  return Math.round(naira * 100);
}

/**
 * Convert Kobo to Naira for display.
 */
export function koboToNgn(kobo: Kobo): number {
  return kobo / 100;
}

/**
 * Format Kobo amount as a display string.
 * formatAmount(500000) → "₦5,000.00"
 */
export function formatAmount(kobo: Kobo): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
  }).format(koboToNgn(kobo));
}

/**
 * Format Kobo amount as a compact string for chat bubbles.
 * formatAmountCompact(500000) → "₦5,000"
 */
export function formatAmountCompact(kobo: Kobo): string {
  const naira = koboToNgn(kobo);
  if (naira >= 1_000_000) return `₦${(naira / 1_000_000).toFixed(1)}M`;
  if (naira >= 1_000) return `₦${(naira / 1_000).toFixed(0)}k`;
  return `₦${naira.toFixed(0)}`;
}
