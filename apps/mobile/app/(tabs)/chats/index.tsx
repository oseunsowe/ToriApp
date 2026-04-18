/**
 * Chat List — Home screen
 * FlashList virtualized list, Tori Wallet strip, Stories row, filter tabs
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useChatStore, type ConversationPreview } from '../../../src/stores/chatStore';
import { useAuthStore } from '../../../src/stores/authStore';
import { useWalletStore } from '../../../src/stores/walletStore';
import { api } from '../../../src/services/api';
import { formatConversationTime } from '../../../src/utils/formatTime';
import { formatAmountCompact } from '@toriapp/shared';
import { SwipeableChatRow } from '../../../src/components/chat/SwipeableChatRow';

type FilterTab = 'all' | 'unread' | 'groups' | 'ajo';

// ─── Wallet Strip ─────────────────────────────────────────────────────────────

function WalletStrip() {
  const balance = useWalletStore((s) => s.balanceKobo);
  const formatted = formatAmountCompact(balance);

  return (
    <TouchableOpacity
      style={styles.walletStrip}
      onPress={() => router.push('/(tabs)/wallet')}
      activeOpacity={0.85}
    >
      <View style={styles.walletLeft}>
        <Text style={styles.walletLabel}>Tori Wallet</Text>
        <Text style={styles.walletBalance}>{formatted}</Text>
      </View>
      <View style={styles.walletActions}>
        <TouchableOpacity
          style={styles.walletBtn}
          onPress={() => router.push('/(tabs)/wallet')}
        >
          <Text style={styles.walletBtnIcon}>↑</Text>
          <Text style={styles.walletBtnLabel}>Send</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.walletBtn, styles.walletBtnGreen]}
          onPress={() => router.push('/(tabs)/wallet')}
        >
          <Text style={[styles.walletBtnIcon, { color: '#0D0D0D' }]}>+</Text>
          <Text style={[styles.walletBtnLabel, { color: '#0D0D0D' }]}>Add</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

// ─── Stories Row ──────────────────────────────────────────────────────────────

interface StoryUser {
  id: string;
  displayName: string;
  avatarUrl?: string;
  hasUnseen: boolean;
}

interface StoryFeedItem {
  userId: string;
  stories: Array<{ userId: string; type: string; ciphertext?: string; mediaUrl?: string; createdAt: string }>;
  hasUnseen: boolean;
}

function StoriesRow() {
  const user = useAuthStore((s) => s.user);

  // Fetch stories feed
  const { data: storyFeed = [] } = useQuery({
    queryKey: ['stories-feed'],
    queryFn: async () => {
      const res = await api.get<{ data: StoryFeedItem[] }>('/stories/feed');
      return res.data.data ?? [];
    },
    staleTime: 60000, // 1 minute
  });

  // Transform to StoryUser shape
  const stories: StoryUser[] = storyFeed.map((item) => ({
    id: item.userId,
    displayName: item.userId.slice(0, 8), // UUID slice; ideal: join with users table
    hasUnseen: item.hasUnseen,
  }));

  return (
    <View style={styles.storiesSection}>
      <Text style={styles.storiesLabel}>TORI (STORIES)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.storiesScroll}>
        {/* My Tori (add story) */}
        <TouchableOpacity style={styles.storyItem}>
          <View style={styles.storyAvatarWrap}>
            <View style={[styles.storyAvatar, styles.storyAvatarAdd]}>
              <Text style={styles.storyAddIcon}>+</Text>
            </View>
          </View>
          <Text style={styles.storyName} numberOfLines={1}>
            My Tori
          </Text>
        </TouchableOpacity>

        {stories.map((s) => (
          <TouchableOpacity key={s.id} style={styles.storyItem}>
            <View
              style={[
                styles.storyAvatarWrap,
                s.hasUnseen ? styles.storyRingUnseen : styles.storyRingSeen,
              ]}
            >
              <View style={styles.storyAvatar}>
                <Text style={styles.storyInitial}>
                  {s.displayName.slice(0, 1).toUpperCase()}
                </Text>
              </View>
            </View>
            <Text style={styles.storyName} numberOfLines={1}>
              {s.displayName.split(' ')[0]}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

// ─── Conversation Row ─────────────────────────────────────────────────────────

function ConversationRow({ convo }: { convo: ConversationPreview }) {
  const initials = convo.name.slice(0, 2).toUpperCase();
  const { removeConversation } = useChatStore.getState();

  const swipeActions = [
    {
      label: 'Archive',
      icon: '📥',
      color: '#2A2A5A',
      onPress: () => Alert.alert('Archived', `"${convo.name}" archived.`),
    },
    {
      label: 'Mute',
      icon: '🔇',
      color: '#3A3A1A',
      onPress: () => Alert.alert('Muted', `"${convo.name}" muted for 8 hours.`),
    },
    {
      label: 'Delete',
      icon: '🗑️',
      color: '#4A1A1A',
      onPress: () =>
        Alert.alert(
          'Delete Chat',
          `Delete chat with "${convo.name}"? This only removes it from your device.`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => removeConversation(convo.id),
            },
          ]
        ),
    },
  ];

  return (
    <SwipeableChatRow actions={swipeActions}>
      <Pressable
        style={styles.convoRow}
        onPress={() => router.push(`/(tabs)/chats/${convo.id}`)}
      >
      {/* Avatar */}
      <View style={styles.avatarWrap}>
        <View style={styles.avatar}>
          <Text style={styles.avatarInitials}>{initials}</Text>
        </View>
        {convo.isOnline && <View style={styles.onlineDot} />}
        {convo.unreadCount > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadCount}>
              {convo.unreadCount > 99 ? '99+' : convo.unreadCount}
            </Text>
          </View>
        )}
      </View>

      {/* Text */}
      <View style={styles.convoText}>
        <View style={styles.convoTopRow}>
          <Text style={styles.convoName} numberOfLines={1}>
            {convo.name}
          </Text>
          {convo.lastMessageAt && (
            <Text style={styles.convoTime}>
              {formatConversationTime(convo.lastMessageAt)}
            </Text>
          )}
        </View>
        <Text
          style={[styles.convoPreview, convo.unreadCount > 0 && styles.convoPreviewUnread]}
          numberOfLines={1}
        >
          {convo.lastMessageText ?? ''}
        </Text>
      </View>
      </Pressable>
    </SwipeableChatRow>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function ChatsScreen() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const searchRef = useRef<TextInput>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const conversations = useChatStore((s) => s.conversations);
  const setConversations = useChatStore((s) => s.setConversations);

  const { refetch } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await api.get<{ data: ConversationPreview[] }>('/messages/conversations');
      setConversations(res.data.data);
      return res.data.data;
    },
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  // Debounce search input — 300ms delay before filtering
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearchQuery(searchInput), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchInput]);

  const openSearch = useCallback(() => {
    setIsSearching(true);
    setTimeout(() => searchRef.current?.focus(), 50);
  }, []);

  const closeSearch = useCallback(() => {
    setIsSearching(false);
    setSearchInput('');
    setSearchQuery('');
  }, []);

  const filteredConvos = conversations.filter((c) => {
    // Search filter takes precedence
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        (c.lastMessageText ?? '').toLowerCase().includes(q)
      );
    }
    switch (activeTab) {
      case 'unread':  return c.unreadCount > 0;
      case 'groups':  return c.type === 'group';
      case 'ajo':     return c.type === 'ajo';
      default:        return true;
    }
  });

  const tabs: { key: FilterTab; label: string }[] = [
    { key: 'all', label: 'All' },
    {
      key: 'unread',
      label: `Unread${conversations.filter((c) => c.unreadCount > 0).length > 0 ? ` (${conversations.filter((c) => c.unreadCount > 0).length})` : ''}`,
    },
    { key: 'groups', label: 'Groups' },
    { key: 'ajo', label: 'Ajo 💰' },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top bar */}
      <View style={styles.topBar}>
        {isSearching ? (
          <>
            <TextInput
              ref={searchRef}
              style={styles.searchInput}
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder="Search chats…"
              placeholderTextColor="#555555"
              returnKeyType="search"
              autoCorrect={false}
            />
            <TouchableOpacity style={styles.iconBtn} onPress={closeSearch}>
              <Text style={styles.cancelSearch}>Cancel</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View>
              <View style={styles.wordmarkRow}>
                <Text style={styles.wordmarkTori}>Tori</Text>
                <Text style={styles.wordmarkApp}>app</Text>
              </View>
              <Text style={styles.location}>📍 Abuja, Nigeria 🇳🇬</Text>
            </View>
            <View style={styles.topBarActions}>
              <TouchableOpacity style={styles.iconBtn} onPress={openSearch}>
                <Text style={styles.iconBtnText}>🔍</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconBtn}>
                <Text style={styles.iconBtnText}>⋯</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* Wallet strip */}
      <WalletStrip />

      {/* Stories */}
      <StoriesRow />

      {/* Filter tabs */}
      <View style={styles.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.filterTab, activeTab === tab.key && styles.filterTabActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text
                style={[styles.filterTabText, activeTab === tab.key && styles.filterTabTextActive]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Conversation list */}
      <FlashList
        data={filteredConvos}
        renderItem={({ item }) => (
          <ConversationRow convo={item} />
        )}
        estimatedItemSize={72}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#00C896"
            colors={['#00C896']}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>💬</Text>
            <Text style={styles.emptyText}>No chats yet</Text>
            <Text style={styles.emptySubtext}>Start a conversation with your padis</Text>
          </View>
        }
      />

      {/* FAB — new conversation */}
      <TouchableOpacity
        style={[styles.fab, { bottom: 16 + insets.bottom }]}
        onPress={() => router.push('/(tabs)/chats/new')}
      >
        <Text style={styles.fabIcon}>✏️</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  wordmarkRow: {
    flexDirection: 'row',
  },
  wordmarkTori: {
    fontFamily: 'Syne_700Bold',
    fontSize: 22,
    color: '#888888',
  },
  wordmarkApp: {
    fontFamily: 'Syne_700Bold',
    fontSize: 22,
    color: '#00C896',
  },
  location: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#555555',
    marginTop: 2,
  },
  topBarActions: {
    flexDirection: 'row',
    gap: 4,
  },
  iconBtn: {
    padding: 8,
  },
  iconBtnText: {
    fontSize: 20,
  },
  searchInput: {
    flex: 1,
    height: 38,
    backgroundColor: '#1A1A1A',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  cancelSearch: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: '#00C896',
    paddingLeft: 8,
  },

  // Wallet strip
  walletStrip: {
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    borderLeftWidth: 2,
    borderLeftColor: '#00C896',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  walletLeft: {
    flex: 1,
  },
  walletLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#888888',
  },
  walletBalance: {
    fontFamily: 'Syne_700Bold',
    fontSize: 26,
    color: '#FFFFFF',
    marginTop: 2,
  },
  walletActions: {
    flexDirection: 'row',
    gap: 8,
  },
  walletBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#2A2A2A',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#333333',
  },
  walletBtnGreen: {
    backgroundColor: '#00C896',
    borderColor: '#00C896',
  },
  walletBtnIcon: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  walletBtnLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: '#FFFFFF',
  },

  // Stories
  storiesSection: {
    marginBottom: 8,
  },
  storiesLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 10,
    color: '#00C896',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginHorizontal: 20,
    marginBottom: 10,
  },
  storiesScroll: {
    paddingLeft: 16,
  },
  storyItem: {
    alignItems: 'center',
    marginRight: 16,
    width: 60,
  },
  storyAvatarWrap: {
    padding: 2,
    borderRadius: 28,
    marginBottom: 4,
  },
  storyRingUnseen: {
    borderWidth: 2,
    borderColor: '#00C896',
  },
  storyRingSeen: {
    borderWidth: 2,
    borderColor: '#555555',
  },
  storyAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyAvatarAdd: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#00C896',
    backgroundColor: 'transparent',
  },
  storyAddIcon: {
    fontSize: 22,
    color: '#00C896',
    lineHeight: 26,
  },
  storyInitial: {
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
  },
  storyName: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: '#888888',
    textAlign: 'center',
    width: 56,
  },

  // Filter tabs
  filterRow: {
    marginBottom: 4,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  filterTabActive: {
    backgroundColor: '#00C896',
  },
  filterTabText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: '#666666',
  },
  filterTabTextActive: {
    color: '#0D0D0D',
  },

  // Conversation rows
  convoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    height: 72,
  },
  avatarWrap: {
    position: 'relative',
    marginRight: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: 'Syne_700Bold',
    fontSize: 16,
    color: '#00C896',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#00C896',
    borderWidth: 2,
    borderColor: '#0D0D0D',
  },
  unreadBadge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#00C896',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  unreadCount: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 10,
    color: '#0D0D0D',
  },
  convoText: {
    flex: 1,
  },
  convoTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  convoName: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: '#FFFFFF',
    flex: 1,
    marginRight: 8,
  },
  convoTime: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#555555',
  },
  convoPreview: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#555555',
  },
  convoPreviewUnread: {
    color: '#AAAAAA',
  },
  separator: {
    height: 0.5,
    backgroundColor: '#1E1E1E',
    marginLeft: 82,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyText: {
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#555555',
    marginBottom: 8,
  },
  emptySubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#444444',
  },

  // FAB
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#00C896',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabIcon: {
    fontSize: 22,
  },
});
