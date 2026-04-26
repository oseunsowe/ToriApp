import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Switch, Alert } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/stores/authStore';
import { clearTokens } from '../../src/services/keychain';
import { getSocket } from '../../src/hooks/useSocket';

// ─── Types ────────────────────────────────────────────────────────────────────

interface SettingsSection {
  title: string;
  items: SettingsItem[];
}

interface SettingsItem {
  id: string;
  label: string;
  sublabel?: string;
  icon: string;
  onPress?: () => void;
  toggle?: boolean;
  toggleValue?: boolean;
  onToggle?: (val: boolean) => void;
  danger?: boolean;
  badge?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuthStore();

  async function handleLogout() {
    Alert.alert(
      'Log Out',
      'You go leave Toriapp? Make sure say your data dey safe.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            getSocket()?.disconnect();
            await clearTokens();
            logout();
            router.replace('/(auth)');
          },
        },
      ]
    );
  }

  const sections: SettingsSection[] = [
    {
      title: 'Account',
      items: [
        {
          id: 'profile',
          label: 'Profile',
          sublabel: user?.displayName ?? '',
          icon: '👤',
          onPress: () => router.push('/(auth)/profile'),
        },
        {
          id: 'phone',
          label: 'Phone Number',
          sublabel: user?.phoneMasked ?? '',
          icon: '📱',
        },
        {
          id: 'username',
          label: 'Username',
          sublabel: user?.username ? `@${user.username}` : '',
          icon: '@',
        },
      ],
    },
    {
      title: 'Privacy & Security',
      items: [
        {
          id: 'visibility',
          label: 'Who Can See Me',
          sublabel: 'Last seen, profile photo',
          icon: '👁️',
          onPress: () => router.push('/settings/privacy/visibility'),
        },
        {
          id: 'privacy',
          label: 'Privacy Centre',
          sublabel: 'Messages, data & permissions',
          icon: '🔐',
          onPress: () => router.push('/settings/privacy'),
        },
        {
          id: 'sessions',
          label: 'Active Sessions',
          sublabel: 'Manage devices',
          icon: '📲',
          onPress: () => router.push('/settings/privacy/sessions'),
        },
      ],
    },
    {
      title: 'Preferences',
      items: [
        {
          id: 'language',
          label: 'Language',
          sublabel: LANG_LABELS[user?.language ?? 'en'],
          icon: '🌍',
          onPress: () => router.push('/(auth)'),
        },
        {
          id: 'notifications',
          label: 'Notifications',
          icon: '🔔',
        },
        {
          id: 'storage',
          label: 'Storage & Data',
          icon: '💾',
        },
      ],
    },
    {
      title: 'Support',
      items: [
        {
          id: 'help',
          label: 'Help & FAQ',
          icon: '❓',
        },
        {
          id: 'about',
          label: 'About Toriapp',
          sublabel: 'Version 0.1.0 (Beta)',
          icon: 'ℹ️',
        },
      ],
    },
    {
      title: 'Danger Zone',
      items: [
        {
          id: 'logout',
          label: 'Log Out',
          icon: '🚪',
          danger: true,
          onPress: handleLogout,
        },
        {
          id: 'delete',
          label: 'Delete Account',
          sublabel: '30-day grace period, full data wipe',
          icon: '🗑️',
          danger: true,
          onPress: () => router.push('/settings/privacy/delete'),
        },
      ],
    },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Avatar block */}
        <View style={styles.avatarBlock}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitial}>
              {user?.displayName?.[0]?.toUpperCase() ?? '?'}
            </Text>
          </View>
          <Text style={styles.displayName}>{user?.displayName ?? 'Toriapp User'}</Text>
          <Text style={styles.phoneMasked}>{user?.phoneMasked ?? ''}</Text>
        </View>

        {/* Sections */}
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title.toUpperCase()}</Text>
            <View style={styles.sectionCard}>
              {section.items.map((item, idx) => (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.item,
                    idx < section.items.length - 1 && styles.itemBorder,
                  ]}
                  onPress={item.onPress}
                  activeOpacity={item.onPress ? 0.6 : 1}
                >
                  <Text style={styles.itemIcon}>{item.icon}</Text>
                  <View style={styles.itemContent}>
                    <Text style={[styles.itemLabel, item.danger && styles.dangerText]}>
                      {item.label}
                    </Text>
                    {item.sublabel ? (
                      <Text style={styles.itemSublabel}>{item.sublabel}</Text>
                    ) : null}
                  </View>
                  {item.badge ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{item.badge}</Text>
                    </View>
                  ) : null}
                  {item.toggle !== undefined ? (
                    <Switch
                      value={item.toggleValue}
                      onValueChange={item.onToggle}
                      trackColor={{ false: '#2A2A2A', true: '#00C896' }}
                      thumbColor="#FFFFFF"
                    />
                  ) : item.onPress ? (
                    <Text style={styles.chevron}>›</Text>
                  ) : null}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        <Text style={styles.footer}>
          Toriapp · Synlix Tech Hub, Abuja 🇳🇬{'\n'}
          Made with love for Naija 💚
        </Text>
      </ScrollView>
    </View>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const LANG_LABELS: Record<string, string> = {
  en: 'English',
  pcm: 'Pidgin',
  ha: 'Hausa',
  yo: 'Yoruba',
  ig: 'Igbo',
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#2A2A2A',
  },
  backBtn: { padding: 4, width: 40 },
  backIcon: { color: '#00C896', fontSize: 22 },
  headerTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: 'Syne_700Bold',
    textAlign: 'center',
  },
  headerRight: { width: 40 },

  scroll: { paddingBottom: 40 },

  avatarBlock: { alignItems: 'center', paddingVertical: 24 },
  avatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#1A1A1A',
    borderWidth: 2,
    borderColor: '#00C896',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarInitial: { color: '#00C896', fontSize: 32, fontFamily: 'Syne_700Bold' },
  displayName: { color: '#FFFFFF', fontSize: 18, fontFamily: 'Syne_700Bold' },
  phoneMasked: { color: '#555555', fontSize: 13, fontFamily: 'DMSans_400Regular', marginTop: 2 },

  section: { paddingHorizontal: 16, marginBottom: 24 },
  sectionTitle: {
    color: '#555555',
    fontSize: 11,
    fontFamily: 'DMSans_500Medium',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  sectionCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  itemBorder: { borderBottomWidth: 0.5, borderBottomColor: '#2A2A2A' },
  itemIcon: { fontSize: 18, marginRight: 12, width: 24, textAlign: 'center' },
  itemContent: { flex: 1 },
  itemLabel: { color: '#FFFFFF', fontSize: 15, fontFamily: 'DMSans_500Medium' },
  itemSublabel: { color: '#555555', fontSize: 12, fontFamily: 'DMSans_400Regular', marginTop: 2 },
  dangerText: { color: '#FF4444' },
  chevron: { color: '#555555', fontSize: 20 },
  badge: {
    backgroundColor: '#00C896',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginRight: 8,
  },
  badgeText: { color: '#0D0D0D', fontSize: 11, fontFamily: 'DMSans_600SemiBold' },

  footer: {
    color: '#333333',
    fontSize: 12,
    fontFamily: 'DMSans_400Regular',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
});
