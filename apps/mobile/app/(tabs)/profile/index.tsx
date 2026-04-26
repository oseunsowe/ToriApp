/**
 * My Profile Screen — View and manage own profile
 * Shows: avatar, display name, username, bio, last seen visibility
 * Actions: Edit profile, Privacy settings, Block list
 */
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Settings, ShieldX, LogOut } from 'lucide-react-native';
import { api } from '../../../src/services/api';
import { Avatar } from '../../../src/components/ui/Avatar';
import { useAuthStore } from '../../../src/stores/authStore';
import { clearTokens } from '../../../src/services/keychain';
import { getSocket } from '../../../src/services/socket';

type UserProfile = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  phoneHash?: string;
  phoneMasked?: string;
};

export default function MyProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const { data: profile, isLoading } = useQuery({
    queryKey: ['my-profile'],
    queryFn: async () => {
      const response = await api.get('/users/me');
      return response.data?.data as UserProfile;
    },
  });

  const handleEditProfile = () => {
    router.push('/(auth)/profile');
  };

  const handlePrivacySettings = () => {
    router.push('/settings/privacy/visibility');
  };

  const handleBlockedUsers = () => {
    router.push('/settings');
  };

  const handleLogout = async () => {
    getSocket()?.disconnect();
    await clearTokens();
    logout();
    router.replace('/(auth)');
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator color="#00C896" size="large" />
        </View>
      </View>
    );
  }

  const displayProfile = profile || user;

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          {displayProfile?.avatarUrl ? (
            <Image
              source={{ uri: displayProfile.avatarUrl }}
              style={styles.avatar}
            />
          ) : (
            <Avatar initials={displayProfile?.username ?? 'ME'} size={100} />
          )}

          <Text style={styles.displayName}>{displayProfile?.displayName ?? 'User'}</Text>
          <Text style={styles.username}>@{displayProfile?.username ?? 'unknown'}</Text>

          {displayProfile?.bio && (
            <Text style={styles.bio}>{displayProfile.bio}</Text>
          )}

          {displayProfile?.phoneMasked && (
            <Text style={styles.phone}>{displayProfile.phoneMasked}</Text>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity
            style={[styles.actionButton, styles.editButton]}
            onPress={handleEditProfile}
            activeOpacity={0.7}
          >
            <Settings size={18} color="#0D0D0D" strokeWidth={2} />
            <Text style={styles.editButtonText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Settings Links */}
        <View style={styles.settingsSection}>
          <TouchableOpacity
            style={styles.settingLink}
            onPress={handlePrivacySettings}
            activeOpacity={0.6}
          >
            <Text style={styles.settingLinkIcon}>👁️</Text>
            <View style={styles.settingLinkContent}>
              <Text style={styles.settingLinkTitle}>Privacy Settings</Text>
              <Text style={styles.settingLinkSubtitle}>Control who sees your info</Text>
            </View>
            <Text style={styles.settingLinkArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.settingLink}
            onPress={handleBlockedUsers}
            activeOpacity={0.6}
          >
            <Text style={styles.settingLinkIcon}>🚫</Text>
            <View style={styles.settingLinkContent}>
              <Text style={styles.settingLinkTitle}>Manage Blocked Users</Text>
              <Text style={styles.settingLinkSubtitle}>View & unblock people</Text>
            </View>
            <Text style={styles.settingLinkArrow}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <View style={styles.dangerSection}>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <LogOut size={18} color="#FF4444" strokeWidth={2} />
            <Text style={styles.logoutButtonText}>Log Out</Text>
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
  profileHeader: {
    alignItems: 'center',
    marginBottom: 32,
    paddingTop: 16,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 16,
  },
  displayName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
    fontFamily: 'Syne_700Bold',
  },
  username: {
    fontSize: 14,
    color: '#00C896',
    marginBottom: 12,
    fontFamily: 'DMSans_400Regular',
  },
  bio: {
    fontSize: 13,
    color: '#AAAAAA',
    textAlign: 'center',
    marginBottom: 12,
    fontFamily: 'DMSans_400Regular',
    lineHeight: 18,
  },
  phone: {
    fontSize: 12,
    color: '#666666',
    fontFamily: 'DMSans_400Regular',
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 32,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
  },
  editButton: {
    backgroundColor: '#00C896',
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0D0D0D',
    fontFamily: 'DMSans_500Medium',
  },
  settingsSection: {
    marginBottom: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    overflow: 'hidden',
  },
  settingLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: '#1A1A1A',
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
  },
  settingLinkIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  settingLinkContent: {
    flex: 1,
  },
  settingLinkTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 2,
    fontFamily: 'DMSans_500Medium',
  },
  settingLinkSubtitle: {
    fontSize: 12,
    color: '#888888',
    fontFamily: 'DMSans_400Regular',
  },
  settingLinkArrow: {
    fontSize: 18,
    color: '#666666',
    marginLeft: 8,
  },
  dangerSection: {
    marginTop: 24,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF4444',
    backgroundColor: '#3A1A1A',
    gap: 8,
  },
  logoutButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FF4444',
    fontFamily: 'DMSans_500Medium',
  },
});
