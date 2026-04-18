/**
 * New Conversation — Contact search + start DM
 * Search by name/phone, tap to create/open conversation
 */
import { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  Keyboard,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../../src/services/api';
import { useAuthStore } from '../../../src/stores/authStore';
import type { ApiResponse } from '@toriapp/shared';

interface UserResult {
  id: string;
  username: string;
  displayName: string;
  phoneMasked: string;
  avatarUrl?: string;
}

interface CreateConvResponse {
  id: string;
  isExisting: boolean;
}

export default function NewConversationScreen() {
  const insets = useSafeAreaInsets();
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const myUserId = useAuthStore((s) => s.user?.id);

  // Auto-focus on mount
  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  // Debounce search input
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearchQuery(searchInput), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchInput]);

  // Search users
  const { data: results = [], isLoading } = useQuery({
    queryKey: ['user-search', searchQuery],
    queryFn: async () => {
      if (!searchQuery.trim()) return [];
      const res = await api.get<ApiResponse<UserResult[]>>('/users/search', {
        params: { q: searchQuery },
      });
      return res.data.data ?? [];
    },
    enabled: searchQuery.trim().length > 0,
  });

  const handleStartConversation = useCallback(
    async (userId: string) => {
      if (isCreating || !myUserId) return;
      setIsCreating(true);
      Keyboard.dismiss();

      try {
        const res = await api.post<ApiResponse<CreateConvResponse>>(
          '/messages/conversations',
          { type: 'direct', memberIds: [userId] }
        );
        const conversationId = res.data.data?.id;
        if (conversationId) {
          router.replace(`/(tabs)/chats/${conversationId}`);
        }
      } catch (err) {
        console.error('[NewConvo] Failed to create conversation:', err);
      } finally {
        setIsCreating(false);
      }
    },
    [myUserId, isCreating]
  );

  const renderUserItem = ({ item }: { item: UserResult }) => (
    <TouchableOpacity
      style={styles.userRow}
      onPress={() => handleStartConversation(item.id)}
      disabled={isCreating}
    >
      <View style={styles.userAvatar}>
        <Text style={styles.userInitial}>{item.displayName.slice(0, 1).toUpperCase()}</Text>
      </View>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.displayName}</Text>
        <Text style={styles.userPhone}>{item.phoneMasked}</Text>
      </View>
      {isCreating && <ActivityIndicator color="#00C896" />}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>New Chat</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Search input */}
      <View style={styles.searchBar}>
        <TextInput
          ref={inputRef}
          style={styles.searchInput}
          placeholder="Search by name or phone…"
          placeholderTextColor="#555555"
          value={searchInput}
          onChangeText={setSearchInput}
          editable={!isCreating}
        />
      </View>

      {/* Results */}
      {searchQuery.trim().length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>🔍</Text>
          <Text style={styles.emptyText}>Search for a contact</Text>
          <Text style={styles.emptySubtext}>Type a name or phone number to start</Text>
        </View>
      ) : isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color="#00C896" size="large" />
        </View>
      ) : results.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>❌</Text>
          <Text style={styles.emptyText}>No users found</Text>
          <Text style={styles.emptySubtext}>Try a different search</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          renderItem={renderUserItem}
          keyExtractor={(item) => item.id}
          scrollEnabled={true}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  backBtn: { padding: 8 },
  backBtnText: { color: '#FFFFFF', fontSize: 22 },
  headerTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#FFFFFF',
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: { width: 40 },

  searchBar: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  searchInput: {
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
  },

  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  emptySubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#888888',
  },

  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  listContent: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },

  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 12,
    marginBottom: 4,
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  userInitial: {
    fontFamily: 'Syne_700Bold',
    fontSize: 16,
    color: '#00C896',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  userPhone: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#888888',
  },
});
