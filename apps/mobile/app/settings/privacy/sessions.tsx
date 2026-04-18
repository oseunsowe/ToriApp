/**
 * Active Sessions — list all devices, remote logout
 */
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../src/services/api';

interface Session {
  id: string;
  deviceName: string;
  platform: string;
  ip: string;
  createdAt: string;
  lastActiveAt: string;
  isCurrent: boolean;
}

export default function SessionsScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();

  const { data: sessions, isLoading } = useQuery({
    queryKey: ['sessions'],
    queryFn: async () => {
      const res = await api.get<{ data: Session[] }>('/auth/sessions');
      return res.data.data;
    },
  });

  const { mutate: deleteSession, isPending: isDeleting } = useMutation({
    mutationFn: async (sessionId: string) => {
      await api.delete(`/auth/sessions/${sessionId}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sessions'] }),
  });

  const { mutate: logoutAll, isPending: isLoggingOutAll } = useMutation({
    mutationFn: async () => {
      await api.post('/auth/logout-all');
    },
    onSuccess: () => {
      // App will redirect to auth via authStore listener
    },
  });

  function confirmDeleteSession(session: Session) {
    if (session.isCurrent) {
      Alert.alert(
        'Logout current device?',
        'You will be logged out and returned to the login screen.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Logout',
            style: 'destructive',
            onPress: () => deleteSession(session.id),
          },
        ]
      );
    } else {
      Alert.alert(
        `Logout "${session.deviceName}"?`,
        'This device will be remotely logged out immediately.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remote Logout',
            style: 'destructive',
            onPress: () => deleteSession(session.id),
          },
        ]
      );
    }
  }

  function confirmLogoutAll() {
    Alert.alert(
      'Logout all devices',
      'You will be logged out from every device including this one. You will need to re-verify your phone number.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout Everything',
          style: 'destructive',
          onPress: () => logoutAll(),
        },
      ]
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Active Sessions</Text>
        <View style={{ width: 40 }} />
      </View>

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color="#00C896" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
        >
          <Text style={styles.sectionNote}>
            These are all devices currently logged into your Toriapp account. Tap any device to
            remotely log it out.
          </Text>

          {sessions?.map((session) => (
            <View key={session.id} style={styles.sessionCard}>
              <View style={styles.sessionLeft}>
                <Text style={styles.sessionIcon}>
                  {session.platform === 'ios' ? '🍎' : session.platform === 'android' ? '🤖' : '💻'}
                </Text>
              </View>
              <View style={styles.sessionInfo}>
                <View style={styles.sessionTopRow}>
                  <Text style={styles.sessionDevice}>{session.deviceName}</Text>
                  {session.isCurrent && (
                    <View style={styles.currentBadge}>
                      <Text style={styles.currentBadgeText}>This device</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.sessionMeta}>
                  {session.ip} · Active{' '}
                  {new Date(session.lastActiveAt).toLocaleDateString('en-NG')}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={() => confirmDeleteSession(session)}
                disabled={isDeleting}
              >
                <Text style={styles.logoutBtnText}>Logout</Text>
              </TouchableOpacity>
            </View>
          ))}

          <TouchableOpacity
            style={styles.logoutAllBtn}
            onPress={confirmLogoutAll}
            disabled={isLoggingOutAll}
          >
            {isLoggingOutAll ? (
              <ActivityIndicator size="small" color="#FF4444" />
            ) : (
              <Text style={styles.logoutAllBtnText}>⚡ Logout All Devices</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1E1E1E',
  },
  backBtn: { padding: 8 },
  backBtnText: { color: '#FFFFFF', fontSize: 22 },
  headerTitle: {
    flex: 1,
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  sectionNote: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#666666',
    lineHeight: 20,
    marginTop: 16,
    marginBottom: 20,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111111',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    gap: 12,
  },
  sessionLeft: {
    width: 40,
    alignItems: 'center',
  },
  sessionIcon: { fontSize: 26 },
  sessionInfo: { flex: 1 },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  sessionDevice: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  currentBadge: {
    backgroundColor: '#00C89620',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  currentBadgeText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: '#00C896',
  },
  sessionMeta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#555555',
  },
  logoutBtn: {
    backgroundColor: '#FF444420',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#FF444450',
  },
  logoutBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    color: '#FF4444',
  },
  logoutAllBtn: {
    marginTop: 16,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FF4444',
  },
  logoutAllBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: '#FF4444',
  },
});
