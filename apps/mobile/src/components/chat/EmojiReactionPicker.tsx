/**
 * EmojiReactionPicker — long-press bubble to react.
 *
 * Shows a floating row of quick-react emojis + a "more" button.
 * Dismisses on outside tap via a transparent backdrop.
 *
 * Usage:
 *   <EmojiReactionPicker
 *     visible={pickerVisible}
 *     anchor={{ x, y }}          // position of the long-pressed bubble
 *     isMine={true}
 *     existingEmoji="👍"          // current user's reaction, if any
 *     onReact={(emoji) => …}
 *     onUnreact={() => …}
 *     onDismiss={() => …}
 *     onMorePress={() => …}       // open full emoji keyboard
 *   />
 */
import {
  View, Text, TouchableOpacity, Modal, StyleSheet,
  TouchableWithoutFeedback, Animated, useWindowDimensions,
} from 'react-native';
import { useEffect, useRef } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Anchor {
  x: number;  // left edge of bubble
  y: number;  // top edge of bubble
  width: number;
  isMine: boolean;
}

interface Props {
  visible: boolean;
  anchor: Anchor | null;
  existingEmoji?: string | null;
  onReact: (emoji: string) => void;
  onUnreact: () => void;
  onDismiss: () => void;
  onMorePress?: () => void;
}

// ─── Quick-react set ──────────────────────────────────────────────────────────

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

// ─── Component ────────────────────────────────────────────────────────────────

export function EmojiReactionPicker({
  visible, anchor, existingEmoji, onReact, onUnreact, onDismiss, onMorePress,
}: Props) {
  const { width: screenWidth } = useWindowDimensions();
  const scale = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, damping: 15, stiffness: 300 }),
        Animated.timing(opacity, { toValue: 1, duration: 120, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(scale, { toValue: 0, duration: 100, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 100, useNativeDriver: true }),
      ]).start();
    }
  }, [visible, scale, opacity]);

  if (!anchor) return null;

  // Position the picker above the bubble, clamped within screen bounds
  const PICKER_WIDTH = QUICK_EMOJIS.length * 44 + 44 + 16; // emojis + more + padding
  const PICKER_HEIGHT = 52;
  const PICKER_MARGIN = 8;

  let left = anchor.isMine
    ? anchor.x + anchor.width - PICKER_WIDTH
    : anchor.x;

  // Clamp to screen
  left = Math.max(8, Math.min(left, screenWidth - PICKER_WIDTH - 8));
  const top = anchor.y - PICKER_HEIGHT - PICKER_MARGIN;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onDismiss}>
      <TouchableWithoutFeedback onPress={onDismiss}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.picker,
                { left, top, transform: [{ scale }], opacity },
              ]}
            >
              {QUICK_EMOJIS.map((emoji) => {
                const isActive = existingEmoji === emoji;
                return (
                  <TouchableOpacity
                    key={emoji}
                    style={[styles.emojiBtn, isActive && styles.emojiBtnActive]}
                    onPress={() => {
                      isActive ? onUnreact() : onReact(emoji);
                      onDismiss();
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.emoji}>{emoji}</Text>
                    {isActive && <View style={styles.activeRing} />}
                  </TouchableOpacity>
                );
              })}

              {/* More button */}
              <TouchableOpacity
                style={styles.moreBtn}
                onPress={() => { onDismiss(); onMorePress?.(); }}
                activeOpacity={0.7}
              >
                <Text style={styles.moreIcon}>＋</Text>
              </TouchableOpacity>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

// ─── Hook — manages picker state for a single message ────────────────────────

import { useState, useCallback } from 'react';

interface PickerState {
  visible: boolean;
  anchor: Anchor | null;
  messageId: string | null;
}

export function useEmojiPicker() {
  const [state, setState] = useState<PickerState>({
    visible: false,
    anchor: null,
    messageId: null,
  });

  const open = useCallback((messageId: string, anchor: Anchor) => {
    setState({ visible: true, anchor, messageId });
  }, []);

  const close = useCallback(() => {
    setState((s) => ({ ...s, visible: false }));
  }, []);

  return { pickerState: state, openPicker: open, closePicker: close };
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  picker: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 28,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 2,
    // Flat — no shadow (brand rule)
  },
  emojiBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiBtnActive: {
    backgroundColor: '#00C89620',
  },
  emoji: {
    fontSize: 24,
  },
  activeRing: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#00C896',
  },
  moreBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2A2A2A',
    marginLeft: 2,
  },
  moreIcon: {
    color: '#888888',
    fontSize: 18,
    fontFamily: 'DMSans_400Regular',
  },
});
