/**
 * Wallet Withdraw (Bank Transfer) screen
 * Select bank → enter account → verify → enter amount → submit to Paystack/settlement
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
  FlatList,
  Modal,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation } from '@tanstack/react-query';
import { api } from '../../../src/services/api';
import { useAuthStore } from '../../../src/stores/authStore';
import { useWalletStore } from '../../../src/stores/walletStore';
import { ngnToKobo, formatAmount } from '@toriapp/shared';

type Step = 'bank-details' | 'amount' | 'pending';

const NIGERIAN_BANKS = [
  { name: 'Access Bank', code: '044' },
  { name: 'First Bank', code: '011' },
  { name: 'Guaranty Trust Bank (GTBank)', code: '058' },
  { name: 'Zenith Bank', code: '057' },
  { name: 'United Bank for Africa (UBA)', code: '033' },
  { name: 'Union Bank', code: '032' },
  { name: 'Wema Bank', code: '035' },
  { name: 'Sterling Bank', code: '232' },
  { name: 'Stanbic IBTC', code: '221' },
  { name: 'Polaris Bank', code: '076' },
  { name: 'Keystone Bank', code: '082' },
  { name: 'Heritage Bank', code: '030' },
  { name: 'Ecobank', code: '050' },
  { name: 'Fidelity Bank', code: '214' },
  { name: 'Fidelity Bank', code: '070' },
  { name: 'Standard Chartered Bank', code: '068' },
  { name: 'Citibank Nigeria', code: '023' },
  { name: 'FCMB', code: '214' },
  { name: 'Providus Bank', code: '101' },
  { name: 'Titan Bank', code: '102' },
];

const MIN_AMOUNT_NGN = 50;
const MAX_AMOUNT_NGN = 500_000;

export default function WalletWithdrawScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { balanceKobo } = useWalletStore();

  const [step, setStep] = useState<Step>('bank-details');
  const [selectedBank, setSelectedBank] = useState<{ name: string; code: string } | null>(null);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [amountNgn, setAmountNgn] = useState('');
  const [narration, setNarration] = useState('');
  const [reference, setReference] = useState('');

  const amountKobo = ngnToKobo(parseFloat(amountNgn || '0'));
  const amountValid = amountKobo >= ngnToKobo(MIN_AMOUNT_NGN) && amountKobo <= ngnToKobo(MAX_AMOUNT_NGN) && amountKobo <= balanceKobo;
  const accountValid = accountNumber.length === 10 && /^\d+$/.test(accountNumber) && accountName.length > 0;
  const bankValid = selectedBank !== null;

  const resolveAccountMutation = useMutation({
    mutationFn: async () => {
      const res = await api.get<{ data: { accountName: string } }>(
        `/wallet/resolve-account?accountNumber=${accountNumber}&bankCode=${selectedBank?.code}`
      );
      return res.data.data;
    },
    onSuccess: (data) => {
      setAccountName(data.accountName);
    },
    onError: (err: Error) => {
      Alert.alert('Verification Failed', err.message ?? 'Could not resolve account. Check account number and bank.');
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ data: { reference: string; newBalanceKobo: number } }>(
        '/wallet/withdraw',
        {
          amountKobo,
          accountNumber,
          bankCode: selectedBank?.code,
          accountName,
          narration: narration || undefined,
        }
      );
      return res.data.data;
    },
    onSuccess: (data) => {
      setReference(data.reference);
      setStep('pending');
    },
    onError: (err: Error) => {
      Alert.alert('Withdrawal Failed', err.message ?? 'Could not initiate withdrawal.');
    },
  });

  function handleVerifyAccount() {
    if (!bankValid || !accountNumber || accountNumber.length !== 10) {
      Alert.alert('Invalid Input', 'Select a bank and enter a 10-digit account number.');
      return;
    }
    resolveAccountMutation.mutate();
  }

  function handleWithdraw() {
    if (!amountValid) {
      Alert.alert(
        'Invalid Amount',
        `Enter amount between ₦${MIN_AMOUNT_NGN} and ₦${Math.min(MAX_AMOUNT_NGN, balanceKobo / 100).toLocaleString('en-NG')}.`
      );
      return;
    }
    Alert.alert(
      'Confirm Withdrawal',
      `₦${amountNgn} to ${selectedBank?.name}\nAccount: ${accountNumber}\n\nNote: This will arrive in 1–24 hours.`,
      [
        { text: 'Cancel', onPress: () => {} },
        {
          text: 'Withdraw',
          onPress: () => withdrawMutation.mutate(),
        },
      ]
    );
  }

  if (step === 'pending') {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Withdraw</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={[styles.pendingWrap, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.pendingCard}>
            <Text style={styles.pendingIcon}>⏳</Text>
            <Text style={styles.pendingTitle}>Withdrawal Submitted</Text>
            <Text style={styles.pendingAmount}>{formatAmount(amountKobo)}</Text>
            <Text style={styles.pendingText}>
              Transfer to {selectedBank?.name}\n{accountNumber}
            </Text>
            <Text style={styles.pendingSubtext}>Arrives in 1–24 hours</Text>
            <Text style={styles.referenceText}>Ref: {reference}</Text>
          </View>

          <TouchableOpacity
            style={styles.doneBtn}
            onPress={() => router.replace('/(tabs)/wallet')}
          >
            <Text style={styles.doneBtnText}>Back to Wallet</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Withdraw</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
          {step === 'bank-details' && (
            <>
              {/* Bank selection */}
              <View style={styles.section}>
                <Text style={styles.label}>Select Bank</Text>
                <TouchableOpacity
                  style={[styles.bankBtn, selectedBank && styles.bankBtnActive]}
                  onPress={() => setBankModalOpen(true)}
                >
                  <Text style={[styles.bankBtnText, selectedBank && styles.bankBtnTextActive]}>
                    {selectedBank ? selectedBank.name : 'Choose a bank...'}
                  </Text>
                  <Text style={styles.bankBtnChevron}>›</Text>
                </TouchableOpacity>
              </View>

              {/* Account number */}
              <View style={styles.section}>
                <Text style={styles.label}>Account Number</Text>
                <TextInput
                  style={styles.input}
                  placeholder="10 digits"
                  placeholderTextColor="#555555"
                  value={accountNumber}
                  onChangeText={(text) => setAccountNumber(text.replace(/\D/g, '').slice(0, 10))}
                  keyboardType="number-pad"
                  maxLength={10}
                  editable={bankValid}
                />
              </View>

              {/* Resolved account name */}
              {accountNumber.length === 10 && !accountName && (
                <View style={styles.section}>
                  <TouchableOpacity
                    style={[styles.verifyBtn, resolveAccountMutation.isPending && styles.verifyBtnDisabled]}
                    onPress={handleVerifyAccount}
                    disabled={resolveAccountMutation.isPending}
                  >
                    {resolveAccountMutation.isPending ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.verifyBtnText}>Verify Account</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {accountName && (
                <View style={styles.infoCard}>
                  <Text style={styles.infoLabel}>Account Name</Text>
                  <Text style={styles.infoValue}>{accountName}</Text>
                  <TouchableOpacity onPress={() => { setAccountName(''); setAccountNumber(''); }}>
                    <Text style={styles.changeLink}>Change account</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}

          {step === 'amount' && (
            <>
              {/* Amount input */}
              <View style={styles.section}>
                <Text style={styles.label}>How much do you want to withdraw?</Text>
                <View style={styles.inputWrap}>
                  <Text style={styles.currencySymbol}>₦</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0"
                    placeholderTextColor="#555555"
                    value={amountNgn}
                    onChangeText={setAmountNgn}
                    keyboardType="decimal-pad"
                    maxLength={12}
                  />
                </View>
              </View>

              {/* Balance info */}
              <View style={styles.balanceInfo}>
                <Text style={styles.balanceInfoLabel}>Available balance</Text>
                <Text style={styles.balanceInfoAmount}>{formatAmount(balanceKobo)}</Text>
              </View>

              {/* Narration (optional) */}
              <View style={styles.section}>
                <Text style={styles.label}>Narration (optional)</Text>
                <TextInput
                  style={[styles.input, { minHeight: 60 }]}
                  placeholder="e.g., Rent payment"
                  placeholderTextColor="#555555"
                  value={narration}
                  onChangeText={setNarration}
                  maxLength={100}
                  multiline
                />
              </View>

              {/* Recipient info card */}
              {accountName && (
                <View style={styles.recipientCard}>
                  <Text style={styles.recipientLabel}>To</Text>
                  <Text style={styles.recipientName}>{accountName}</Text>
                  <Text style={styles.recipientBank}>
                    {selectedBank?.name} • {accountNumber}
                  </Text>
                </View>
              )}
            </>
          )}
        </ScrollView>

        {/* Bottom CTA */}
        {step === 'bank-details' && (
          <View style={[styles.ctaBar, { paddingBottom: insets.bottom + 12 }]}>
            <TouchableOpacity
              style={[styles.ctaBtn, !accountValid && styles.ctaBtnDisabled]}
              onPress={() => setStep('amount')}
              disabled={!accountValid}
            >
              <Text style={styles.ctaBtnText}>Continue to Amount</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 'amount' && (
          <View style={[styles.ctaBar, { paddingBottom: insets.bottom + 12, gap: 8, flexDirection: 'row' }]}>
            <TouchableOpacity
              style={[styles.ctaBtn, styles.ctaBtnSecondary, { flex: 1 }]}
              onPress={() => setStep('bank-details')}
            >
              <Text style={styles.ctaBtnTextSecondary}>Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.ctaBtn, !amountValid && styles.ctaBtnDisabled, { flex: 1 }]}
              onPress={handleWithdraw}
              disabled={!amountValid || withdrawMutation.isPending}
            >
              {withdrawMutation.isPending ? (
                <ActivityIndicator size="small" color="#0D0D0D" />
              ) : (
                <Text style={styles.ctaBtnText}>Withdraw</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Bank picker modal */}
      <Modal
        visible={bankModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setBankModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { marginTop: insets.top }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Bank</Text>
              <TouchableOpacity onPress={() => setBankModalOpen(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={NIGERIAN_BANKS}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.bankOption}
                  onPress={() => {
                    setSelectedBank(item);
                    setAccountNumber('');
                    setAccountName('');
                    setBankModalOpen(false);
                  }}
                >
                  <Text style={[styles.bankOptionText, selectedBank?.code === item.code && styles.bankOptionTextActive]}>
                    {item.name}
                  </Text>
                  {selectedBank?.code === item.code && <Text style={styles.bankOptionCheck}>✓</Text>}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },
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

  section: { paddingHorizontal: 16, marginTop: 24 },
  label: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 12,
  },

  bankBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  bankBtnActive: { borderColor: '#00C896' },
  bankBtnText: { flex: 1, color: '#555555', fontFamily: 'DMSans_500Medium', fontSize: 15 },
  bankBtnTextActive: { color: '#FFFFFF' },
  bankBtnChevron: { color: '#555555', fontSize: 20 },

  input: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'DMSans_500Medium',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },

  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#00C896',
    paddingHorizontal: 16,
  },
  currencySymbol: { fontSize: 28, color: '#00C896', fontFamily: 'Syne_700Bold' },

  verifyBtn: {
    backgroundColor: '#00C896',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  verifyBtnDisabled: { opacity: 0.5 },
  verifyBtnText: { fontFamily: 'DMSans_600SemiBold', fontSize: 15, color: '#0D0D0D' },

  infoCard: {
    marginTop: 24,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#00C89630',
    padding: 16,
  },
  infoLabel: { fontFamily: 'DMSans_400Regular', fontSize: 12, color: '#555555', marginBottom: 6 },
  infoValue: { fontFamily: 'DMSans_600SemiBold', fontSize: 18, color: '#FFFFFF', marginBottom: 12 },
  changeLink: { fontFamily: 'DMSans_500Medium', fontSize: 13, color: '#00C896' },

  balanceInfo: {
    marginHorizontal: 16,
    marginTop: 20,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#00C89630',
    padding: 16,
    alignItems: 'center',
  },
  balanceInfoLabel: { fontFamily: 'DMSans_400Regular', fontSize: 12, color: '#555555', marginBottom: 4 },
  balanceInfoAmount: { fontFamily: 'Syne_700Bold', fontSize: 24, color: '#00C896' },

  recipientCard: {
    marginHorizontal: 16,
    marginTop: 24,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#00C89630',
    padding: 16,
  },
  recipientLabel: { fontFamily: 'DMSans_400Regular', fontSize: 12, color: '#555555', marginBottom: 4 },
  recipientName: { fontFamily: 'DMSans_600SemiBold', fontSize: 16, color: '#FFFFFF', marginBottom: 4 },
  recipientBank: { fontFamily: 'DMSans_400Regular', fontSize: 12, color: '#888888' },

  pendingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  pendingCard: {
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#FFAA0030',
    padding: 24,
    marginBottom: 24,
  },
  pendingIcon: { fontSize: 48, marginBottom: 12 },
  pendingTitle: { fontFamily: 'Syne_700Bold', fontSize: 20, color: '#FFFFFF', marginBottom: 8 },
  pendingAmount: { fontFamily: 'Syne_700Bold', fontSize: 32, color: '#00C896', marginBottom: 12 },
  pendingText: { fontFamily: 'DMSans_400Regular', fontSize: 13, color: '#888888', textAlign: 'center', lineHeight: 18, marginBottom: 8 },
  pendingSubtext: { fontFamily: 'DMSans_400Regular', fontSize: 12, color: '#555555', marginBottom: 12 },
  referenceText: { fontFamily: 'DMSans_400Regular', fontSize: 11, color: '#444444' },

  doneBtn: {
    backgroundColor: '#00C896',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 40,
  },
  doneBtnText: { fontFamily: 'DMSans_600SemiBold', fontSize: 16, color: '#0D0D0D' },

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
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  ctaBtnDisabled: { opacity: 0.5 },
  ctaBtnSecondary: { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2A2A2A' },
  ctaBtnText: { fontFamily: 'DMSans_600SemiBold', fontSize: 16, color: '#0D0D0D' },
  ctaBtnTextSecondary: { fontFamily: 'DMSans_600SemiBold', fontSize: 16, color: '#FFFFFF' },

  modalOverlay: { flex: 1, backgroundColor: '#0D0D0D' },
  modalContent: { flex: 1, backgroundColor: '#0D0D0D', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1E1E1E',
  },
  modalTitle: { fontFamily: 'Syne_700Bold', fontSize: 18, color: '#FFFFFF' },
  modalClose: { fontSize: 24, color: '#FFFFFF' },
  bankOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1A1A1A',
  },
  bankOptionText: { flex: 1, fontFamily: 'DMSans_500Medium', fontSize: 15, color: '#FFFFFF' },
  bankOptionTextActive: { color: '#00C896' },
  bankOptionCheck: { fontFamily: 'Syne_700Bold', fontSize: 18, color: '#00C896' },
});
