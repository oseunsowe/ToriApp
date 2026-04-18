/**
 * DisappearingOverlay — countdown ring shown on messages with a TTL.
 *
 * Renders a thin circular arc that drains from full → empty over `expiresAt - now`.
 * When the timer reaches 0, calls `onExpired` so the parent can hide the message.
 *
 * Usage:
 *   <DisappearingOverlay expiresAt={msg.expiresAt} onExpired={() => deleteLocally(msg.id)} />
 */
import { useEffect, useRef, useState } from 'react';
import { View, Animated, StyleSheet } from 'react-native';

interface Props {
  /** ISO timestamp when message should disappear */
  expiresAt: string;
  /** Called once when the countdown reaches 0 */
  onExpired: () => void;
  /** Size of the ring in px (default 18) */
  size?: number;
  /** Ring colour (default Tori Green) */
  color?: string;
}

/** Returns seconds remaining (>=0) */
function secondsLeft(expiresAt: string): number {
  return Math.max(0, (new Date(expiresAt).getTime() - Date.now()) / 1000);
}

export function DisappearingOverlay({
  expiresAt,
  onExpired,
  size = 18,
  color = '#00C896',
}: Props) {
  const totalSeconds = useRef(secondsLeft(expiresAt));
  const [remaining, setRemaining] = useState(secondsLeft(expiresAt));
  const animatedAngle = useRef(new Animated.Value(360)).current;

  useEffect(() => {
    const total = totalSeconds.current;
    if (total <= 0) {
      onExpired();
      return;
    }

    // Animate the arc from 360° → 0° over the remaining duration
    Animated.timing(animatedAngle, {
      toValue: 0,
      duration: total * 1000,
      useNativeDriver: false, // rotation on a border — JS driver needed
    }).start(({ finished }) => {
      if (finished) onExpired();
    });

    // Update the numeric counter every second
    const interval = setInterval(() => {
      const secs = secondsLeft(expiresAt);
      setRemaining(secs);
      if (secs <= 0) clearInterval(interval);
    }, 1000);

    return () => {
      clearInterval(interval);
      animatedAngle.stopAnimation();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt]);

  const r = size / 2;
  const trackWidth = Math.max(2, size * 0.12);
  const innerSize = size - trackWidth * 2;

  // Rotation: animatedAngle drives the visible arc percentage via a clip trick
  const rotate = animatedAngle.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  });

  const label = remaining > 3600
    ? `${Math.ceil(remaining / 3600)}h`
    : remaining > 60
    ? `${Math.ceil(remaining / 60)}m`
    : `${Math.ceil(remaining)}s`;

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      {/* Track (full grey ring) */}
      <View
        style={[
          styles.track,
          {
            width: size,
            height: size,
            borderRadius: r,
            borderWidth: trackWidth,
            borderColor: '#2A2A2A',
          },
        ]}
      />

      {/* Progress arc — rotating clip overlay */}
      <Animated.View
        style={[
          styles.arc,
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
            borderWidth: trackWidth,
            borderColor: color,
            transform: [{ rotate }],
          },
        ]}
      />

      {/* Time label */}
      <View style={[styles.labelWrap, { width: size, height: size }]}>
        <Animated.Text
          style={[styles.label, { fontSize: size * 0.26, color }]}
        >
          {label}
        </Animated.Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
  },
  arc: {
    position: 'absolute',
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
  },
  labelWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: 'DMSans_600SemiBold',
  },
});
