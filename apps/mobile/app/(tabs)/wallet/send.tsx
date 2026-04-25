import { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWalletStore } from '../../../src/stores/walletStore';
import { useAuthStore } from '../../../src/stores/authStore';
import { api as apiClient } from '../../../src/services/api';
import { ngnToKobo, formatAmount } from '@toriapp/shared';
import { isValidNigerianPhone, normalizePhone } from '../../../src/utils/phone';

// ─── Steps ────────────────────────────────────────────────────────────────────

type Step = 'recipient' | 'amount' | 'confirm' | 'done';

interface RecipientInfo {
  userId?: string;
  username?: string;
  displayName: string;
  phoneMasked?: string;
  avatarUrl?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function WalletSendScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ recipientId?: string; conversationId?: string }>();

  const { balanceKobo, setBalance, addTransaction } = useWalletStore();
  const { user } = useAuthStore();

  const [step, setStep] = useState<Step>('recipient');
  const [recipientInput, setRecipientInput] = useState('');
  const [recipient, setRecipient] = useState<RecipientInfo | null>(null);
  const [amountNgn, setAmountNgn] = useState('');
  const [note, setNote] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [txReference, setTxReference] = useState('');

  const pinRef = useRef<TextInput>(null);

  const amountKobo = ngnToKobo(parseFloat(amountNgn || '0'));
  const formattedAmount = amountKobo > 0 ? formatAmount(amountKobo) : '₦0';
  const hasEnoughBalance = amountKobo > 0 && amountKobo <= balanceKobo;

  // ─── Resolve recipient ─────────────────────────────────────────────────────

  async function resolveRecipient() {
    const val = recipientInput.trim();
    if (!val) return;

    setLoading(true);
    try {
      let query = val;
      // If it looks like a phone number, normalise to E.164
      if (val.startsWith('+') || val.startsWith('0') || /^\d{10,}$/.test(val)) {
        if (!isValidNigerianPhone(val)) {
          Alert.alert('Invalid Number', 'Enter a valid Nigerian phone number.');
          return;
        }
        const normalized = normalizePhone(val);
        if (!normalized) {
          Alert.alert('Invalid Number', 'Enter a valid Nigerian phone number.');
          return;
        }
        query = normalized;
      }

      const res = await apiClient.get<{ data: { id: string; username?: string; displayName: string; phoneMasked?: string; avatarUrl?: string }[] }>(`/users/search?q=${encodeURIComponent(query)}`);
      const results = res.data.data;
      if (!results?.length) throw new Error('not found');
      const found = results[0];
      setRecipient({ userId: found.id, username: found.username, displayName: found.displayName, phoneMasked: found.phoneMasked, avatarUrl: found.avatarUrl });
      setStep('amount');
    } catch {
      Alert.alert('Not Found', 'No Toriapp user found with that phone or username.');
    } finally {
      setLoading(false);
    }
  }

  // ─── Confirm & send ────────────────────────────────────────────────────────

  async function confirmSend() {
    if (pin.length !== 4) {
      Alert.alert('Enter PIN', 'Please enter your 4-digit transaction PIN.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.post<{
        data: { reference: string; transaction: { id: string; balanceAfterKobo: number } };
      }>('/wallet/send', {
        recipientId: recipient?.userId,
        amountKobo,
        note: note.trim() || undefined,
        pin,
        conversationId: params.conversationId,
      });

      const { reference, transaction } = res.data.data;
      setTxReference(reference);
      setBalance(transaction.balanceAfterKobo);
      addTransaction({
        id: transaction.id,
        reference,
        type: 'debit',
        amountKobo,
        balanceAfterKobo: transaction.balanceAfterKobo,
        description: note.trim() || `Sent to ${recipient?.displayName}`,
        recipientId: recipient?.userId,
        conversationId: params.conversationId,
        status: 'success',
        createdAt: new Date().toISOString(),
      });

      setStep('done');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Transfer failed. Try again.';
      Alert.alert('Transfer Failed', message);
    } finally {
      setLoading(false);
      setPin('');
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (step === 'recipient' || step === 'done' ? router.back() : setStep(getPrevStep(step)))}
          style={styles.backBtn}
        >
          <Text style={styles.backIcon}>{step === 'done' ? '✕' : '←'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Send Money</Text>
        <View style={styles.headerRight} />
      </View>

      {/* Step indicator */}
      {step !== 'done' && (
        <View style={styles.stepRow}>
          {(['recipient', 'amount', 'confirm'] as Step[]).map((s, i) => (
            <View key={s} style={styles.stepItem}>
              <View style={[styles.stepDot, step === s && styles.stepDotActive, stepOrder(step) > i && styles.stepDotDone]}>
                {stepOrder(step) > i
                  ? <Text style={styles.stepCheck}>✓</Text>
                  : <Text style={styles.stepNum}>{i + 1}</Text>
                }
              </View>
              {i < 2 && <View style={[styles.stepLine, stepOrder(step) > i && styles.stepLineDone]} />}
            </View>
          ))}
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

        {/* ── Step 1: Recipient ──────────────────────────────────────────── */}
        {step === 'recipient' && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Who you wan send to?</Text>
            <Text style={styles.stepSubtitle}>Enter phone number or @username</Text>

            <View style={styles.inputWrapper}>
              <Text style={styles.inputIcon}>🔍</Text>
              <TextInput
                style={styles.input}
                value={recipientInput}
                onChangeText={setRecipientInput}
                placeholder="+234 801 234 5678 or @username"
                placeholderTextColor="#555555"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="default"
                returnKeyType="done"
                onSubmitEditing={resolveRecipient}
              />
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, (!recipientInput.trim() || loading) && styles.btnDisabled]}
              onPress={resolveRecipient}
              disabled={!recipientInput.trim() || loading}
            >
              {loading
                ? <ActivityIndicator color="#0D0D0D" />
                : <Text style={styles.primaryBtnText}>Continue</Text>
              }
            </TouchableOpacity>

            {/* Balance reminder */}
            <View style={styles.balanceNote}>
              <Text style={styles.balanceNoteText}>Your balance: </Text>
              <Text style={styles.balanceNoteAmount}>{formatAmount(balanceKobo)}</Text>
            </View>
          </View>
        )}

        {/* ── Step 2: Amount ─────────────────────────────────────────────── */}
        {step === 'amount' && recipient && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>How much?</Text>

            {/* Recipient card */}
            <View style={styles.recipientCard}>
              <View style={styles.recipientAvatar}>
                <Text style={styles.recipientInitial}>
                  {recipient.displayName[0]?.toUpperCase() ?? '?'}
                </Text>
              </View>
              <View>
                <Text style={styles.recipientName}>{recipient.displayName}</Text>
                {recipient.username
                  ? <Text style={styles.recipientSub}>@{recipient.username}</Text>
                  : recipient.phoneMasked
                  ? <Text style={styles.recipientSub}>{recipient.phoneMasked}</Text>
                  : null
                }
              </View>
            </View>

            {/* Amount input */}
            <View style={styles.amountWrapper}>
              <Text style={styles.nairaSign}>₦</Text>
              <TextInput
                style={styles.amountInput}
                value={amountNgn}
                onChangeText={(v) => setAmountNgn(v.replace(/[^0-9.]/g, ''))}
                placeholder="0.00"
                placeholderTextColor="#333333"
                keyboardType="decimal-pad"
                autoFocus
              />
            </View>

            {/* Quick amounts */}
            <View style={styles.quickRow}>
              {[500, 1000, 2000, 5000].map((amt) => (
                <TouchableOpacity
                  key={amt}
                  style={styles.quickChip}
                  onPress={() => setAmountNgn(String(amt))}
                >
                  <Text style={styles.quickChipText}>₦{amt.toLocaleString()}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Note */}
            <TextInput
              style={styles.noteInput}
              value={note}
              onChangeText={setNote}
              placeholder="Add a note (optional)"
              placeholderTextColor="#555555"
              maxLength={100}
            />

            {!hasEnoughBalance && amountKobo > 0 && (
              <Text style={styles.errorText}>Insufficient balance. Top up first.</Text>
            )}

            <TouchableOpacity
              style={[styles.primaryBtn, !hasEnoughBalance && styles.btnDisabled]}
              onPress={() => setStep('confirm')}
              disabled={!hasEnoughBalance}
            >
              <Text style={styles.primaryBtnText}>Review Transfer</Text>
            </TouchableOpacity>

            <View style={styles.balanceNote}>
              <Text style={styles.balanceNoteText}>Available: </Text>
              <Text style={styles.balanceNoteAmount}>{formatAmount(balanceKobo)}</Text>
            </View>
          </View>
        )}

        {/* ── Step 3: Confirm ────────────────────────────────────────────── */}
        {step === 'confirm' && recipient && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Confirm Transfer</Text>

            <View style={styles.confirmCard}>
              <ConfirmRow label="To" value={recipient.displayName} />
              {recipient.username && <ConfirmRow label="Username" value={`@${recipient.username}`} />}
              <ConfirmRow label="Amount" value={formattedAmount} highlight />
              {note ? <ConfirmRow label="Note" value={note} /> : null}
              <ConfirmRow label="Fee" value="Free" />
            </View>

            <Text style={styles.pinLabel}>Enter your 4-digit PIN</Text>
            <View style={styles.pinDots}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={[styles.pinDot, pin.length > i && styles.pinDotFilled]} />
              ))}
            </View>
            {/* Hidden PIN input */}
            <TextInput
              ref={pinRef}
              style={styles.hiddenInput}
              value={pin}
              onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, 4))}
              keyboardType="number-pad"
              secureTextEntry
              autoFocus
              maxLength={4}
            />
            <TouchableOpacity style={styles.pinInputTap} onPress={() => pinRef.current?.focus()} />

            <TouchableOpacity
              style={[styles.primaryBtn, (pin.length < 4 || loading) && styles.btnDisabled]}
              onPress={confirmSend}
              disabled={pin.length < 4 || loading}
            >
              {loading
                ? <ActivityIndicator color="#0D0D0D" />
                : <Text style={styles.primaryBtnText}>Send {formattedAmount}</Text>
              }
            </TouchableOpacity>
          </View>
        )}

        {/* ── Step 4: Done ──────────────────────────────────────────────── */}
        {step === 'done' && (
          <View style={[styles.stepContent, styles.doneContent]}>
            <View style={styles.successIcon}>
              <Text style={styles.successCheck}>✓</Text>
            </View>
            <Text style={styles.doneTitle}>E don send!</Text>
            <Text style={styles.doneSubtitle}>
              {formattedAmount} don go to {recipient?.displayName}
            </Text>
            {txReference ? (
              <Text style={styles.doneRef}>Ref: {txReference}</Text>
            ) : null}

            <View style={styles.doneActions}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => {
                  setStep('recipient');
                  setRecipient(null);
                  setRecipientInput('');
                  setAmountNgn('');
                  setNote('');
                }}
              >
                <Text style={styles.secondaryBtnText}>Send Again</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => router.back()}
              >
                <Text style={styles.primaryBtnText}>Done</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.balanceNote}>
              <Text style={styles.balanceNoteText}>New balance: </Text>
              <Text style={styles.balanceNoteAmount}>{formatAmount(balanceKobo)}</Text>
            </View>
          </View>
        )}

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getPrevStep(step: Step): Step {
  if (step === 'amount') return 'recipient';
  if (step === 'confirm') return 'amount';
  return 'recipient';
}

