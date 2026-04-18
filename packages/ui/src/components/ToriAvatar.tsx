import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { colors, typography } from '../tokens';

interface ToriAvatarProps {
  uri?: string;
  name: string;
  size?: number;
  isOnline?: boolean;
  showRing?: boolean;  // Green ring = new story
  ringSeen?: boolean;  // Gray ring = seen story
}

export function ToriAvatar({
  uri,
  name,
  size = 44,
  isOnline = false,
  showRing = false,
  ringSeen = false,
}: ToriAvatarProps) {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const ringColor = ringSeen ? colors.textMuted : colors.primary;

  return (
    <View style={{ width: size + 4, height: size + 4, alignItems: 'center', justifyContent: 'center' }}>
      {showRing && (
        <View
          style={[
            styles.ring,
            {
              width: size + 4,
              height: size + 4,
              borderRadius: (size + 4) / 2,
              borderColor: ringColor,
            },
          ]}
        />
      )}
      <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
        {uri ? (
          <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
        ) : (
          <Text style={[styles.initials, { fontSize: size * 0.35 }]}>{initials}</Text>
        )}
      </View>
      {isOnline && (
        <View
          style={[
            styles.onlineDot,
            {
              width: size * 0.25,
              height: size * 0.25,
              borderRadius: size * 0.125,
              bottom: 0,
              right: 0,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    position: 'absolute',
    borderWidth: 2,
  },
  avatar: {
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initials: {
    fontFamily: typography.fontBodySemiBold,
    color: colors.primary,
  },
  onlineDot: {
    position: 'absolute',
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.bg,
  },
});
