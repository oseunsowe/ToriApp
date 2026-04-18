/**
 * SwipeableChatRow — swipe-left to reveal Archive / Mute / Delete actions.
 *
 * Built on react-native-gesture-handler + react-native-reanimated v3.
 * Swipe right-to-left: reveals up to 3 action buttons.
 * Swipe past full width: auto-triggers the primary (leftmost) action.
 */
import { useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SwipeAction {
  label: string;
  icon: string;
  color: string;
  onPress: () => void;
}

interface Props {
  children: React.ReactNode;
  actions?: SwipeAction[];
  onSwipeOpen?: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ACTION_WIDTH   = 72;
const SNAP_THRESHOLD = 40;
const AUTO_THRESHOLD = 0.75; // auto-trigger past 75% of total action width

// ─── Component ────────────────────────────────────────────────────────────────

export function SwipeableChatRow({ children, actions = [], onSwipeOpen }: Props) {
  const totalReveal = actions.length * ACTION_WIDTH;
  const translateX = useSharedValue(0);
  const isOpen = useSharedValue(false);

  const open = useCallback(() => {
    'worklet';
    translateX.value = withSpring(-totalReveal, { damping: 20, stiffness: 200 });
    isOpen.value = true;
    if (onSwipeOpen) runOnJS(onSwipeOpen)();
  }, [totalReveal, translateX, isOpen, onSwipeOpen]);

  const close = useCallback(() => {
    'worklet';
    translateX.value = withSpring(0, { damping: 20, stiffness: 200 });
    isOpen.value = false;
  }, [translateX, isOpen]);

  const triggerAction = useCallback((action: SwipeAction) => {
    close();
    action.onPress();
  }, [close]);

  const pan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onUpdate((e) => {
      if (isOpen.value) {
        // Allow small right-swipe from open state to close
        translateX.value = Math.max(-totalReveal, Math.min(0, -totalReveal + e.translationX));
      } else {
        // Only allow left-swipe to open
        translateX.value = Math.min(0, e.translationX);
      }
    })
    .onEnd((e) => {
      const current = translateX.value;
      const velocity = e.velocityX;

      if (!isOpen.value) {
        // Open if dragged past threshold or flicked left
        if (current < -SNAP_THRESHOLD || velocity < -500) {
          // Auto-trigger primary action if dragged most of the way
          if (current < -totalReveal * AUTO_THRESHOLD && actions.length > 0) {
            runOnJS(triggerAction)(actions[0]);
          } else {
            open();
          }
        } else {
          close();
        }
      } else {
        // Close if flicked right or dragged back past threshold
        if (velocity > 500 || current > -SNAP_THRESHOLD) {
          close();
        } else {
          open();
        }
      }
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const actionsOpacity = useAnimatedStyle(() => ({
    opacity: withTiming(translateX.value < -10 ? 1 : 0, { duration: 150 }),
  }));

  if (!actions.length) {
    return <View>{children}</View>;
  }

  return (
    <View style={styles.wrapper}>
      {/* Actions — rendered behind, revealed as row slides left */}
      <Animated.View style={[styles.actionsContainer, { width: totalReveal }, actionsOpacity]}>
        {actions.map((action, i) => (
          <TouchableOpacity
            key={i}
            style={[styles.actionBtn, { backgroundColor: action.color, width: ACTION_WIDTH }]}
            onPress={() => triggerAction(action)}
            activeOpacity={0.85}
          >
            <Text style={styles.actionIcon}>{action.icon}</Text>
            <Text style={styles.actionLabel}>{action.label}</Text>
          </TouchableOpacity>
        ))}
      </Animated.View>

      {/* Row content — slides left */}
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.row, rowStyle]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
  },
  row: {
    backgroundColor: '#0D0D0D',
    zIndex: 1,
  },
  actionsContainer: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    zIndex: 0,
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  actionIcon: {
    fontSize: 20,
  },
  actionLabel: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: 'DMSans_500Medium',
  },
});
