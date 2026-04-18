/**
 * My PADI AI Chat screen
 * Streaming responses, smart suggestions, Pidgin greetings, 24hr privacy
 */
import { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePadiStore, type PadiMessage } from '../../../src/stores/padiStore';
import { useAuthStore } from '../../../src/stores/authStore';
import { useWalletStore } from '../../../src/stores/walletStore';
import { api } from '../../../src/services/api';
import { getGreeting } from '../../../src/utils/pidgin';
import { formatAmount } from '@toriapp/shared';
import type { AppLanguage } from '../../../src/utils/pidgin';

const SUGGESTIONS = [
  'Check my wallet balance',
  'Draft a message to a friend',
  'When is my next Ajo?',
  'Translate this to Pidgin',
];

function MessageBubble({ msg }: { msg: PadiMessage }) {
  const isUser = msg.role === 'user';
  return (
    <View style={[styles.bubbleWrap, isUser ? styles.bubbleWrapUser : null]}>
      {!isUser && (
        <View style={styles.padiAvatar}>
          <Text style={styles.padiAvatarText}>🤖</Text>
        </View>
      )}
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubblePadi]}>
        {msg.isStreaming ? (
          <View style={styles.streamingDots}>
            <Text style={styles.streamingDot}>●</Text>
            <Text style={styles.streamingDot}>●</Text>
            <Text style={styles.streamingDot}>●</Text>
          </View>
        ) : (
          <Text style={[styles.bubbleText, isUser ? styles.bubbleTextUser : null]}>
            {msg.content}
          </Text>
        )}
      </View>
    </View>
  );
}

export default function PadiScreen() {
  const insets = useSafeAreaInsets();
  const { messages, isLoading, sessionId, addMessage, updateLastMessage, setLoading, clearHistory } =
    usePadiStore();
  const lang = useAuthStore((s) => s.language) as AppLanguage;
  const balance = useWalletStore((s) => s.balanceKobo);

  const [inputText, setInputText] = useState('');
  const listRef = useRef<FlatList>(null);

  // Add greeting on first load
  useEffect(() => {
    if (messages.length === 0) {
      addMessage({
        id: 'greeting',
        role: 'assistant',
        content: `${getGreeting(lang)} 👋\n\nI'm your PADI — your AI paddy from Toriapp.\n\n💰 Wallet: ${formatAmount(balance)}\n\nWetin I fit help you with today?`,
        createdAt: new Date(),
      });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function scrollToBottom() {
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
  }

  async function sendMessage(text: string) {
    const userText = text.trim();
    if (!userText || isLoading) return;

    setInputText('');
    setLoading(true);

    addMessage({
      id: `user_${Date.now()}`,
      role: 'user',
      content: userText,
      createdAt: new Date(),
    });
    scrollToBottom();

    // Add streaming placeholder
    const assistantId = `padi_${Date.now()}`;
    addMessage({
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: new Date(),
      isStreaming: true,
    });

    try {
      const res = await api.post<{ data: { reply: string } }>('/ai/chat', {
        sessionId,
        message: userText,
      });

      updateLastMessage(res.data.data.reply, false);
      scrollToBottom();
    } catch {
      updateLastMessage(
        lang === 'pcm'
          ? 'E don do, I no fit answer now. Try again small time.'
          : 'Sorry, I ran into an error. Please try again.',
        false
      );
    } finally {
      setLoading(false);
    }
  }

  function handleClearHistory() {
    Alert.alert(
      'Clear PADI History',
      'Your conversation with PADI will be cleared. This is automatic every 24hrs for privacy.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: clearHistory },
      ]
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.padiHeaderAvatar}>
              <Text style={styles.padiHeaderAvatarText}>🤖</Text>
            </View>
            <View>
              <Text style={styles.headerTitle}>My PADI</Text>
              <Text style={styles.headerSub}>Your AI Paddy from Toriapp</Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleClearHistory} style={styles.clearBtn}>
            <Text style={styles.clearBtnText}>🗑️</Text>
          </TouchableOpacity>
        </View>

        {/* Messages */}
        <FlatList
          ref={listRef}
          data={messages}
          renderItem={({ item }) => <MessageBubble msg={item} />}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.listContent}
          onContentSizeChange={scrollToBottom}
          showsVerticalScrollIndicator={false}
        />

        {/* Suggestion chips */}
        {messages.length <= 1 && (
          <View style={styles.suggestionsRow}>
            {SUGGESTIONS.map((s, i) => (
              <TouchableOpacity key={i} style={styles.chip} onPress={() => sendMessage(s)}>
                <Text style={styles.chipText}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Privacy note */}
        <Text style={styles.privacyNote}>
          🔒 Your chat with PADI is private. Clears every 24hrs.
        </Text>

        {/* Input */}
        <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
          <TextInput
            style={styles.input}
            placeholder={lang === 'pcm' ? 'Ask My PADI anything...' : 'Ask My PADI anything...'}
            placeholderTextColor="#555555"
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={1000}
            returnKeyType="send"
            onSubmitEditing={() => sendMessage(inputText)}
            blurOnSubmit={false}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!inputText.trim() || isLoading) && styles.sendBtnDisabled]}
            onPress={() => sendMessage(inputText)}
            disabled={!inputText.trim() || isLoading}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#0D0D0D" />
            ) : (
              <Text style={styles.sendBtnText}>↑</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1E1E1E',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  padiHeaderAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#00C89620',
    borderWidth: 2,
    borderColor: '#00C896',
    alignItems: 'center',
    justifyContent: 'center',
  },
  padiHeaderAvatarText: { fontSize: 20 },
  headerTitle: {
    fontFamily: 'Syne_700Bold',
    fontSize: 16,
    color: '#FFFFFF',
  },
  headerSub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#666666',
  },
  clearBtn: { padding: 8 },
  clearBtnText: { fontSize: 20 },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  bubbleWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginBottom: 8,
    maxWidth: '85%',
  },
  bubbleWrapUser: {
    alignSelf: 'flex-end',
    flexDirection: 'row-reverse',
  },
  padiAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#00C89615',
    alignItems: 'center',
    justifyContent: 'center',
  },
  padiAvatarText: { fontSize: 14 },
  bubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: '100%',
  },
  bubbleUser: {
    backgroundColor: '#00C896',
    borderBottomRightRadius: 4,
  },
  bubblePadi: {
    backgroundColor: '#1E1E1E',
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#FFFFFF',
    lineHeight: 20,
  },
  bubbleTextUser: { color: '#0D0D0D' },
  streamingDots: {
    flexDirection: 'row',
    gap: 4,
    paddingVertical: 4,
  },
  streamingDot: {
    fontSize: 10,
    color: '#00C896',
  },
  suggestionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  chip: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
  },
  chipText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#CCCCCC',
  },
  privacyNote: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: '#444444',
    textAlign: 'center',
    paddingVertical: 6,
  },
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
  input: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: '#FFFFFF',
    maxHeight: 100,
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
  sendBtnDisabled: { opacity: 0.4 },
  sendBtnText: {
    fontFamily: 'Syne_700Bold',
    fontSize: 20,
    color: '#0D0D0D',
    lineHeight: 24,
  },
});
