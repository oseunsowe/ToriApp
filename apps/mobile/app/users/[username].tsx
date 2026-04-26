/**
 * User Profile Screen — View other user's profile
 * Shows: avatar, display name, bio, last seen (if visible)
 * Actions: Block/Unblock, Send message, Start call
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ChevronLeft, MessageCircle, Phone, Block2, Unblock } from 'lucide-react-native';
import { api } from '../../src/services/api';
import { Avatar } from '../../src/components/ui/Avatar';
import { formatLastSeen } from '../../src/hooks/usePresence';
import { useAuthStore } from '../../src/stores/authStore';

type PublicProfile = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  lastSeenAt?: string;
};

export default function UserProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { username } = useLocalSearchParams<{ username: string }>();
  const userId = useAuthStore((s) => s.user?.id);
  const [isBlocked, setIsBlocked] = useState(false);

  const { data: profile, isLoading, error } = useQuery({
    queryKey: ['user-profile', username],
    queryFn: async () => {
      const response = await api.get(`/users/${username}`);
      return response.data?.data as PublicProfile;
    },
    enabled: !!username,
  });

  const { data: blockedList } = useQuery({
    queryKey: ['blocked-users'],
    queryFn: async () => {
      const response = await api.get('/users/blocked');
      return response.data?.data as Array<{ id: string }>;
    },
  });

  React.useEffect(() => {
    if (profile?.id && blockedList) {
      setIsBlocked(blockedList.some((u) => u.id === profile.id));
    }
  }, [profile?.id, blockedList]);

  const blockMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.id) return;
      if (isBlocked) {
        await api.delete(`/users/${profile.id}/block`);
      } else {
        await api.post(`/users/${profile.id}/block`);
      }
    },
    onSuccess: () => {
      setIsBlocked(!isBlocked);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Failed to update block status';
      Alert.alert('Error', msg);
    },
  });

  const handleMessage = () => {
    if (!profile?.username) return;
    router.push(`/(tabs)/chats/new?user=${profile.username}`);
  };

  const handleBlock = () => {
    Alert.alert(
      isBlocked ? 'Unblock user?' : 'Block user?',
      isBlocked
        ? `You'll be able to see their messages again.`
        : `You won't see their messages or profile.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isBlocked ? 'Unblock' : 'Block',
          style: isBlocked ? 'default' : 'destructive',
          onPress: () => blockMutation.mutate(),
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <TouchableOpacity
          style={styles.header}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <ChevronLeft size={24} color="#00C896" strokeWidth={2.5} />
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={{ width: 24 }} />
        </TouchableOpacity>
        <View style={styles.loadingContainer}>
          <ActivityIndicator color="#00C896" size="large" />
        </View>
      </View>
    );
  }

  if (error || !profile) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <TouchableOpacity
          style={styles.header}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <ChevronLeft size={24} color="#00C896" strokeWidth={2.5} />
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={{ width: 24 }} />
        </TouchableOpacity>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>User not found</Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => router.back()}
        activeOpacity={0.7}
      >
        <ChevronLeft size={24} color="#00C896" strokeWidth={2.5} />
        <Text style={styles.headerTitle}>Profile</Text>
        <View style={{ width: 24 }} />
      </TouchableOpacity>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar */}
        <View style={styles.avatarSection}>
          {profile.avatarUrl ? (
            <Image
              source={{ uri: profile.avatarUrl }}
              style={styles.avatarImage}
            />
          ) : (
            <Avatar initials={profile.username} size={120} />
          )}
        </View>

        {/* Display Name */}
        <Text style={styles.displayName}>{profile.displayName}</Text>

        {/* Username */}
        <Text style={styles.username}>@{profile.username}</Text>

        {/* Bio */}
        {profile.bio && (
          <Text style={styles.bio}>{profile.bio}</Text>
        )}

        {/* Last Seen */}
        {profile.lastSeenAt && (
          <Text style={styles.lastSeen}>
            Active {formatLastSeen(new Date(profile.lastSeenAt))}
          </Text>
        )}

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity
            style={[styles.actionButton, styles.messageButton]}
            onPress={handleMessage}
            activeOpacity={0.7}
          >
            <MessageCircle size={20} color="#0D0D0D" strokeWidth={2} />
            <Text style={styles.actionButtonText}>Message</Text>
          </TouchableOpacity>

          {/* TODO: Re-enable call feature in Phase 2 */}
          {/* <TouchableOpacity
            style={[styles.actionButton, styles.callButton]}
            onPress={handleCall}
            activeOpacity={0.7}
          >
            <Phone size={20} color="#0D0D0D" strokeWidth={2} />
            <Text style={styles.actionButtonText}>Call</Text>
          </TouchableOpacity> */}

          <TouchableOpacity
            style={[styles.actionButton, isBlocked ? styles.unblockButton : styles.blockButton]}
            onPress={handleBlock}
            activeOpacity={0.7}
            disabled={blockMutation.isPending}
          >
            {blockMutation.isPending ? (
              <ActivityIndicator color="#FF4444" size={20} />
            ) : isBlocked ? (
              <>
                <Unblock size={20} color="#00C896" strokeWidth={2} />
                <Text style={styles.unblockButtonText}>Unblock</Text>
              </>
            ) : (
              <>
                <Block2 size={20} color="#FF4444" strokeWidth={2} />
                <Text style={styles.blockButtonText}>Block</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#2A2A2A',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'DMSans_500Medium',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#888888',
    marginBottom: 16,
    fontFamily: 'DMSans_400Regular',
  },
  backButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#00C896',
  },
  backButtonText: {
    color: '#0D0D0D',
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'DMSans_500Medium',
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  displayName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 4,
    fontFamily: 'Syne_700Bold',
  },
  username: {
    fontSize: 14,
    color: '#00C896',
    textAlign: 'center',
    marginBottom: 16,
    fontFamily: 'DMSans_400Regular',
  },
  bio: {
    fontSize: 14,
    color: '#AAAAAA',
    textAlign: 'center',
    marginBottom: 12,
    fontFamily: 'DMSans_400Regular',
    lineHeight: 20,
  },
  lastSeen: {
    fontSize: 12,
    color: '#666666',
    textAlign: 'center',
    marginBottom: 24,
    fontFamily: 'DMSans_400Regular',
  },
  actionsContainer: {
    flexDirection: 'column',
    gap: 12,
    marginTop: 24,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    gap: 8,
  },
  messageButton: {
    backgroundColor: '#00C896',
  },
  callButton: {
    backgroundColor: '#1A7F5F',
  },
  blockButton: {
    backgroundColor: '#3A1A1A',
    borderWidth: 1,
    borderColor: '#FF4444',
  },
  unblockButton: {
    backgroundColor: '#1A2A1A',
    borderWidth: 1,
    borderColor: '#00C896',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0D0D0D',
    fontFamily: 'DMSans_500Medium',
  },
  blockButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FF4444',
    fontFamily: 'DMSans_500Medium',
  },
  unblockButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#00C896',
    fontFamily: 'DMSans_500Medium',
  },
});
