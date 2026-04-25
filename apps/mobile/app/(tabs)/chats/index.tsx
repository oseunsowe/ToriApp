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
  Image,
  Modal,
} from 'react-native';
import { router } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUp,
  EllipsisVertical,
  MapPin,
  PencilLine,
  Plus,
  Search,
  X,
} from 'lucide-react-native';
import { useChatStore, type ConversationPreview } from '../../../src/stores/chatStore';
import { useWalletStore } from '../../../src/stores/walletStore';
import { api } from '../../../src/services/api';
import { formatConversationTime } from '../../../src/utils/formatTime';
import { formatAmountCompact } from '@toriapp/shared';
import { SwipeableChatRow } from '../../../src/components/chat/SwipeableChatRow';
import { Avatar } from '../../../src/components/ui/Avatar';
import { getSavedLocationLabel } from '../../../src/services/onboarding';
import { useAuthStore } from '../../../src/stores/authStore';

type FilterTab = 'all' | 'unread' | 'groups' | 'ajo';

function WalletStrip() {
  const balance = useWalletStore((state) => state.balanceKobo);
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
        <TouchableOpacity style={styles.walletBtn} onPress={() => router.push('/(tabs)/wallet')}>
          <ArrowUp size={14} color="#FFFFFF" strokeWidth={2.2} />
          <Text style={styles.walletBtnLabel}>Send</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.walletBtn, styles.walletBtnGreen]}
          onPress={() => router.push('/(tabs)/wallet')}
        >
          <Plus size={14} color="#0D0D0D" strokeWidth={2.4} />
          <Text style={[styles.walletBtnLabel, { color: '#0D0D0D' }]}>Add</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

interface StoryFeedStory {
  id: string;
  userId: string;
  type: 'text' | 'image' | 'video';
  ciphertext?: string | null;
  mediaUrl?: string | null;
  thumbnailUrl?: string | null;
  bgColor?: string | null;
  createdAt: string;
  expiresAt: string;
  seen: boolean;
}

interface StoryFeedUser {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  stories: StoryFeedStory[];
  hasUnseen: boolean;
}

