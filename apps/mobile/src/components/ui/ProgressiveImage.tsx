/**
 * ProgressiveImage — loads a Cloudinary image with a solid colour placeholder.
 *
 * We don't use a blurhash library (native deps complexity) — instead we use the
 * dominant colour returned by the media upload pipeline (`dominantColor`) as a
 * flat placeholder, which is brand-consistent (flat design rule from CLAUDE.md).
 *
 * Props:
 *   uri           — full Cloudinary URL
 *   dominantColor — hex colour for the placeholder (#RRGGBB), default #1A1A1A
 *   width / height — layout dimensions
 *   borderRadius  — optional
 *   style         — extra View styles
 */
import { useState, useCallback } from 'react';
import {
  View,
  Image,
  Animated,
  StyleSheet,
  StyleProp,
  ViewStyle,
} from 'react-native';

interface Props {
  uri: string;
  dominantColor?: string;
  width: number;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  /** If true, shows a shimmer pulse over the placeholder while loading */
  shimmer?: boolean;
}

export function ProgressiveImage({
  uri,
  dominantColor = '#1A1A1A',
  width,
  height,
  borderRadius = 0,
  style,
}: Props) {
  const [loaded, setLoaded] = useState(false);
  const opacity = useState(() => new Animated.Value(0))[0];

  const handleLoad = useCallback(() => {
    setLoaded(true);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [opacity]);

  return (
    <View
      style={[
        styles.container,
        { width, height, borderRadius, backgroundColor: dominantColor },
        style,
      ]}
    >
      {/* Actual image fades in over the placeholder */}
      <Animated.Image
        source={{ uri }}
        style={[styles.image, { width, height, borderRadius, opacity }]}
        onLoad={handleLoad}
        resizeMode="cover"
      />

      {/* Placeholder stays until image fully loaded */}
      {!loaded && (
        <View
          style={[
            StyleSheet.absoluteFill,
            { borderRadius, backgroundColor: dominantColor },
          ]}
        />
      )}
    </View>
  );
}

// ─── Avatar variant ───────────────────────────────────────────────────────────

/**
 * ProgressiveAvatar — circular variant for user/group avatars.
 * Shows initials as fallback when no avatarUrl is provided.
 */
export function ProgressiveAvatar({
  uri,
  initials,
  size,
  dominantColor,
}: {
  uri?: string | null;
  initials: string;
  size: number;
  dominantColor?: string;
}) {
  const [errored, setErrored] = useState(false);

  if (!uri || errored) {
    return (
      <View
        style={[
          styles.avatarFallback,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
      >
        <Animated.Text style={[styles.avatarInitials, { fontSize: size * 0.38 }]}>
          {initials.slice(0, 2).toUpperCase()}
        </Animated.Text>
      </View>
    );
  }

  return (
    <ProgressiveImage
      uri={uri}
      dominantColor={dominantColor}
      width={size}
      height={size}
      borderRadius={size / 2}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  image: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  avatarFallback: {
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: 'Syne_700Bold',
    color: '#00C896',
  },
});
