/**
 * MessageActionsSheet — WhatsApp-inspired two-part long-press overlay.
 *
 * Visual layout:
 *   ┌─────────────────────────────┐  ← floating emoji pill (top)
 *   │ 👍 ❤️ 😂 🔥 🙏 💯  [+] │
 *   └─────────────────────────────┘
 *
 *   [semi-transparent backdrop — chat still visible behind]
 *
 *   ┌─────────────────────────────┐  ← compact action sheet (bottom)
 *   │  ↩  Reply                  │
 *   │  ⟶  Forward                │
 *   │  📋 Copy text              │
 *   │  ⭐  Save message           │
 *   │  ⋯  More options     [›]   │
 *   │ ──────────────────────────  │
 *   │  🗑  Delete for me         │
 *   └─────────────────────────────┘
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  TouchableWithoutFeedback,
  Animated,
  ScrollView,
} from 'react-native';
import {
  Copy,
  Reply,
  Forward,
  Star,
  Trash2,
  MoreHorizontal,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  Pin,
  PinOff,
  Languages,
  Zap,
  Flag,
} from 'lucide-react-native';
import type { LocalMessage } from '../../stores/chatStore';

// ─── Emoji sets ───────────────────────────────────────────────────────────────

const QUICK_EMOJIS = ['👍', '❤️', '😂', '🔥', '🙏', '💯'];

const MORE_EMOJI_ROWS = [
  ['🤝', '✊', '💪', '🙌', '💃', '🕺', '🥳', '😤', '🤣', '😭', '👀', '🌍', '⚡', '👑', '🤲', '🫶'],
  ['❤️‍🔥', '🥹', '🫡', '🤩', '😅', '🤦', '🤷', '💀', '🎉', '✨', '💥', '😮‍💨', '🥺', '😬', '🫠', '🤌'],
];

const ANIM_DURATION = 200;

// ─── Types ────────────────────────────────────────────────────────────────────

interface Props {
  visible: boolean;
  message: LocalMessage | null;
  isOwn: boolean;
  existingReaction: string | null;
  isDark: boolean;
  isSaved?: boolean;
  isPinned?: boolean;
  onReact: (emoji: string) => void;
  onUnreact: () => void;
  onCopy?: () => void;
  onReply?: () => void;
  onForward?: () => void;
  onStar?: () => void;
  onDeleteForMe?: () => void;
  onDeleteForEveryone?: () => void;
  onPin?: () => void;
  onTranslate?: () => void;
  onReport?: () => void;
  onAddQuickReply?: () => void;
  onDismiss: () => void;
}

// ─── Action row ───────────────────────────────────────────────────────────────

function ActionRow({
  icon,
  label,
  onPress,
  danger = false,
  showDivider = true,
  showChevron = false,
  dividerColor,
  textColor,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  danger?: boolean;
  showDivider?: boolean;
  showChevron?: boolean;
  dividerColor: string;
  textColor: string;
}) {
  return (
    <TouchableOpacity
      style={[
        S.actionRow,
        showDivider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: dividerColor },
      ]}
      onPress={onPress}
      activeOpacity={0.55}
    >
      <View style={S.actionIconWrap}>{icon}</View>
      <Text style={[S.actionLabel, { color: danger ? '#FF4D4D' : textColor }]}>{label}</Text>
      {showChevron && (
        <ChevronRight size={16} color={dividerColor} strokeWidth={2} style={S.chevron} />
      )}
    </TouchableOpacity>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function MessageActionsSheet({
  visible,
  message,
  isOwn,
  existingReaction,
  isDark,
  isSaved = false,
  isPinned = false,
  onReact,
  onUnreact,
  onCopy,
  onReply,
  onForward,
  onStar,
  onDeleteForMe,
  onDeleteForEveryone,
  onPin,
  onTranslate,
  onReport,
  onAddQuickReply,
  onDismiss,
}: Props) {
  // ── Animation refs ──────────────────────────────────────────────────────────
  const dim    = useRef(new Animated.Value(0)).current;
  const pillY  = useRef(new Animated.Value(-80)).current;
  const sheetY = useRef(new Animated.Value(300)).current;

  // ── Local state ─────────────────────────────────────────────────────────────
  const [displayMsg, setDisplayMsg]       = useState<LocalMessage | null>(message);
  const [displayIsOwn, setDisplayIsOwn]   = useState(isOwn);
  const [showMoreEmoji, setShowMoreEmoji] = useState(false);
  const [showMorePanel, setShowMorePanel] = useState(false);

  // panel cross-fade
  const mainOpacity = useRef(new Animated.Value(1)).current;
  const moreOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible && message) {
      setDisplayMsg(message);
      setDisplayIsOwn(isOwn);
      setShowMoreEmoji(false);
      setShowMorePanel(false);
      mainOpacity.setValue(1);
      moreOpacity.setValue(0);
    }
  }, [visible, message, isOwn]);

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(dim,    { toValue: 0.65, duration: 220, useNativeDriver: true }),
        Animated.spring(pillY,  { toValue: 0, useNativeDriver: true, damping: 24, stiffness: 300 }),
        Animated.spring(sheetY, { toValue: 0, useNativeDriver: true, damping: 24, stiffness: 300 }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(dim,    { toValue: 0, duration: ANIM_DURATION, useNativeDriver: true }),
        Animated.timing(pillY,  { toValue: -80, duration: ANIM_DURATION, useNativeDriver: true }),
        Animated.timing(sheetY, { toValue: 300, duration: ANIM_DURATION, useNativeDriver: true }),
      ]).start(() => setDisplayMsg(null));
    }
  }, [visible, dim, pillY, sheetY]);

  // Animate panel swap when showMorePanel changes
  useEffect(() => {
    if (showMorePanel) {
      Animated.parallel([
        Animated.timing(mainOpacity, { toValue: 0, duration: 140, useNativeDriver: true }),
        Animated.timing(moreOpacity, { toValue: 1, duration: 140, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(mainOpacity, { toValue: 1, duration: 140, useNativeDriver: true }),
        Animated.timing(moreOpacity, { toValue: 0, duration: 140, useNativeDriver: true }),
      ]).start();
    }
  }, [showMorePanel, mainOpacity, moreOpacity]);

  if (!displayMsg) return null;

  // ── Theme ───────────────────────────────────────────────────────────────────
  const sheetBg     = isDark ? '#1C1C1E' : '#FFFFFF';
  const pillBg      = isDark ? '#2C2C2E' : '#FFFFFF';
  const textPrimary = isDark ? '#F2F2F7' : '#0D0D0D';
  const textSec     = isDark ? '#8E8E93' : '#6C6C70';
  const divider     = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
  const iconColor   = isDark ? '#EBEBF5' : '#1C1C1E';
  const handle      = isDark ? '#48484A' : '#C7C7CC';
  const pillBorder  = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.09)';

  const isTextMsg       = displayMsg.type === 'text' && !!displayMsg.text && !displayMsg.deletedForEveryone;
  const canDeleteForAll = displayIsOwn && !displayMsg.deletedForEveryone;

  // ── Helpers ─────────────────────────────────────────────────────────────────

  const pickEmoji = (emoji: string) => {
    existingReaction === emoji ? onUnreact() : onReact(emoji);
    onDismiss();
  };

  const openMorePanel = () => setShowMorePanel(true);
  const closeMorePanel = () => setShowMorePanel(false);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onDismiss} statusBarTranslucent>

      {/* ── Dim backdrop — semi-transparent so chat remains visible ── */}
      <TouchableWithoutFeedback onPress={onDismiss}>
        <Animated.View style={[S.backdrop, { opacity: dim }]} />
      </TouchableWithoutFeedback>

      {/* ── Emoji pill ── */}
      <Animated.View
        style={[
          S.emojiPill,
          { backgroundColor: pillBg, borderColor: pillBorder, transform: [{ translateY: pillY }] },
        ]}
      >
        <View style={S.quickRow}>
          {QUICK_EMOJIS.map((emoji) => {
            const active = existingReaction === emoji;
            return (
              <TouchableOpacity
                key={emoji}
                style={[S.emojiBtn, active && { backgroundColor: 'rgba(0,200,150,0.14)' }]}
                onPress={() => pickEmoji(emoji)}
                activeOpacity={0.65}
              >
                <Text style={S.emojiGlyph}>{emoji}</Text>
                {active && <View style={S.activeRing} />}
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            style={[
              S.emojiBtn,
              S.moreBtn,
              { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.06)' },
            ]}
            onPress={() => setShowMoreEmoji((v) => !v)}
            activeOpacity={0.65}
          >
            {showMoreEmoji
              ? <X size={15} color={textSec} strokeWidth={2.5} />
              : <Plus size={15} color={textSec} strokeWidth={2.5} />}
          </TouchableOpacity>
        </View>

        {showMoreEmoji && (
          <View style={[S.moreEmojiWrap, { borderTopColor: divider }]}>
            {MORE_EMOJI_ROWS.map((row, ri) => (
              <ScrollView
                key={ri}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={S.moreRow}
                style={[S.moreRowScroll, ri > 0 && { borderTopColor: divider, borderTopWidth: StyleSheet.hairlineWidth }]}
              >
                {row.map((emoji) => {
                  const active = existingReaction === emoji;
                  return (
                    <TouchableOpacity
                      key={emoji}
                      style={[S.emojiBtn, active && { backgroundColor: 'rgba(0,200,150,0.14)' }]}
                      onPress={() => pickEmoji(emoji)}
                      activeOpacity={0.65}
                    >
                      <Text style={S.emojiGlyph}>{emoji}</Text>
                      {active && <View style={S.activeRing} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ))}
          </View>
        )}
      </Animated.View>

      {/* ── Action sheet ── */}
      <Animated.View style={[S.sheet, { backgroundColor: sheetBg, transform: [{ translateY: sheetY }] }]}>
        <View style={[S.handle, { backgroundColor: handle }]} />

        {/* Main panel */}
        <Animated.View style={[S.panel, { opacity: mainOpacity }]} pointerEvents={showMorePanel ? 'none' : 'auto'}>
          <ActionRow
            icon={<Reply size={19} color={iconColor} strokeWidth={1.8} />}
            label="Reply"
            onPress={() => { onReply?.(); onDismiss(); }}
            dividerColor={divider}
            textColor={textPrimary}
          />
          <ActionRow
            icon={<Forward size={19} color={iconColor} strokeWidth={1.8} />}
            label="Forward"
            onPress={() => { onForward?.(); onDismiss(); }}
            dividerColor={divider}
            textColor={textPrimary}
          />
          {isTextMsg && (
            <ActionRow
              icon={<Copy size={19} color={iconColor} strokeWidth={1.8} />}
              label="Copy text"
              onPress={() => { onCopy?.(); onDismiss(); }}
              dividerColor={divider}
              textColor={textPrimary}
            />
          )}
          <ActionRow
            icon={<Star size={19} color={isSaved ? '#FFD700' : iconColor} strokeWidth={1.8} />}
            label={isSaved ? 'Unsave message' : 'Save message'}
            onPress={() => { onStar?.(); onDismiss(); }}
            dividerColor={divider}
            textColor={textPrimary}
          />
          <ActionRow
            icon={<MoreHorizontal size={19} color={iconColor} strokeWidth={1.8} />}
            label="More options"
            onPress={openMorePanel}
            showDivider={false}
            showChevron
            dividerColor={divider}
            textColor={textPrimary}
          />

          <View style={[S.dangerSection, { borderTopColor: divider }]}>
            <ActionRow
              icon={<Trash2 size={19} color="#FF4D4D" strokeWidth={1.8} />}
              label="Delete for me"
              onPress={() => { onDeleteForMe?.(); onDismiss(); }}
              danger
              showDivider={!!canDeleteForAll}
              dividerColor={divider}
              textColor={textPrimary}
            />
            {canDeleteForAll && (
              <ActionRow
                icon={<Trash2 size={19} color="#FF4D4D" strokeWidth={1.8} />}
                label="Delete for everyone"
                onPress={() => { onDeleteForEveryone?.(); onDismiss(); }}
                danger
                showDivider={false}
                dividerColor={divider}
                textColor={textPrimary}
              />
            )}
          </View>
        </Animated.View>

        {/* More options sub-panel */}
        <Animated.View
          style={[S.panel, S.morePanel, { opacity: moreOpacity }]}
          pointerEvents={showMorePanel ? 'auto' : 'none'}
        >
          {/* Back header */}
          <TouchableOpacity style={[S.backHeader, { borderBottomColor: divider }]} onPress={closeMorePanel} activeOpacity={0.6}>
            <ChevronLeft size={20} color={textSec} strokeWidth={2} />
            <Text style={[S.backLabel, { color: textSec }]}>More options</Text>
          </TouchableOpacity>

          <ActionRow
            icon={
              isPinned
                ? <PinOff size={19} color={iconColor} strokeWidth={1.8} />
                : <Pin size={19} color={iconColor} strokeWidth={1.8} />
            }
            label={isPinned ? 'Unpin message' : 'Pin message'}
            onPress={() => { onPin?.(); onDismiss(); }}
            dividerColor={divider}
            textColor={textPrimary}
          />
          <ActionRow
            icon={<Languages size={19} color={iconColor} strokeWidth={1.8} />}
            label="Translate"
            onPress={() => { onTranslate?.(); onDismiss(); }}
            dividerColor={divider}
            textColor={textPrimary}
          />
          <ActionRow
            icon={<Zap size={19} color={iconColor} strokeWidth={1.8} />}
            label="Save as quick reply"
            onPress={() => { onAddQuickReply?.(); onDismiss(); }}
            showDivider={false}
            dividerColor={divider}
            textColor={textPrimary}
          />

          <View style={[S.dangerSection, { borderTopColor: divider }]}>
            <ActionRow
              icon={<Flag size={19} color="#FF4D4D" strokeWidth={1.8} />}
              label="Report"
              onPress={() => { onReport?.(); onDismiss(); }}
              danger
              showDivider={false}
              dividerColor={divider}
              textColor={textPrimary}
            />
          </View>
        </Animated.View>

        <TouchableOpacity style={[S.cancelRow, { borderTopColor: divider }]} onPress={onDismiss} activeOpacity={0.6}>
          <Text style={[S.cancelLabel, { color: textSec }]}>Cancel</Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const S = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000',
  },

  // ── Emoji pill ─────────────────────────────────────────────────────────────
  emojiPill: {
    position: 'absolute',
    bottom: 390,
    alignSelf: 'center',
    borderRadius: 50,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    // elevation / shadow handled by border only — brand: no shadows
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 2,
  },
  emojiBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    marginLeft: 2,
  },
  emojiGlyph: { fontSize: 23 },
  activeRing: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: '#00C896',
  },
  moreEmojiWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  moreRowScroll: {
    flexGrow: 0,
  },
  moreRow: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 2,
  },

  // ── Action sheet ───────────────────────────────────────────────────────────
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
    paddingBottom: 28,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 2,
  },

  // ── Panels ─────────────────────────────────────────────────────────────────
  panel: {
    // both panels occupy the same space; opacity cross-fade handles the swap
  },
  morePanel: {
    position: 'absolute',
    top: 26, // below handle
    left: 0,
    right: 0,
  },
  backHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
  },

  // ── Rows ───────────────────────────────────────────────────────────────────
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 16,
  },
  actionIconWrap: {
    width: 26,
    alignItems: 'center',
  },
  actionLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 15.5,
    flex: 1,
  },
  chevron: {
    marginLeft: 'auto',
  },
  dangerSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 2,
  },
  cancelRow: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cancelLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 15.5,
  },
});
