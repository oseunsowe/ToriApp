/**
 * Conversation Screen — real-time E2E encrypted chat
 * FlashList inverted, typing indicator, smart reply chips, ₦ send button
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
  FlatList,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
// TODO: Re-enable keyboard controller when compatible with SDK 54
// import { KeyboardProvider, KeyboardStickyView } from 'react-native-keyboard-controller';
import {
  EmojiReactionPicker,
  useEmojiPicker,
} from '../../../src/components/chat/EmojiReactionPicker';
import { SendMoneySheet } from '../../../src/components/chat/SendMoneySheet';
import { VoiceNoteRecorder, MicButton } from '../../../src/components/chat/VoiceNoteRecorder';
import { VoiceNotePlayer } from '../../../src/components/chat/VoiceNotePlayer';
import { Avatar } from '../../../src/components/ui/Avatar';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useChatStore, type LocalMessage } from '../../../src/stores/chatStore';
import { useAuthStore } from '../../../src/stores/authStore';
import { useMessages } from '../../../src/hooks/useMessages';
import { useEncryption, fetchPublicKey } from '../../../src/hooks/useEncryption';
import {
  useUserPresence,
  usePresenceSubscription,
  formatLastSeen,
} from '../../../src/hooks/usePresence';
import {
  emitTypingStart,
  emitTypingStop,
  emitMessageAck,
} from '../../../src/hooks/useSocket';
import { api } from '../../../src/services/api';
import { isSameDayWAT, formatDateSeparator, formatMessageTime, isSameCluster } from '../../../src/utils/formatTime';
import { getSmartReplies } from '../../../src/utils/pidgin';
import type { AppLanguage } from '../../../src/utils/pidgin';

// ─── Message bubble ───────────────────────────────────────────────────────────

const MessageBubble = React.memo(function MessageBubble({
  msg,
  isOwn,
  showAvatar,
  onLongPress,
}: {
  msg: LocalMessage;
  isOwn: boolean;
  showAvatar: boolean;
  onLongPress?: (msg: LocalMessage, anchorY: number, anchorX: number, width: number) => void;
}) {
  const isDeleted = msg.deletedForEveryone;
  const isDeletedForMe = msg.deletedForMe;

  if (isDeletedForMe && !isDeleted) return null;

  // Aggregate reactions: group by emoji, count, mark if current user reacted
  const reactionMap = new Map<string, number>();
  for (const r of msg.reactions) {
    reactionMap.set(r.emoji, (reactionMap.get(r.emoji) ?? 0) + 1);
  }

  return (
    <Pressable
      style={[styles.bubbleWrap, isOwn ? styles.bubbleWrapOwn : null]}
      onLongPress={(e) => {
        if (isDeleted) return;
        const { pageY, pageX } = e.nativeEvent;
        onLongPress?.(msg, pageY, pageX, 240);
      }}
      delayLongPress={250}
    >
      {!isOwn && showAvatar && (
        <Avatar initials={msg.senderId} size={36} />
      )}
      {!isOwn && !showAvatar && <View style={styles.senderAvatarSpacer} />}

      <View style={[styles.bubble, isOwn ? styles.bubbleOwn : styles.bubbleOther]}>
        {isDeleted ? (
          <Text style={styles.deletedText}>🚫 Message deleted</Text>
        ) : msg.type === 'voice_note' ? (
          <VoiceNoteBubble msg={msg} isOwn={isOwn} />
        ) : msg.type === 'image' ? (
          <MediaBubble msg={msg} type="image" />
        ) : msg.type === 'document' ? (
          <MediaBubble msg={msg} type="document" />
        ) : msg.type === 'payment' ? (
          <PaymentBubble msg={msg} />
        ) : (
          <>
            {msg.replyToId && (
              <View style={styles.replyBar}>
                <Text style={styles.replyText}>↩ Replied to a message</Text>
              </View>
            )}
            <Text style={[styles.bubbleText, isOwn ? styles.bubbleTextOwn : null]}>
              {msg.text ?? '🔒 Encrypted'}
            </Text>
          </>
        )}

        {/* Footer: time + status */}
        <View style={styles.bubbleFooter}>
          <Text style={[styles.bubbleTime, isOwn ? styles.bubbleTimeOwn : null]}>
            {formatMessageTime(msg.createdAt)}
          </Text>
          {isOwn && (
            <Text style={styles.statusTick}>
              {msg.status === 'sending' ? '⏳' :
               msg.status === 'sent' ? '✓' :
               msg.status === 'delivered' ? '✓✓' :
               msg.status === 'read' ? '✓✓' :
               msg.status === 'failed' ? '⚠️' : ''}
            </Text>
          )}
        </View>
      </View>

      {/* Reaction chips — below the bubble */}
      {reactionMap.size > 0 && (
        <View style={[styles.reactionsRow, isOwn && styles.reactionsRowOwn]}>
          {[...reactionMap.entries()].map(([emoji, count]) => (
            <View key={emoji} style={styles.reactionChip}>
              <Text style={styles.reactionEmoji}>{emoji}</Text>
              {count > 1 && <Text style={styles.reactionCount}>{count}</Text>}
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );
});

function VoiceNoteBubble({ msg, isOwn }: { msg: LocalMessage; isOwn: boolean }) {
  let url = msg.mediaUrl ?? '';
  let durationMs: number | undefined;
  let waveform: number[] | undefined;
  try {
    const parsed = JSON.parse(msg.text ?? '{}');
    url = parsed.url ?? url;
    durationMs = parsed.durationMs;
    waveform = parsed.waveform;
  } catch {}
  return <VoiceNotePlayer uri={url} durationMs={durationMs} waveform={waveform} isMine={isOwn} />;
}

function PaymentBubble({ msg }: { msg: LocalMessage }) {
  const amountKobo = Number(msg.text ?? 0);
  const naira = (amountKobo / 100).toLocaleString('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  });

  return (
    <View style={styles.paymentCard}>
      <Text style={styles.paymentHeader}>💸 MONEY SENT VIA TORI WALLET</Text>
      <Text style={styles.paymentAmount}>{naira}</Text>
      <Text style={styles.paymentDelivered}>✅ Delivered instantly</Text>
    </View>
  );
}

function MediaBubble({ msg, type }: { msg: LocalMessage; type: 'image' | 'document' }) {
  let url = msg.mediaUrl ?? '';
  try {
    const parsed = JSON.parse(msg.text ?? '{}');
    url = parsed.url ?? url;
  } catch {}

  if (type === 'image') {
    return (
      <Image
        source={{ uri: url }}
        style={styles.mediaBubbleImage}
      />
    );
  }

  return (
    <View style={styles.documentBubble}>
      <Text style={styles.documentBubbleIcon}>📄</Text>
      <Text style={styles.documentBubbleText}>Document</Text>
    </View>
  );
}

// ─── Typing indicator ─────────────────────────────────────────────────────────

function TypingIndicator({ conversationId }: { conversationId: string }) {
  const typingUsers = useChatStore((s) => s.typingUsers[conversationId]);
  if (!typingUsers?.size) return null;

  return (
    <View style={styles.typingWrap}>
      <Text style={styles.typingText}>typing...</Text>
    </View>
  );
}

// ─── Smart reply chips ────────────────────────────────────────────────────────

function SmartReplyChips({
  lastMessage,
  lang,
  onSelect,
  onPayment,
}: {
  lastMessage: string;
  lang: AppLanguage;
  onSelect: (text: string) => void;
  onPayment: () => void;
}) {
  const replies = getSmartReplies(lastMessage, lang);
  if (!replies.length) return null;

  return (
    <View style={styles.chipsRow}>
      {replies.map((r, i) => (
        <TouchableOpacity
          key={i}
          style={styles.chip}
          onPress={() => (r.type === 'payment' ? onPayment() : onSelect(r.text))}
        >
          <Text style={styles.chipText}>{r.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function ConversationScreen() {
  const insets = useSafeAreaInsets();
  const routeParams = useLocalSearchParams<{ id?: string | string[] }>();
  const conversationId = Array.isArray(routeParams.id)
    ? (routeParams.id[0] ?? '')
    : (routeParams.id ?? '');
  const hasConversationId = conversationId.length > 0;
  const myUserId = useAuthStore((s) => s.user?.id ?? '');
  const lang = useAuthStore((s) => s.language) as AppLanguage;

  const [inputText, setInputText] = useState('');
  const [peerPublicKey, setPeerPublicKey] = useState<string | undefined>();
  const [peerId, setPeerId] = useState<string>('');
  const [peerUsername, setPeerUsername] = useState<string>('');
  const [sendMoneyOpen, setSendMoneyOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<{ type: 'image' | 'document'; uri: string; name?: string } | null>(null);

  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  // Fetch conversation metadata (peer info, public key)
  useQuery({
    queryKey: ['conversation-meta', conversationId],
    queryFn: async () => {
      const res = await api.get<{
        data: { peerId?: string; peerUsername?: string; peerPublicKeyHex?: string };
      }>(`/messages/conversations/${conversationId}`);
      if (res.data.data.peerId) {
        setPeerId(res.data.data.peerId);
        if (res.data.data.peerUsername) {
          setPeerUsername(res.data.data.peerUsername);
        }
        const pubKey =
          res.data.data.peerPublicKeyHex ??
          (await fetchPublicKey(res.data.data.peerId));
        setPeerPublicKey(pubKey);
      }
      return res.data.data;
    },
    enabled: hasConversationId,
  });

  usePresenceSubscription(peerId ? [peerId] : []);
  const presence = useUserPresence(peerId || undefined);

  const { encrypt } = useEncryption();

  const { messages, isLoading, isSending, hasNextPage, loadMore, sendMessage, react, unreact } =
    useMessages({
      conversationId,
      conversationType: 'direct',
      peerPublicKeyHex: peerPublicKey,
      enabled: hasConversationId,
    });

  const { pickerState, openPicker, closePicker } = useEmojiPicker();

  // Mark conversation read on mount
  useEffect(() => {
    if (!hasConversationId) return;
    useChatStore.getState().markConversationRead(conversationId);
    emitMessageAck('', conversationId);
  }, [conversationId, hasConversationId]);

  // Typing debounce
  function handleInputChange(text: string) {
    setInputText(text);
    if (!isTypingRef.current && text.length > 0) {
      isTypingRef.current = true;
      emitTypingStart(conversationId);
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        emitTypingStop(conversationId);
      }
    }, 2000);
  }

  async function handleSend() {
    const text = inputText.trim();
    if (!text || !peerPublicKey) return;

    setInputText('');
    emitTypingStop(conversationId);
    isTypingRef.current = false;

    try {
      const ciphertext = await encrypt(text, peerPublicKey);
      await sendMessage({ ciphertext, plaintext: text, type: 'text' });
    } catch {
      // Error handled by sendMessage (sets status to 'failed')
    }
  }

  async function handleVoiceSend(uri: string, durationMs: number, waveform: number[]) {
    setIsRecording(false);
    if (!peerPublicKey) return;
    setIsUploadingAudio(true);
    try {
      const formData = new FormData();
      formData.append('file', {
        uri,
        name: 'voice_note.m4a',
        type: 'audio/m4a',
      } as any);
      const uploadRes = await api.post<{ data: { url: string } }>(
        `/media/upload?conversationId=${conversationId}&voiceNote=true`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      const url = uploadRes.data.data.url;
      const metadata = JSON.stringify({ url, durationMs, waveform });
      const ciphertext = await encrypt(metadata, peerPublicKey);
      await sendMessage({ ciphertext, plaintext: '[Voice note 🎤]', type: 'voice_note' });
    } catch (err) {
      console.error('[VoiceNote] Upload/send failed:', err);
    } finally {
      setIsUploadingAudio(false);
    }
  }

  async function handlePickImage() {
    setMediaPickerOpen(false);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (!result.canceled) {
      setSelectedMedia({ type: 'image', uri: result.assets[0].uri });
    }
  }

  async function handlePickDocument() {
    setMediaPickerOpen(false);
    const result = await DocumentPicker.getDocumentAsync({ type: '*/*' });
    if (!result.canceled && result.assets?.length) {
      const pickedFile = result.assets[0];
      setSelectedMedia({ type: 'document', uri: pickedFile.uri, name: pickedFile.name });
    }
  }

  async function handleSendMedia() {
    if (!selectedMedia || !peerPublicKey) return;
    setIsUploadingMedia(true);
    try {
      const formData = new FormData();
      formData.append('file', {
        uri: selectedMedia.uri,
        name: selectedMedia.name || `media.${selectedMedia.type === 'image' ? 'jpg' : 'pdf'}`,
        type: selectedMedia.type === 'image' ? 'image/jpeg' : 'application/pdf',
      } as any);
      const uploadRes = await api.post<{ data: { url: string } }>(
        `/media/upload?conversationId=${conversationId}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      const url = uploadRes.data.data.url;
      const metadata = JSON.stringify({ url, type: selectedMedia.type });
      const ciphertext = await encrypt(metadata, peerPublicKey);
      await sendMessage({ ciphertext, plaintext: `[${selectedMedia.type === 'image' ? '📷' : '📄'} ${selectedMedia.type}]`, type: selectedMedia.type });
      setSelectedMedia(null);
    } catch (err) {
      console.error('[Media] Upload/send failed:', err);
    } finally {
      setIsUploadingMedia(false);
    }
  }

  // Build items with date separators
  interface Item {
    type: 'message' | 'separator';
    key: string;
    msg?: LocalMessage;
    date?: Date;
  }

  const items: Item[] = [];
  const visible = messages.filter((m) => !m.deletedForMe);
  for (let i = 0; i < visible.length; i++) {
    const m = visible[i];
    const prev = visible[i - 1];
    if (!prev || !isSameDayWAT(prev.createdAt, m.createdAt)) {
      items.push({ type: 'separator', key: `sep_${m.id}`, date: m.createdAt });
    }
    items.push({ type: 'message', key: m.id, msg: m });
  }

  const lastIncoming = [...messages]
    .reverse()
    .find((m) => m.senderId !== myUserId && m.type === 'text');

  const renderItem = useCallback(({ item, index }: { item: Item; index: number }) => {
    if (item.type === 'separator') {
      return (
        <View style={styles.dateSep}>
          <Text style={styles.dateSepText}>{formatDateSeparator(item.date!)}</Text>
        </View>
      );
    }
    const msg = item.msg!;
    const isOwn = msg.senderId === myUserId;
    // Inverted list: next item in list is the previous message in time
    const nextItem = index + 1 < items.length ? items[index + 1] : null;
    const nextMsg = nextItem?.type === 'message' ? nextItem.msg : null;
    const showAvatar = !nextMsg || !isSameCluster(msg, nextMsg);
    return (
      <MessageBubble
        msg={msg}
        isOwn={isOwn}
        showAvatar={showAvatar}
        onLongPress={(m, y, x, w) =>
          openPicker(m.id, { x, y, width: w, isMine: isOwn })
        }
      />
    );
  }, [myUserId, items, openPicker]);

  const convo = useChatStore((s) => s.conversations.find((c) => c.id === conversationId));
  const convoName = convo?.name ?? 'Chat';

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#0D0D0D' }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={insets.top}
    >
      {/* Header */}
      <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>←</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => peerUsername && router.push(`/users/${peerUsername}`)}
            activeOpacity={0.7}
            style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
          >
            <Avatar initials={convoName} size={40} />
            <View style={styles.headerInfo}>
              <Text style={styles.headerName} numberOfLines={1}>{convoName}</Text>
              <Text style={styles.headerStatus}>
                {presence.isOnline ? (
                  <Text style={styles.onlineText}>● online now</Text>
                ) : (
                  <Text style={styles.offlineText}>{formatLastSeen(presence.lastSeen)}</Text>
                )}
              </Text>
            </View>
          </TouchableOpacity>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.headerAction}>
              <Text style={styles.headerActionText}>📞</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerAction}>
              <Text style={styles.headerActionText}>📹</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerAction}>
              <Text style={styles.headerActionText}>⋯</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Messages */}
        {isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color="#00C896" />
          </View>
        ) : (
          <FlatList
            data={items}
            renderItem={renderItem}
            keyExtractor={(item) => item.key}
            inverted
            onEndReached={hasNextPage ? () => { void loadMore(); } : undefined}
            onEndReachedThreshold={0.3}
            contentContainerStyle={styles.listContent}
          />
        )}

        {/* Typing */}
        <TypingIndicator conversationId={conversationId} />

        {/* Smart reply chips */}
        {lastIncoming?.text && (
          <SmartReplyChips
            lastMessage={lastIncoming.text}
            lang={lang}
            onSelect={(text) => setInputText(text)}
            onPayment={() => router.push('/(tabs)/wallet')}
          />
        )}

      {/* Input bar */}
      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
        <TouchableOpacity style={styles.attachBtn} onPress={() => setMediaPickerOpen(true)}>
          <Text style={styles.attachBtnText}>📎</Text>
        </TouchableOpacity>

        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            placeholder="Shele? Type your Tori..."
            placeholderTextColor="#555555"
            value={inputText}
            onChangeText={handleInputChange}
            multiline
            maxLength={4096}
            returnKeyType="default"
          />
        </View>

        {/* ₦ send money button */}
        <TouchableOpacity
          style={styles.nairaBtn}
          onPress={() => setSendMoneyOpen(true)}
        >
          <Text style={styles.nairaBtnText}>₦</Text>
        </TouchableOpacity>

          {inputText.trim() ? (
            <TouchableOpacity
              style={[styles.sendBtn, isSending && styles.sendBtnLoading]}
              onPress={handleSend}
              disabled={isSending}
            >
              {isSending ? (
                <ActivityIndicator size="small" color="#0D0D0D" />
              ) : (
                <Text style={styles.sendBtnText}>↑</Text>
              )}
            </TouchableOpacity>
          ) : isUploadingAudio ? (
            <View style={styles.voiceBtn}>
              <ActivityIndicator size="small" color="#00C896" />
            </View>
          ) : (
            <View style={styles.voiceBtn}>
              <MicButton onHoldStart={() => setIsRecording(true)} />
            </View>
          )}
      </View>

      {/* Voice note recorder overlay */}
      {isRecording && (
        <VoiceNoteRecorder
          onSend={handleVoiceSend}
          onCancel={() => setIsRecording(false)}
        />
      )}

      {/* Send money sheet */}
      <SendMoneySheet
        visible={sendMoneyOpen}
        conversationId={conversationId}
        recipientId={peerId}
        recipientName={convoName}
        onClose={() => setSendMoneyOpen(false)}
      />

      {/* Emoji reaction picker — rendered as Modal above everything */}
      <EmojiReactionPicker
        visible={pickerState.visible}
        anchor={pickerState.anchor}
        existingEmoji={
          pickerState.messageId
            ? messages
                .find((m) => m.id === pickerState.messageId)
                ?.reactions.find((r) => r.userId === myUserId)?.emoji ?? null
            : null
        }
        onReact={(emoji) => {
          if (pickerState.messageId) react(pickerState.messageId, emoji);
        }}
        onUnreact={() => {
          if (pickerState.messageId) unreact(pickerState.messageId);
        }}
        onDismiss={closePicker}
      />

      {/* Media picker — image/document selection */}
      <Modal
        visible={mediaPickerOpen && !selectedMedia}
        animationType="slide"
        transparent
        onRequestClose={() => setMediaPickerOpen(false)}
      >
        <View style={styles.mediaModalOverlay}>
          <View style={styles.mediaModalContent}>
            <View style={styles.mediaModalHeader}>
              <Text style={styles.mediaModalTitle}>Send Media</Text>
              <TouchableOpacity onPress={() => setMediaPickerOpen(false)}>
                <Text style={styles.mediaModalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.mediaPickerOptions}>
              <TouchableOpacity style={styles.mediaOption} onPress={handlePickImage}>
                <Text style={styles.mediaOptionIcon}>📷</Text>
                <Text style={styles.mediaOptionText}>Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.mediaOption} onPress={handlePickDocument}>
                <Text style={styles.mediaOptionIcon}>📄</Text>
                <Text style={styles.mediaOptionText}>Document</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Media preview — before sending */}
      {selectedMedia && (
        <Modal visible animationType="fade" transparent>
          <View style={styles.previewOverlay}>
            <View style={styles.previewContent}>
              <TouchableOpacity
                style={styles.previewClose}
                onPress={() => setSelectedMedia(null)}
              >
                <Text style={styles.previewCloseText}>✕</Text>
              </TouchableOpacity>
              {selectedMedia.type === 'image' && (
                <Image
                  source={{ uri: selectedMedia.uri }}
                  style={styles.previewImage}
                />
              )}
              {selectedMedia.type === 'document' && (
                <View style={styles.documentPreview}>
                  <Text style={styles.documentIcon}>📄</Text>
                  <Text style={styles.documentName} numberOfLines={2}>
                    {selectedMedia.name}
                  </Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.previewSendBtn}
                onPress={handleSendMedia}
                disabled={isUploadingMedia}
              >
                {isUploadingMedia ? (
                  <ActivityIndicator color="#0D0D0D" />
                ) : (
                  <Text style={styles.previewSendBtnText}>Send</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#00C896',
  },
  backBtn: { padding: 8 },
  backBtnText: { color: '#FFFFFF', fontSize: 22 },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  headerAvatarText: {
    fontFamily: 'Syne_700Bold',
    fontSize: 16,
    color: '#00C896',
  },
  headerInfo: { flex: 1 },
  headerName: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  headerStatus: {
    fontSize: 11,
    marginTop: 1,
  },
  onlineText: {
    fontFamily: 'DMSans_400Regular',
    color: '#00C896',
    fontSize: 11,
  },
  offlineText: {
    fontFamily: 'DMSans_400Regular',
    color: '#555555',
    fontSize: 11,
  },
  headerActions: {
    flexDirection: 'row',
  },
  headerAction: { padding: 8 },
  headerActionText: { fontSize: 18 },

  // Messages
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  bubbleWrap: {
    flexDirection: 'row',
    marginBottom: 4,
    maxWidth: '85%',
  },
  bubbleWrapOwn: {
    alignSelf: 'flex-end',
    flexDirection: 'row-reverse',
  },
  senderAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    alignSelf: 'flex-end',
  },
  senderAvatarSpacer: {
    width: 34,
  },
  senderInitial: {
    fontFamily: 'Syne_700Bold',
    fontSize: 11,
    color: '#00C896',
  },
  bubble: {
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  bubbleOwn: {
    backgroundColor: '#00C896',
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: '#1E1E1E',
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#FFFFFF',
    lineHeight: 20,
  },
  bubbleTextOwn: {
    color: '#0D0D0D',
  },
  deletedText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#666666',
    fontStyle: 'italic',
  },
  bubbleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
    gap: 4,
  },
  bubbleTime: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: '#888888',
  },
  bubbleTimeOwn: {
    color: '#0D0D0D99',
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
    marginLeft: 44, // align with bubble (avatar width)
  },
  reactionsRowOwn: {
    justifyContent: 'flex-end',
    marginLeft: 0,
    marginRight: 8,
  },
  reactionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 10,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    gap: 2,
  },
  reactionEmoji: { fontSize: 13 },
  reactionCount: {
    color: '#888888',
    fontSize: 11,
    fontFamily: 'DMSans_500Medium',
  },
  statusTick: {
    fontSize: 10,
    color: '#0D0D0D99',
  },

  // Reply bar
  replyBar: {
    borderLeftWidth: 3,
    borderLeftColor: '#00C89660',
    paddingLeft: 8,
    marginBottom: 4,
  },
  replyText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#888888',
  },

  // Payment bubble
  paymentCard: {
    minWidth: 200,
  },
  paymentHeader: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 10,
    color: '#00C896',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  paymentAmount: {
    fontFamily: 'Syne_700Bold',
    fontSize: 28,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  paymentDelivered: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#00C896',
  },

  // Date separator
  dateSep: {
    alignItems: 'center',
    marginVertical: 12,
  },
  dateSepText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#555555',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },

  // Typing
  typingWrap: {
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  typingText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#555555',
    fontStyle: 'italic',
  },

  // Smart reply chips
  chipsRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  chip: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
  },
  chipText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#DDDDDD',
  },

  // Input bar
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: '#0D0D0D',
    borderTopWidth: 0.5,
    borderTopColor: '#1E1E1E',
    gap: 8,
  },
  attachBtn: { paddingBottom: 8 },
  attachBtnText: { fontSize: 22 },
  inputWrap: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxHeight: 120,
  },
  input: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: '#FFFFFF',
    lineHeight: 20,
  },
  nairaBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#00C89620',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#00C89650',
    marginBottom: 2,
  },
  nairaBtnText: {
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#00C896',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#00C896',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  sendBtnLoading: {
    opacity: 0.7,
  },
  sendBtnText: {
    fontFamily: 'Syne_700Bold',
    fontSize: 20,
    color: '#0D0D0D',
    lineHeight: 24,
  },
  voiceBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  voiceBtnText: {
    fontSize: 20,
  },

  // Media picker modal
  mediaModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  mediaModalContent: {
    backgroundColor: '#0D0D0D',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 30,
  },
  mediaModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  mediaModalTitle: {
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
  },
  mediaModalClose: {
    fontSize: 24,
    color: '#FFFFFF',
  },
  mediaPickerOptions: {
    flexDirection: 'row',
    gap: 16,
  },
  mediaOption: {
    flex: 1,
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  mediaOptionIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  mediaOptionText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: '#FFFFFF',
  },

  // Media preview
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewContent: {
    width: '85%',
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    overflow: 'hidden',
  },
  previewClose: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCloseText: {
    fontSize: 24,
    color: '#FFFFFF',
  },
  previewImage: {
    width: '100%',
    height: 300,
  },
  documentPreview: {
    padding: 24,
    alignItems: 'center',
  },
  documentIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  documentName: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 16,
  },
  previewSendBtn: {
    backgroundColor: '#00C896',
    paddingVertical: 12,
    alignItems: 'center',
  },
  previewSendBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#0D0D0D',
  },

  // Media bubbles
  mediaBubbleImage: {
    width: 240,
    height: 240,
    borderRadius: 12,
    marginBottom: 4,
  },
  documentBubble: {
    width: 200,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 8,
  },
  documentBubbleIcon: {
    fontSize: 32,
  },
  documentBubbleText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: '#555555',
  },
});
