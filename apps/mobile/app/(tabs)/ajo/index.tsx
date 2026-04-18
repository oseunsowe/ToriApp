/**
 * Ajo Groups list screen — Toriapp's killer feature
 */
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../../src/services/api';
import { formatAmount } from '@toriapp/shared';

interface AjoGroup {
  id: string;
  name: string;
  memberCount: number;
  contributionAmountKobo: number;
  frequency: 'weekly' | 'biweekly' | 'monthly';
  status: 'active' | 'paused' | 'completed';
  currentPosition: number;
  totalMembers: number;
  nextPayoutName?: string;
  nextPayoutDate?: string;
  myTurnDate?: string;
}

const STATUS_COLORS: Record<string, string> = {
  active: '#00C896',
  paused: '#FFAA00',
  completed: '#555555',
};

export default function AjoScreen() {
  const insets = useSafeAreaInsets();

  const { data: groups, isLoading, refetch } = useQuery({
    queryKey: ['ajo-groups'],
    queryFn: async () => {
      const res = await api.get<{ data: AjoGroup[] }>('/ajo');
      return res.data.data;
    },
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Ajo Groups 💰</Text>
        <TouchableOpacity style={styles.createBtn} onPress={() => router.push('/(tabs)/ajo/create')}>
          <Text style={styles.createBtnText}>+ Create Ajo</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor="#00C896" />
        }
      >
        {/* Explainer (shown when empty) */}
        {!groups?.length && !isLoading && (
          <View style={styles.explainer}>
            <Text style={styles.explainerIcon}>🤝</Text>
            <Text style={styles.explainerTitle}>What is Ajo?</Text>
            <Text style={styles.explainerText}>
              Ajo (also called Esusu) is a rotating savings group. A group of people contribute
              the same amount each period, and one member gets the full pot in rotation. It's a
              trusted savings tradition across Nigeria.
            </Text>
            <TouchableOpacity style={styles.createBtnLarge} onPress={() => router.push('/(tabs)/ajo/create')}>
              <Text style={styles.createBtnLargeText}>Start Your First Ajo →</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Group cards */}
        {groups?.map((group) => (
          <TouchableOpacity
            key={group.id}
            style={styles.groupCard}
            onPress={() => router.push(`/(tabs)/ajo/${group.id}`)}
          >
            {/* Green left accent matches brand pattern */}
            <View style={styles.groupCardInner}>
              <View style={styles.groupTop}>
                <View style={styles.groupTitleRow}>
                  <Text style={styles.groupName}>{group.name}</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: `${STATUS_COLORS[group.status]}20` },
                    ]}
                  >
                    <Text
                      style={[styles.statusText, { color: STATUS_COLORS[group.status] }]}
                    >
                      {group.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={styles.groupMeta}>
                  {group.memberCount} members
                </Text>
              </View>

              <Text style={styles.contribution}>
                {formatAmount(group.contributionAmountKobo)}/
                {group.frequency === 'weekly' ? 'week' : group.frequency === 'biweekly' ? '2 weeks' : 'month'}
              </Text>

              {/* Progress bar */}
              <View style={styles.progressWrap}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${(group.currentPosition / group.totalMembers) * 100}%`,
                    },
                  ]}
                />
              </View>
              <Text style={styles.progressLabel}>
                {group.currentPosition}/{group.totalMembers} members paid out
              </Text>

              {group.nextPayoutName && (
                <Text style={styles.nextPayout}>
                  <Text style={styles.nextPayoutLabel}>Next Payout: </Text>
                  <Text style={styles.nextPayoutName}>{group.nextPayoutName}</Text>
                  {group.nextPayoutDate ? ` — ${group.nextPayoutDate}` : ''}
                </Text>
              )}

              {group.myTurnDate && (
                <Text style={styles.myTurn}>Your turn: {group.myTurnDate}</Text>
              )}
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1E1E1E',
  },
  headerTitle: {
    fontFamily: 'Syne_700Bold',
    fontSize: 20,
    color: '#FFFFFF',
  },
  createBtn: {
    backgroundColor: '#00C896',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  createBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: '#0D0D0D',
  },
  explainer: {
    alignItems: 'center',
    paddingTop: 48,
    paddingHorizontal: 16,
    gap: 12,
  },
  explainerIcon: { fontSize: 48 },
  explainerTitle: {
    fontFamily: 'Syne_700Bold',
    fontSize: 20,
    color: '#FFFFFF',
  },
  explainerText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#777777',
    textAlign: 'center',
    lineHeight: 22,
  },
  createBtnLarge: {
    backgroundColor: '#00C896',
    borderRadius: 14,
    paddingHorizontal: 24,
    paddingVertical: 14,
    marginTop: 8,
  },
  createBtnLargeText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: '#0D0D0D',
  },
  groupCard: {
    marginTop: 12,
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    overflow: 'hidden',
    borderLeftWidth: 3,
    borderLeftColor: '#00C896',
  },
  groupCardInner: {
    padding: 16,
    gap: 8,
  },
  groupTop: { gap: 2 },
  groupTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupName: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#FFFFFF',
    flex: 1,
  },
  statusBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 10,
    letterSpacing: 0.5,
  },
  groupMeta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#666666',
  },
  contribution: {
    fontFamily: 'Syne_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
  },
  progressWrap: {
    height: 6,
    backgroundColor: '#2A2A2A',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#00C896',
    borderRadius: 3,
  },
  progressLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#555555',
  },
  nextPayout: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
  },
  nextPayoutLabel: { color: '#888888' },
  nextPayoutName: {
    color: '#00C896',
    fontFamily: 'DMSans_600SemiBold',
  },
  myTurn: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#666666',
  },
});
