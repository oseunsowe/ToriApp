/**
 * Ajo Group Detail Screen
 * Shows rotation schedule, contribution status, payout info, and contribute CTA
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
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../src/services/api';
import { useWalletStore } from '../../../src/stores/walletStore';
import { formatAmount } from '@toriapp/shared';

// ─── Types ────────────────────────────────────────────────────────────────────

interface RotationSlot {
  round: number;
  recipientId: string;
  recipientName: string;
  payoutAmountKobo: number;
  status: 'paid' | 'current' | 'upcoming';
}

interface Contribution {
  round: number;
  userId: string;
  name: string;
  amountKobo: number;
  paidAt: string;
}

interface AjoStatement {
  group: {
    id: string;
    name: string;
    contributionAmountKobo: number;
    cycle: string;
    totalMembers: number;
    currentRound: number;
    status: string;
    startedAt: string;
  };
  rotationSchedule: RotationSlot[];
  contributions: Contribution[];
  summary: {
    totalContributedKobo: number;
    roundsCompleted: number;
    roundsRemaining: number;
  };
}

// ─── Round status badge ───────────────────────────────────────────────────────

function RoundBadge({ status }: { status: string }) {
  const colors = {
    paid: { bg: '#00C89620', text: '#00C896' },
    current: { bg: '#FFAA0020', text: '#FFAA00' },
    upcoming: { bg: '#2A2A2A', text: '#666666' },
  };
  const c = colors[status as keyof typeof colors] ?? colors.upcoming;
  return (
    <View style={[styles.roundBadge, { backgroundColor: c.bg }]}>
      <Text style={[styles.roundBadgeText, { color: c.text }]}>
        {status === 'paid' ? 'PAID OUT' : status === 'current' ? 'ACTIVE' : 'UPCOMING'}
      </Text>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function AjoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const setBalance = useWalletStore((s) => s.setBalance);

  const [activeTab, setActiveTab] = useState<'rotation' | 'history'>('rotation');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['ajo-statement', id],
    queryFn: async () => {
      const res = await api.get<{ data: AjoStatement }>(`/ajo/${id}/statement`);
      return res.data.data;
    },
  });

  const contributeMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ data: { newBalanceKobo: number } }>(`/ajo/${id}/contribute`);
      return res.data.data;
    },
    onSuccess: ({ newBalanceKobo }) => {
      setBalance(newBalanceKobo);
      queryClient.invalidateQueries({ queryKey: ['ajo-statement', id] });
      queryClient.invalidateQueries({ queryKey: ['ajo-groups'] });
      Alert.alert('Contributed! 🎉', 'Your contribution has been recorded.');
    },
    onError: (err: Error) => {
      Alert.alert('Failed', err.message ?? 'Could not process contribution.');
    },
  });

  function handleContribute() {
    if (!data) return;
    Alert.alert(
      'Confirm Contribution',
      `Pay ${formatAmount(data.group.contributionAmountKobo)} for Round ${data.group.currentRound + 1}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Pay Now', onPress: () => contributeMutation.mutate() },
      ]
    );
  }

  if (isLoading) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#00C896" />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>Failed to load Group Piggy group.</Text>
        <TouchableOpacity onPress={() => refetch()} style={styles.retryBtn}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const { group, rotationSchedule, contributions, summary } = data;
  const isActive = group.status === 'active';
  const cycleLabel = group.cycle === 'weekly' ? 'week' : group.cycle === 'biweekly' ? '2 weeks' : 'month';

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{group.name}</Text>
        <View style={styles.statusDot}>
          <View
            style={[
              styles.statusIndicator,
              {
                backgroundColor:
                  group.status === 'active' ? '#00C896' :
                  group.status === 'paused' ? '#FFAA00' : '#555555',
              },
            ]}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor="#00C896" />
        }
      >
        {/* Stats cards row */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Per {cycleLabel}</Text>
            <Text style={styles.statValue}>{formatAmount(group.contributionAmountKobo)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Pool Size</Text>
            <Text style={styles.statValue}>
              {formatAmount(group.contributionAmountKobo * group.totalMembers)}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Round</Text>
            <Text style={styles.statValue}>
              {group.currentRound + 1}/{group.totalMembers}
            </Text>
          </View>
        </View>

        {/* Progress */}
        <View style={styles.section}>
          <View style={styles.progressWrap}>
            <View
              style={[
                styles.progressFill,
                { width: `${(summary.roundsCompleted / group.totalMembers) * 100}%` },
              ]}
            />
          </View>
          <View style={styles.progressLabels}>
            <Text style={styles.progressSub}>{summary.roundsCompleted} rounds completed</Text>
            <Text style={styles.progressSub}>{summary.roundsRemaining} remaining</Text>
          </View>
          <Text style={styles.totalContrib}>
            Total contributed: {formatAmount(summary.totalContributedKobo)}
          </Text>
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'rotation' && styles.tabActive]}
            onPress={() => setActiveTab('rotation')}
          >
            <Text style={[styles.tabText, activeTab === 'rotation' && styles.tabTextActive]}>
              Rotation Order
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'history' && styles.tabActive]}
            onPress={() => setActiveTab('history')}
          >
            <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
              History ({contributions.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Rotation Schedule */}
        {activeTab === 'rotation' && (
          <View style={styles.section}>
            {rotationSchedule.map((slot) => (
              <View
                key={slot.round}
                style={[
                  styles.rotationRow,
                  slot.status === 'current' && styles.rotationRowCurrent,
                ]}
              >
                <View style={styles.roundNumber}>
                  <Text style={styles.roundNumberText}>{slot.round}</Text>
                </View>
                <View style={styles.rotationInfo}>
                  <Text style={styles.rotationName}>{slot.recipientName}</Text>
                  <Text style={styles.rotationPayout}>
                    Gets {formatAmount(slot.payoutAmountKobo)}
                  </Text>
                </View>
                <RoundBadge status={slot.status} />
              </View>
            ))}
          </View>
        )}

        {/* Contribution History */}
        {activeTab === 'history' && (
          <View style={styles.section}>
            {contributions.length === 0 ? (
              <View style={styles.emptyHistory}>
                <Text style={styles.emptyHistoryText}>No contributions yet</Text>
              </View>
            ) : (
              [...contributions].reverse().map((c, i) => (
                <View key={i} style={styles.historyRow}>
                  <View>
                    <Text style={styles.historyName}>{c.name}</Text>
                    <Text style={styles.historyMeta}>
                      Round {c.round} · {new Date(c.paidAt).toLocaleDateString('en-NG')}
                    </Text>
                  </View>
                  <Text style={styles.historyAmount}>{formatAmount(c.amountKobo)}</Text>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Contribute CTA */}
      {isActive && (
        <View style={[styles.ctaBar, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity
            style={[styles.ctaBtn, contributeMutation.isPending && styles.ctaBtnLoading]}
            onPress={handleContribute}
            disabled={contributeMutation.isPending}
          >
            {contributeMutation.isPending ? (
              <ActivityIndicator size="small" color="#0D0D0D" />
            ) : (
              <Text style={styles.ctaBtnText}>
                Contribute {formatAmount(group.contributionAmountKobo)} — Round {group.currentRound + 1}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {group.status === 'completed' && (
        <View style={[styles.ctaBar, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.completedBanner}>
            <Text style={styles.completedText}>🎉 This Group Piggy is complete! All rounds paid out.</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1E1E1E',
    gap: 12,
  },
  backBtn: { padding: 4 },
  backIcon: { fontSize: 22, color: '#00C896' },
  headerTitle: {
    flex: 1,
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
  },
  statusDot: { width: 24, alignItems: 'center' },
  statusIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    padding: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
  },
  statLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: '#888888',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: {
    fontFamily: 'Syne_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  progressWrap: {
    height: 8,
    backgroundColor: '#2A2A2A',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#00C896',
    borderRadius: 4,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  progressSub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#555555',
  },
  totalContrib: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: '#888888',
    marginTop: 4,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 16,
    gap: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
  },
  tabActive: {
    backgroundColor: '#00C896',
    borderColor: '#00C896',
  },
  tabText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: '#666666',
  },
  tabTextActive: { color: '#0D0D0D' },
  rotationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1A1A1A',
    gap: 12,
  },
  rotationRowCurrent: {
    backgroundColor: '#00C89608',
    borderRadius: 10,
    paddingHorizontal: 8,
    marginHorizontal: -8,
  },
  roundNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundNumberText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: '#AAAAAA',
  },
  rotationInfo: { flex: 1 },
  rotationName: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  rotationPayout: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#666666',
    marginTop: 2,
  },
  roundBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  roundBadgeText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 9,
    letterSpacing: 0.5,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1A1A1A',
  },
  historyName: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: '#FFFFFF',
  },
  historyMeta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#555555',
    marginTop: 2,
  },
  historyAmount: {
    fontFamily: 'Syne_700Bold',
    fontSize: 14,
    color: '#00C896',
  },
  emptyHistory: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyHistoryText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#444444',
  },
  ctaBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#0D0D0D',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 0.5,
    borderTopColor: '#1E1E1E',
  },
  ctaBtn: {
    backgroundColor: '#00C896',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaBtnLoading: { opacity: 0.7 },
  ctaBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#0D0D0D',
  },
  completedBanner: {
    backgroundColor: '#1A1A1A',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
  },
  completedText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: '#888888',
  },
  errorText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: '#666666',
    marginBottom: 16,
  },
  retryBtn: {
    backgroundColor: '#00C896',
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#0D0D0D',
  },
});
