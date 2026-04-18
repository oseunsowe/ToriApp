/**
 * Privacy Center — "My Data" screen
 * Radical transparency + full user data control
 */
import { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../../src/services/api';
import { useBiometric } from '../../../src/hooks/useBiometric';

interface PrivacySummary {
  encryptionEnabled: boolean;
  dataRegion: string;
  hasAds: boolean;
  activeSessions: number;
  messageCount: number;
  pendingDeletion: boolean;
}

const WHAT_PADI_KNOWS = [
  { stored: true,  label: 'Your phone number (hashed, never raw)' },
  { stored: true,  label: 'Your username and display name' },
  { stored: true,  label: 'Message timestamps (NOT content)' },
  { stored: false, label: 'Your message content (zero knowledge)' },
  { stored: false, label: 'Who you message (sealed sender)' },
  { stored: false, label: 'Your location' },
  { stored: false, label: 'Anything sold to advertisers (never)' },
];

export default function PrivacyCenterScreen() {
  const insets = useSafeAreaInsets();
  const { authenticate } = useBiometric();
  const [accordionOpen, setAccordionOpen] = useState(false);
  const [requestingExport, setRequestingExport] = useState(false);

  const { data: summary, isLoading } = useQuery({
    queryKey: ['privacy-summary'],
    queryFn: async () => {
      const res = await api.get<{ data: PrivacySummary }>('/privacy/summary');
      return res.data.data;
    },
  });

  async function handleRequestExport() {
    setRequestingExport(true);
    try {
      await api.post('/privacy/export');
      Alert.alert(
        'Export requested',
        'Your data package will be ready in up to 48 hours. We\'ll notify you when it\'s available.',
        [{ text: 'OK' }]
      );
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.error?.message ?? 'Please try again');
    } finally {
      setRequestingExport(false);
    }
  }

  async function handleDeleteAccount() {
    const confirmed = await authenticate('Confirm identity to start account deletion');
    if (!confirmed) return;

    Alert.alert(
      'Delete Account',
      'Are you sure? This will permanently delete your account in 7 days. Your wallet balance will be returned first. This cannot be undone.',
      [
        { text: 'Cancel, Keep My Account', style: 'cancel' },
        {
          text: 'DELETE MY ACCOUNT',
          style: 'destructive',
          onPress: () => router.push('/settings/privacy/delete'),
        },
      ]
    );
  }

  if (isLoading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color="#00C896" />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerIcon}>🛡️</Text>
          <Text style={styles.headerTitle}>My Data</Text>
          <Text style={styles.headerSubtitle}>You own everything here</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Privacy score */}
        <View style={styles.scoreCard}>
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreBadgeText}>PROTECTED 🔒</Text>
          </View>
          <View style={styles.scoreItems}>
            <ScoreItem label="Messages encrypted" active={summary?.encryptionEnabled ?? true} />
            <ScoreItem label="Data in Nigeria" active={summary?.dataRegion === 'NG'} />
            <ScoreItem label="No ads" active={!(summary?.hasAds ?? false)} />
          </View>
        </View>

        {/* Action cards grid */}
        <Text style={styles.sectionTitle}>DATA YOU CONTROL</Text>
        <View style={styles.grid}>
          {/* Download my data */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={handleRequestExport}
            disabled={requestingExport}
          >
            <Text style={styles.actionCardIcon}>📦</Text>
            <Text style={styles.actionCardTitle}>Download My Data</Text>
            <Text style={styles.actionCardDesc}>
              Get everything PADI knows about you
            </Text>
            <Text style={styles.actionCardMeta}>JSON + ZIP · 48hr max</Text>
            <View style={[styles.actionBtn, styles.actionBtnGreen]}>
              {requestingExport ? (
                <ActivityIndicator size="small" color="#00C896" />
              ) : (
                <Text style={styles.actionBtnTextGreen}>Request Download</Text>
              )}
            </View>
          </TouchableOpacity>

          {/* Delete messages */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/settings/privacy/sessions')}
          >
            <Text style={styles.actionCardIcon}>🗑️</Text>
            <Text style={styles.actionCardTitle}>Delete My Messages</Text>
            <Text style={styles.actionCardDesc}>
              Delete for everyone, everywhere
            </Text>
            <Text style={styles.actionCardMeta}>
              {(summary?.messageCount ?? 0).toLocaleString()} messages sent
            </Text>
            <View style={[styles.actionBtn, styles.actionBtnRed]}>
              <Text style={styles.actionBtnTextRed}>Select &amp; Delete</Text>
            </View>
          </TouchableOpacity>

          {/* Active sessions */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/settings/privacy/sessions')}
          >
            <Text style={styles.actionCardIcon}>📱</Text>
            <Text style={styles.actionCardTitle}>Active Sessions</Text>
            <Text style={styles.actionCardDesc}>
              {summary?.activeSessions ?? 0} device
              {(summary?.activeSessions ?? 0) !== 1 ? 's' : ''} logged in
            </Text>
            <Text style={styles.actionCardMeta}>Remote logout any device</Text>
            <View style={[styles.actionBtn, styles.actionBtnGreen]}>
              <Text style={styles.actionBtnTextGreen}>See All Sessions →</Text>
            </View>
          </TouchableOpacity>

          {/* Account deletion */}
          <TouchableOpacity style={styles.actionCard} onPress={handleDeleteAccount}>
            <Text style={styles.actionCardIcon}>❌</Text>
            <Text style={styles.actionCardTitle}>Account Deletion</Text>
            <Text style={styles.actionCardDesc}>
              Complete account wipe in 7 days
            </Text>
            <Text style={styles.actionCardMeta}>Wallet balance returned first</Text>
            <View style={[styles.actionBtn, styles.actionBtnRedFill]}>
              <Text style={styles.actionBtnTextWhite}>
                {summary?.pendingDeletion ? 'Cancel Deletion' : 'Start Deletion'}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* What PADI knows accordion */}
        <TouchableOpacity
          style={styles.accordionHeader}
          onPress={() => setAccordionOpen((o) => !o)}
        >
          <Text style={styles.accordionTitle}>What PADI Knows About You</Text>
          <Text style={styles.accordionChevron}>{accordionOpen ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        {accordionOpen && (
          <View style={styles.accordion}>
            {WHAT_PADI_KNOWS.map((item, i) => (
              <View key={i} style={styles.accordionItem}>
                <Text style={styles.accordionItemIcon}>
                  {item.stored ? '✅' : '❌'}
                </Text>
                <Text
                  style={[
                    styles.accordionItemText,
                    !item.stored && styles.accordionItemTextNo,
                  ]}
                >
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function ScoreItem({ label, active }: { label: string; active: boolean }) {
  return (
    <View style={styles.scoreItem}>
      <View style={[styles.scoreDot, active ? styles.scoreDotActive : styles.scoreDotInactive]} />
      <Text style={styles.scoreItemLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D0D0D',
  },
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
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerIcon: { fontSize: 28, marginBottom: 2 },
  headerTitle: {
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#00C896',
    marginTop: 2,
  },
  scroll: { flex: 1, paddingHorizontal: 16 },
  sectionTitle: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    color: '#555555',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 24,
    marginBottom: 12,
  },

  // Score card
  scoreCard: {
    marginTop: 20,
    backgroundColor: '#111111',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#00C89630',
  },
  scoreBadge: {
    alignSelf: 'center',
    backgroundColor: '#00C89620',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 8,
    marginBottom: 16,
  },
  scoreBadgeText: {
    fontFamily: 'Syne_700Bold',
    fontSize: 14,
    color: '#00C896',
  },
  scoreItems: { gap: 10 },
  scoreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  scoreDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  scoreDotActive: { backgroundColor: '#00C896' },
  scoreDotInactive: { backgroundColor: '#FF4444' },
  scoreItemLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#CCCCCC',
  },

  // Grid
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    width: '47%',
    backgroundColor: '#111111',
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  actionCardIcon: { fontSize: 24, marginBottom: 4 },
  actionCardTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  actionCardDesc: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#666666',
    lineHeight: 16,
  },
  actionCardMeta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: '#444444',
    marginTop: 2,
    marginBottom: 8,
  },
  actionBtn: {
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
  },
  actionBtnGreen: { borderColor: '#00C896', backgroundColor: 'transparent' },
  actionBtnRed: { borderColor: '#FF4444', backgroundColor: 'transparent' },
  actionBtnRedFill: { borderColor: '#FF4444', backgroundColor: '#FF4444' },
  actionBtnTextGreen: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: '#00C896',
  },
  actionBtnTextRed: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: '#FF4444',
  },
  actionBtnTextWhite: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: '#FFFFFF',
  },

  // Accordion
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 4,
    backgroundColor: '#111111',
    borderRadius: 12,
    padding: 16,
  },
  accordionTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#CCCCCC',
  },
  accordionChevron: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#555555',
  },
  accordion: {
    backgroundColor: '#0E0E0E',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  accordionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  accordionItemIcon: { fontSize: 14, marginTop: 1 },
  accordionItemText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#CCCCCC',
    flex: 1,
    lineHeight: 18,
  },
  accordionItemTextNo: {
    color: '#666666',
    textDecorationLine: 'line-through',
  },
});
