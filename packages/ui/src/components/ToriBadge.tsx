import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography } from '../tokens';

interface ToriBadgeProps {
  count: number;
  max?: number;
}

export function ToriBadge({ count, max = 99 }: ToriBadgeProps) {
  if (count <= 0) return null;

  const label = count > max ? `${max}+` : String(count);
  const isSmall = label.length === 1;

  return (
    <View style={[styles.badge, isSmall ? styles.small : styles.wide]}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.primary,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
  },
  small: {
    width: 18,
  },
  wide: {},
  text: {
    fontFamily: typography.fontBodySemiBold,
    fontSize: typography.sizes.xs,
    color: '#0D0D0D',
    lineHeight: 14,
  },
});
