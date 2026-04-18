import React from 'react';
import { View, StyleSheet, ViewProps } from 'react-native';
import { colors, radii, spacing, shadows } from '../tokens';

interface ToriCardProps extends ViewProps {
  elevated?: boolean;
  greenEdge?: boolean;  // Left green border accent (Wallet strip style)
}

export function ToriCard({ children, elevated = false, greenEdge = false, style, ...props }: ToriCardProps) {
  return (
    <View
      style={[
        styles.card,
        elevated && styles.elevated,
        greenEdge && styles.greenEdge,
        elevated && shadows.card,
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: spacing.md,
  },
  elevated: {
    backgroundColor: colors.surface2,
  },
  greenEdge: {
    borderLeftWidth: 2,
    borderLeftColor: colors.primary,
  },
});
