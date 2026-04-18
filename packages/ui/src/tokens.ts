/**
 * Toriapp design tokens — sourced from official brand assets (assets/ folder).
 * Source of truth for all colors, spacing, and typography.
 *
 * BRAND RULE: Clean & Flat — No gradients, shadows, or effects.
 * Logo: Speech bubble with # symbol (₦ negative space) = Fintech Meets Messaging.
 * Confirmed hex values from Color_code.JPG asset.
 */

export const colors = {
  // Official brand palette (Color_code.JPG)
  primary: '#00C896',     // "Tori Green" — HSL: 165°, 100%, 39% — RGB: 0, 200, 150
  bg: '#0D0D0D',          // "Midnight" — HSL: 0°, 0%, 5% — RGB: 13, 13, 13
  white: '#FFFFFF',       // "Pure White" — accent

  // Extended palette (consistent with brand)
  surface: '#1A1A1A',     // Card background
  surface2: '#252525',    // Elevated surface
  separator: '#2A2A2A',   // Subtle dividers (0.5px)
  text: '#FFFFFF',        // Primary text
  textMuted: '#9B9B9B',   // Secondary text
  textDim: '#555555',     // Disabled / placeholder
  danger: '#FF4B4B',      // Delete / Error
  warning: '#FFB74D',     // Caution
  success: '#00C896',     // Same as primary
  overlay: 'rgba(0,0,0,0.6)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radii = {
  sm: 8,
  card: 16,
  bubble: 18,
  pill: 100,
} as const;

export const typography = {
  fontDisplay: 'Syne_700Bold',    // Syne Bold — headings
  fontBody: 'DMSans_400Regular',  // DM Sans — body
  fontBodyMedium: 'DMSans_500Medium',
  fontBodySemiBold: 'DMSans_600SemiBold',
  sizes: {
    xs: 10,
    sm: 12,
    md: 14,
    base: 15,
    lg: 18,
    xl: 20,
    xxl: 24,
    display: 28,
  },
} as const;

/**
 * Brand rule: "Clean & Flat — No gradients, shadows, or effects."
 * Avoid shadows in UI. Only use borders and flat color contrast.
 * This object is kept for rare exceptions (e.g., overlays) — use sparingly.
 */
export const shadows = {
  none: {},
} as const;