function stepOrder(step: Step): number {
  return ['recipient', 'amount', 'confirm', 'done'].indexOf(step);
}

function ConfirmRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={confirmStyles.row}>
      <Text style={confirmStyles.label}>{label}</Text>
      <Text style={[confirmStyles.value, highlight && confirmStyles.highlight]}>{value}</Text>
    </View>
  );
}

const confirmStyles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: '#2A2A2A' },
  label: { color: '#888888', fontSize: 14, fontFamily: 'DMSans_400Regular' },
  value: { color: '#FFFFFF', fontSize: 14, fontFamily: 'DMSans_500Medium' },
  highlight: { color: '#00C896', fontSize: 16, fontFamily: 'Syne_700Bold' },
});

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

  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 40,
  },
  stepItem: { flexDirection: 'row', alignItems: 'center' },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1A1A1A',
    borderWidth: 1.5,
    borderColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: { borderColor: '#00C896' },
  stepDotDone: { backgroundColor: '#00C896', borderColor: '#00C896' },
  stepCheck: { color: '#0D0D0D', fontSize: 14, fontFamily: 'Syne_700Bold' },
  stepNum: { color: '#555555', fontSize: 12, fontFamily: 'DMSans_500Medium' },
  stepLine: { width: 40, height: 1.5, backgroundColor: '#2A2A2A', marginHorizontal: 4 },
  stepLineDone: { backgroundColor: '#00C896' },

  scroll: { paddingBottom: 40 },
  stepContent: { paddingHorizontal: 20, paddingTop: 8 },

  stepTitle: { color: '#FFFFFF', fontSize: 22, fontFamily: 'Syne_700Bold', marginBottom: 6 },
  stepSubtitle: { color: '#555555', fontSize: 14, fontFamily: 'DMSans_400Regular', marginBottom: 24 },

  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
    paddingHorizontal: 14,
    marginBottom: 20,
  },
  inputIcon: { fontSize: 16, marginRight: 10 },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'DMSans_400Regular',
    paddingVertical: 14,
  },

  recipientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#00C896',
    padding: 14,
    marginBottom: 24,
  },
  recipientAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0D0D0D',
    borderWidth: 1.5,
    borderColor: '#00C896',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  recipientInitial: { color: '#00C896', fontSize: 18, fontFamily: 'Syne_700Bold' },
  recipientName: { color: '#FFFFFF', fontSize: 16, fontFamily: 'DMSans_600SemiBold' },
  recipientSub: { color: '#555555', fontSize: 13, fontFamily: 'DMSans_400Regular' },

  amountWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  nairaSign: { color: '#00C896', fontSize: 36, fontFamily: 'Syne_700Bold', marginRight: 4 },
  amountInput: {
    color: '#FFFFFF',
    fontSize: 48,
    fontFamily: 'Syne_700Bold',
    minWidth: 120,
    textAlign: 'center',
  },

  quickRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  quickChip: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
    paddingVertical: 8,
    alignItems: 'center',
  },
  quickChipText: { color: '#00C896', fontSize: 12, fontFamily: 'DMSans_500Medium' },

  noteInput: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'DMSans_400Regular',
    marginBottom: 16,
  },
  errorText: { color: '#FF4444', fontSize: 13, fontFamily: 'DMSans_400Regular', marginBottom: 12 },

  confirmCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
    padding: 16,
    marginBottom: 28,
  },

  pinLabel: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'DMSans_500Medium',
    textAlign: 'center',
    marginBottom: 20,
  },
  pinDots: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginBottom: 24 },
  pinDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#1A1A1A',
    borderWidth: 1.5,
    borderColor: '#2A2A2A',
  },
  pinDotFilled: { backgroundColor: '#00C896', borderColor: '#00C896' },
  hiddenInput: { position: 'absolute', opacity: 0, height: 0 },
  pinInputTap: { position: 'absolute', width: '100%', height: 80, top: '50%' },

  primaryBtn: {
    backgroundColor: '#00C896',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  primaryBtnText: { color: '#0D0D0D', fontSize: 16, fontFamily: 'Syne_700Bold' },
  btnDisabled: { opacity: 0.4 },

  secondaryBtn: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
    borderWidth: 0.5,
    borderColor: '#2A2A2A',
  },
  secondaryBtnText: { color: '#FFFFFF', fontSize: 16, fontFamily: 'DMSans_600SemiBold' },

  balanceNote: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  balanceNoteText: { color: '#555555', fontSize: 13, fontFamily: 'DMSans_400Regular' },
  balanceNoteAmount: { color: '#00C896', fontSize: 13, fontFamily: 'DMSans_600SemiBold' },

  doneContent: { alignItems: 'center', paddingTop: 40 },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#00C896',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  successCheck: { color: '#0D0D0D', fontSize: 40, fontFamily: 'Syne_700Bold' },
  doneTitle: { color: '#FFFFFF', fontSize: 28, fontFamily: 'Syne_700Bold', marginBottom: 8 },
  doneSubtitle: { color: '#888888', fontSize: 15, fontFamily: 'DMSans_400Regular', textAlign: 'center', marginBottom: 8 },
  doneRef: { color: '#333333', fontSize: 12, fontFamily: 'DMSans_400Regular', marginBottom: 32 },
  doneActions: { flexDirection: 'row', width: '100%', marginBottom: 20 },
});
