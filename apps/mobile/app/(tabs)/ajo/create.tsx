/**
 * Create Ajo Group screen
 * Multi-step form: name → contribution amount → cycle → linked conversation
 */
import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../src/services/api';
import { formatAmount, ngnToKobo } from '@toriapp/shared';
import type { ConversationPreview } from '../../../src/stores/chatStore';

type Cycle = 'daily' | 'weekly' | 'monthly';

const PRESET_AMOUNTS_NGN = [500, 1000, 2000, 5000, 10000, 20000];
const CYCLE_OPTIONS: { key: Cycle; label: string; icon: string }[] = [
  { key: 'daily', label: 'Daily', icon: '📅' },
  { key: 'weekly', label: 'Weekly', icon: '🗓️' },
  { key: 'monthly', label: 'Monthly', icon: '📆' },
];

// ─── Step indicator ───────────────────────────────────────────────────────────

function StepDots({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.stepDots}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[styles.stepDot, i <= step - 1 && styles.stepDotActive]}
        />
      ))}
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function CreateAjoScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  // Form state
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [amountNgn, setAmountNgn] = useState('');
  const [cycle, setCycle] = useState<Cycle>('monthly');
  const [totalMembers, setTotalMembers] = useState('');
  const [conversationId, setConversationId] = useState('');

  const TOTAL_STEPS = 3;

  // Load conversations to link the Ajo group
  const { data: conversations } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await api.get<{ data: ConversationPreview[] }>('/messages/conversations');
      return res.data.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const kobo = ngnToKobo(Number(amountNgn));
      const res = await api.post<{ data: { id: string } }>('/ajo', {
        conversationId,
        name: name.trim(),
        contributionAmountKobo: kobo,
        cycle,
        totalMembers: Number(totalMembers),
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['ajo-groups'] });
      Alert.alert(
        'Group Piggy Created! 💰',
        `"${name}" is ready. Share with your group members to start collecting.`,
        [
          {
            text: 'View Group',
            onPress: () => {
              router.replace(`/(tabs)/ajo/${data.id}`);
            },
          },
        ]
      );
    },
    onError: (err: Error) => {
      Alert.alert('Failed', err.message ?? 'Could not create Group Piggy group.');
    },
  });

  function handleNext() {
    if (step === 1) {
      if (!name.trim() || name.trim().length < 3) {
        Alert.alert('Name required', 'Group name must be at least 3 characters.');
        return;
      }
      if (!amountNgn || Number(amountNgn) < 50) {
        Alert.alert('Invalid amount', 'Minimum contribution is ₦50.');
        return;
      }
    }
    if (step === 2) {
      const members = Number(totalMembers);
      if (!totalMembers || members < 2 || members > 50) {
        Alert.alert('Invalid members', 'Group must have 2–50 members.');
        return;
      }
    }
    if (step < TOTAL_STEPS) {
      setStep(step + 1);
    } else {
      // Final step — submit
      if (!conversationId) {
        Alert.alert('Select a conversation', 'Pick the group chat this Group Piggy belongs to.');
        return;
      }
      createMutation.mutate();
    }
  }

  const amountKobo = amountNgn ? ngnToKobo(Number(amountNgn)) : 0;
  const members = Number(totalMembers) || 0;
  const poolKobo = amountKobo * members;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => (step > 1 ? setStep(step - 1) : router.back())} style={styles.backBtn}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Create Group Piggy</Text>
            <StepDots step={step} total={TOTAL_STEPS} />
          </View>
          <View style={styles.backBtn} />
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Step 1: Name + Amount ── */}
          {step === 1 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Name & Amount</Text>
              <Text style={styles.stepSubtitle}>
                Give your Group Piggy a name and set how much each member contributes per cycle.
              </Text>

              <Text style={styles.fieldLabel}>Group Name</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="E.g. Abuja Market Women Group Piggy"
                placeholderTextColor="#444444"
                maxLength={80}
                returnKeyType="next"
              />

              <Text style={styles.fieldLabel}>Contribution Amount (₦)</Text>
              <TextInput
                style={styles.input}
                value={amountNgn}
                onChangeText={setAmountNgn}
                placeholder="0"
                placeholderTextColor="#444444"
                keyboardType="numeric"
                returnKeyType="done"
              />

              {/* Preset quick amounts */}
              <View style={styles.presetsRow}>
                {PRESET_AMOUNTS_NGN.map((amt) => (
                  <TouchableOpacity
                    key={amt}
                    style={[styles.presetChip, amountNgn === String(amt) && styles.presetChipActive]}
                    onPress={() => setAmountNgn(String(amt))}
                  >
                    <Text
                      style={[styles.presetText, amountNgn === String(amt) && styles.presetTextActive]}
                    >
                      ₦{amt.toLocaleString()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Payment Cycle</Text>
              <View style={styles.cycleRow}>
                {CYCLE_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.cycleCard, cycle === opt.key && styles.cycleCardActive]}
                    onPress={() => setCycle(opt.key)}
                  >
                    <Text style={styles.cycleIcon}>{opt.icon}</Text>
                    <Text style={[styles.cycleLabel, cycle === opt.key && styles.cycleLabelActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* ── Step 2: Members ── */}
          {step === 2 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Group Size</Text>
              <Text style={styles.stepSubtitle}>
                How many members will be in this Group Piggy? The rotation will be randomly assigned when the group fills up.
              </Text>

              <Text style={styles.fieldLabel}>Number of Members</Text>
              <TextInput
                style={styles.input}
                value={totalMembers}
                onChangeText={setTotalMembers}
                placeholder="E.g. 10"
                placeholderTextColor="#444444"
                keyboardType="numeric"
                returnKeyType="done"
              />

              {/* Quick size buttons */}
              <View style={styles.presetsRow}>
                {[5, 10, 15, 20].map((n) => (
                  <TouchableOpacity
                    key={n}
                    style={[styles.presetChip, totalMembers === String(n) && styles.presetChipActive]}
                    onPress={() => setTotalMembers(String(n))}
                  >
                    <Text
                      style={[styles.presetText, totalMembers === String(n) && styles.presetTextActive]}
                    >
                      {n} people
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Summary preview */}
              {amountKobo > 0 && members >= 2 && (
                <View style={styles.summaryCard}>
                  <Text style={styles.summaryTitle}>Group Summary</Text>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryKey}>Contribution</Text>
                    <Text style={styles.summaryVal}>{formatAmount(amountKobo)}/{cycle}</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryKey}>Pool per round</Text>
                    <Text style={[styles.summaryVal, styles.summaryValGreen]}>{formatAmount(poolKobo)}</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryKey}>Each member wins</Text>
                    <Text style={[styles.summaryVal, styles.summaryValGreen]}>{formatAmount(poolKobo)}</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryKey}>Total {cycle}s</Text>
                    <Text style={styles.summaryVal}>{members} cycles</Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* ── Step 3: Link conversation ── */}
          {step === 3 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Link to a Chat</Text>
              <Text style={styles.stepSubtitle}>
                Pick the group chat where your Group Piggy members are. Contributions and payouts will be announced there.
              </Text>

              {conversations && conversations.length > 0 ? (
                <>
                  {conversations
                    .filter((c) => c.type === 'group')
                    .map((c) => (
                      <TouchableOpacity
                        key={c.id}
                        style={[
                          styles.convoOption,
                          conversationId === c.id && styles.convoOptionActive,
                        ]}
                        onPress={() => setConversationId(c.id)}
                      >
                        <View style={styles.convoOptionAvatar}>
                          <Text style={styles.convoOptionAvatarText}>
                            {c.name.slice(0, 2).toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.convoOptionText}>
                          <Text style={styles.convoOptionName}>{c.name}</Text>
                          <Text style={styles.convoOptionMeta}>{c.type}</Text>
                        </View>
                        {conversationId === c.id && (
                          <Text style={styles.convoOptionCheck}>✓</Text>
                        )}
                      </TouchableOpacity>
                    ))}

                  {conversations.filter((c) => c.type === 'group').length === 0 && (
                    <View style={styles.noGroupsBox}>
                      <Text style={styles.noGroupsText}>
                        No group chats found. Create a group conversation first, then come back to start a Group Piggy.
                      </Text>
                    </View>
                  )}
                </>
              ) : (
                <View style={styles.noGroupsBox}>
                  <Text style={styles.noGroupsText}>Loading conversations…</Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* Bottom CTA */}
        <View style={[styles.ctaBar, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity
            style={[styles.ctaBtn, createMutation.isPending && styles.ctaBtnLoading]}
            onPress={handleNext}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? (
              <ActivityIndicator size="small" color="#0D0D0D" />
            ) : (
              <Text style={styles.ctaBtnText}>
                {step < TOTAL_STEPS ? `Next →` : 'Create Group Piggy'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1E1E1E',
  },
  backBtn: { width: 40 },
  backIcon: { fontSize: 22, color: '#00C896' },
  headerCenter: { flex: 1, alignItems: 'center', gap: 6 },
  headerTitle: {
    fontFamily: 'Syne_700Bold',
    fontSize: 16,
    color: '#FFFFFF',
  },
  stepDots: { flexDirection: 'row', gap: 6 },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2A2A2A',
  },
  stepDotActive: { backgroundColor: '#00C896' },
  stepContent: { gap: 16 },
  stepTitle: {
    fontFamily: 'Syne_700Bold',
    fontSize: 22,
    color: '#FFFFFF',
  },
  stepSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#666666',
    lineHeight: 20,
    marginTop: -8,
  },
  fieldLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: '#888888',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: -8,
  },
  input: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: -4,
  },
  presetChip: {
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
  },
  presetChipActive: {
    backgroundColor: '#00C89620',
    borderColor: '#00C896',
  },
  presetText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#777777',
  },
  presetTextActive: { color: '#00C896' },
  cycleRow: { flexDirection: 'row', gap: 10 },
  cycleCard: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  cycleCardActive: {
    borderColor: '#00C896',
    backgroundColor: '#00C89610',
  },
  cycleIcon: { fontSize: 22 },
  cycleLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: '#666666',
  },
  cycleLabelActive: { color: '#00C896' },
  summaryCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 14,
    padding: 16,
    gap: 10,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
    borderLeftWidth: 3,
    borderLeftColor: '#00C896',
    marginTop: 8,
  },
  summaryTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#AAAAAA',
    marginBottom: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryKey: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#666666',
  },
  summaryVal: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  summaryValGreen: { color: '#00C896' },
  convoOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    gap: 12,
  },
  convoOptionActive: {
    borderColor: '#00C896',
    backgroundColor: '#00C89610',
  },
  convoOptionAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  convoOptionAvatarText: {
    fontFamily: 'Syne_700Bold',
    fontSize: 14,
    color: '#00C896',
  },
  convoOptionText: { flex: 1 },
  convoOptionName: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  convoOptionMeta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#666666',
    marginTop: 2,
    textTransform: 'capitalize',
  },
  convoOptionCheck: {
    fontSize: 18,
    color: '#00C896',
  },
  noGroupsBox: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  noGroupsText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#555555',
    textAlign: 'center',
    lineHeight: 20,
  },
  ctaBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#0D0D0D',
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
});