function formatStoryTimestamp(timestamp: string) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function StoriesRow() {
  const myUserId = useAuthStore((state) => state.user?.id);
  const [activeStoryUser, setActiveStoryUser] = useState<StoryFeedUser | null>(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);

  const { data: storyFeed = [] } = useQuery({
    queryKey: ['stories-feed'],
    queryFn: async () => {
      try {
        const res = await api.get<{ data: StoryFeedUser[] }>('/stories/feed');
        return res.data.data ?? [];
      } catch {
        if (__DEV__) {
          console.warn('[Chats] Stories fetch failed; using empty feed in dev.');
        }
        return [];
      }
    },
    staleTime: 60000,
  });

  const stories = storyFeed.filter((item) => item.userId !== myUserId);
  const activeStory = activeStoryUser?.stories[activeStoryIndex];

  const openStoryUser = (storyUser: StoryFeedUser) => {
    const firstUnseen = storyUser.stories.findIndex((story) => !story.seen);
    setActiveStoryIndex(firstUnseen >= 0 ? firstUnseen : 0);
    setActiveStoryUser(storyUser);
  };

  const closeStoryViewer = () => {
    setActiveStoryUser(null);
    setActiveStoryIndex(0);
  };

  const goToPreviousStory = () => {
    if (!activeStoryUser) return;
    if (activeStoryIndex > 0) {
      setActiveStoryIndex((prev) => prev - 1);
      return;
    }
    closeStoryViewer();
  };

  const goToNextStory = () => {
    if (!activeStoryUser) return;
    if (activeStoryIndex < activeStoryUser.stories.length - 1) {
      setActiveStoryIndex((prev) => prev + 1);
      return;
    }
    closeStoryViewer();
  };

  useEffect(() => {
    if (!activeStory || !activeStoryUser) return;
    if (activeStoryUser.userId === myUserId) return;

    api.post(`/stories/${activeStory.id}/view`).catch(() => undefined);
  }, [activeStory?.id, activeStoryUser?.userId, myUserId]);

  return (
    <View style={styles.storiesSection}>
      <Text style={styles.storiesLabel}>TORI (STORIES)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.storiesScroll}>
        <TouchableOpacity style={styles.storyItem}>
          <View style={styles.storyAvatarWrap}>
            <View style={[styles.storyAvatar, styles.storyAvatarAdd]}>
              <Plus size={20} color="#00C896" strokeWidth={2.3} />
            </View>
          </View>
          <Text style={styles.storyName} numberOfLines={1}>
            My Tori
          </Text>
        </TouchableOpacity>

        {stories.map((story) => (
          <TouchableOpacity key={story.userId} style={styles.storyItem} onPress={() => openStoryUser(story)}>
            <View
              style={[
                styles.storyAvatarWrap,
                story.hasUnseen ? styles.storyRingUnseen : styles.storyRingSeen,
              ]}
            >
              <View style={styles.storyAvatar}>
                {story.avatarUrl ? (
                  <Image source={{ uri: story.avatarUrl }} style={styles.storyAvatarImage} />
                ) : (
                  <Text style={styles.storyInitial}>{story.displayName.slice(0, 1).toUpperCase()}</Text>
                )}
              </View>
            </View>
            <Text style={styles.storyName} numberOfLines={1}>
              {story.displayName.split(' ')[0]}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Modal visible={Boolean(activeStoryUser && activeStory)} transparent animationType="fade" onRequestClose={closeStoryViewer}>
        <View style={styles.storyViewerOverlay}>
          <View style={styles.storyViewerHeader}>
            <Avatar
              initials={activeStoryUser?.displayName ?? 'T'}
              imageUrl={activeStoryUser?.avatarUrl}
              size={34}
            />
            <View style={styles.storyViewerHeaderText}>
              <Text style={styles.storyViewerTitle}>{activeStoryUser?.displayName ?? 'Story'}</Text>
              <Text style={styles.storyViewerTime}>
                {activeStory ? formatStoryTimestamp(activeStory.createdAt) : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={closeStoryViewer} style={styles.storyCloseButton}>
              <X size={20} color="#FFFFFF" strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          {activeStory ? (
            <View style={styles.storyViewerBody}>
              <Pressable style={styles.storyNavLeft} onPress={goToPreviousStory} />
              <Pressable style={styles.storyNavRight} onPress={goToNextStory} />
              {activeStory.type === 'image' && activeStory.mediaUrl ? (
                <Image source={{ uri: activeStory.mediaUrl }} style={styles.storyViewerImage} resizeMode="cover" />
              ) : (
                <View style={[styles.storyViewerTextCard, { backgroundColor: activeStory.bgColor ?? '#1A1A1A' }]}>
                  <Text style={styles.storyViewerText}>{activeStory.ciphertext ?? 'No story content.'}</Text>
                </View>
              )}
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

function ConversationRow({ convo }: { convo: ConversationPreview }) {
  const initials = convo.name.slice(0, 2).toUpperCase();
  const { removeConversation } = useChatStore.getState();

  const swipeActions = [
    {
      label: 'Archive',
      icon: 'archive',
      color: '#2A2A5A',
      onPress: () => Alert.alert('Archived', `"${convo.name}" archived.`),
    },
    {
      label: 'Mute',
      icon: 'mute',
      color: '#3A3A1A',
      onPress: () => Alert.alert('Muted', `"${convo.name}" muted for 8 hours.`),
    },
    {
      label: 'Delete',
      icon: 'delete',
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
      <Pressable style={styles.convoRow} onPress={() => router.push(`/(tabs)/chats/${convo.id}`)}>
        <View style={styles.avatarWrap}>
          <Avatar initials={initials} size={56} imageUrl={convo.avatarUrl} />
          {convo.isOnline && <View style={styles.onlineDot} />}
          {convo.unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadCount}>{convo.unreadCount > 99 ? '99+' : convo.unreadCount}</Text>
            </View>
          )}
        </View>

        <View style={styles.convoText}>
          <View style={styles.convoTopRow}>
            <Text style={styles.convoName} numberOfLines={1}>
              {convo.name}
            </Text>
            {convo.lastMessageAt && (
              <Text style={styles.convoTime}>{formatConversationTime(convo.lastMessageAt)}</Text>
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

export default function ChatsScreen() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationLabel, setLocationLabel] = useState('Nigeria');
  const searchRef = useRef<TextInput>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const conversations = useChatStore((state) => state.conversations);
  const setConversations = useChatStore((state) => state.setConversations);

  useEffect(() => {
    let mounted = true;

    const loadLocation = async () => {
      const savedLabel = await getSavedLocationLabel();
      if (mounted && savedLabel) setLocationLabel(savedLabel);
    };

    loadLocation().catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const { refetch } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      try {
        const res = await api.get<{ data: ConversationPreview[] }>('/messages/conversations');
        const serverConversations = res.data.data ?? [];
        setConversations(serverConversations);
        return serverConversations;
      } catch {
        if (__DEV__) {
          console.warn('[Chats] Conversations fetch failed; keeping local state.');
        }
        return conversations;
      }
    },
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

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

  const filteredConvos = conversations.filter((convo) => {
    if (searchQuery.trim()) {
      const normalizedQuery = searchQuery.toLowerCase();
      return (
        convo.name.toLowerCase().includes(normalizedQuery) ||
        (convo.lastMessageText ?? '').toLowerCase().includes(normalizedQuery)
      );
    }

    switch (activeTab) {
      case 'unread':
        return convo.unreadCount > 0;
      case 'groups':
        return convo.type === 'group';
      case 'ajo':
        return convo.type === 'ajo';
      default:
        return true;
    }
  });

  const unreadCount = conversations.filter((convo) => convo.unreadCount > 0).length;
  const tabs: { key: FilterTab; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'unread', label: unreadCount > 0 ? `Unread (${unreadCount})` : 'Unread' },
    { key: 'groups', label: 'Groups' },
    { key: 'ajo', label: 'Group Piggy' },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        {isSearching ? (
          <>
            <TextInput
              ref={searchRef}
              style={styles.searchInput}
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder="Search chats..."
              placeholderTextColor="#555555"
              returnKeyType="search"
              autoCorrect={false}
            />
            <TouchableOpacity style={styles.iconBtn} onPress={closeSearch}>
              <X size={20} color="#BBBBBB" strokeWidth={2.2} />
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View>
              <Image
                source={require('../../../assets/images/toriapp-logo.png')}
                style={styles.wordmarkLogo}
                resizeMode="contain"
              />
              <View style={styles.locationRow}>
                <MapPin size={12} color="#666666" strokeWidth={2.3} />
                <Text style={styles.location}>{locationLabel}</Text>
              </View>
            </View>
            <View style={styles.topBarActions}>
              <TouchableOpacity style={styles.iconBtn} onPress={openSearch}>
                <Search size={18} color="#DADADA" strokeWidth={2.1} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconBtn}>
                <EllipsisVertical size={18} color="#DADADA" strokeWidth={2.1} />
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      <WalletStrip />
      <StoriesRow />

      <View style={styles.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.filterTab, activeTab === tab.key && styles.filterTabActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.filterTabText, activeTab === tab.key && styles.filterTabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlashList
        data={filteredConvos}
        renderItem={({ item }) => <ConversationRow convo={item} />}
        contentContainerStyle={{ paddingBottom: 128 + insets.bottom }}
        showsVerticalScrollIndicator={false}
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
            <PencilLine size={44} color="#4D4D4D" strokeWidth={2} />
            <Text style={styles.emptyText}>Wetin dey?</Text>
            <Text style={styles.emptySubtext}>Start a new tori with your padis.</Text>
          </View>
        }
      />

      <TouchableOpacity
        style={[styles.fab, { bottom: 84 + insets.bottom }]}
        onPress={() => router.push('/(tabs)/chats/new')}
      >
        <PencilLine size={22} color="#0D0D0D" strokeWidth={2.4} />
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
  wordmarkLogo: {
    width: 124,
    height: 32,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  location: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#666666',
  },
  topBarActions: {
    flexDirection: 'row',
    gap: 4,
  },
  iconBtn: {
    padding: 8,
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
  walletBtnLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: '#FFFFFF',
  },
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
    overflow: 'hidden',
  },
  storyAvatarImage: {
    width: '100%',
    height: '100%',
  },
  storyAvatarAdd: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#00C896',
    backgroundColor: 'transparent',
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
  storyViewerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.96)',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 22,
  },
  storyViewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  storyViewerHeaderText: {
    marginLeft: 10,
    flex: 1,
  },
  storyViewerTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  storyViewerTime: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#BBBBBB',
    marginTop: 1,
  },
  storyCloseButton: {
    padding: 8,
  },
  storyViewerBody: {
    flex: 1,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#121212',
    justifyContent: 'center',
  },
  storyViewerImage: {
    width: '100%',
    height: '100%',
  },
  storyViewerTextCard: {
    flex: 1,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyViewerText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 24,
    lineHeight: 32,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  storyNavLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '35%',
    zIndex: 20,
  },
  storyNavRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '35%',
    zIndex: 20,
  },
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
  emptyState: {
    alignItems: 'center',
    paddingTop: 80,
    gap: 12,
  },
  emptyText: {
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#555555',
    marginBottom: 2,
  },
  emptySubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#444444',
  },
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
});
