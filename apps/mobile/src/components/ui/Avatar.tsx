/**
 * Avatar — reusable initials avatar component
 * Consistent styling across chat list and conversation screens
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface Props {
  initials: string;
  size: number;
  backgroundColor?: string;
  color?: string;
}

export const Avatar = React.memo(function Avatar({
  initials,
  size,
  backgroundColor = '#1A1A1A',
  color = '#00C896',
}: Props) {
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
        },
      ]}
    >
      <Text
        style={[
          styles.initial,
          {
            fontSize: size * 0.4,
            color,
          },
        ]}
      >
        {initials.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: 'Syne_700Bold',
  },
});
