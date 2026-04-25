/**
 * Wallet Fund (Add Money) screen
 * Paystack integration: enter amount → pay → verify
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
  Linking,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation } from '@tanstack/react-query';
import { api } from '../../../src/services/api';
import { useAuthStore } from '../../../src/stores/authStore';
import { useWalletStore } from '../../../src/stores/walletStore';
import { ngnToKobo, formatAmount } from '@toriapp/shared';

type Step = 'amount' | 'pending' | 'success';

const PRESET_AMOUNTS_NGN = [500, 1000, 2000, 5000, 10000, 20000];
const MIN_AMOUNT_NGN = 100;
const MAX_AMOUNT_NGN = 10_000_000;

export default function WalletFundScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { balanceKobo, setBalance } = useWalletStore();

  const [step, setStep] = useState<Step>('amount');
  const [amountNgn, setAmountNgn] = useState('');
  const [paymentUrl, setPaymentUrl] = useState('');
  const [reference, setReference] = useState('');
  const [fundedAmount, setFundedAmount] = useState(0);
  const payerEmail = user?.username ? `${user.username}@toriapp.ng` : 'user@toriapp.ng';

  const amountKobo = ngnToKobo(parseFloat(amountNgn || '0'));
  const amountValid = amountKobo >= ngnToKobo(MIN_AMOUNT_NGN) && amountKobo <= ngnToKobo(MAX_AMOUNT_NGN);

  const initiateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ data: { paymentUrl: string; reference: string } }>('/wallet/fund', {
        amountKobo,
        email: payerEmail,
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      setPaymentUrl(data.paymentUrl);
      setReference(data.reference);
      setFundedAmount(amountKobo);
      setStep('pending');
      // Open Paystack URL
      Linking.openURL(data.paymentUrl).catch(() => {
        Alert.alert('Error', 'Could not open payment URL. Please try again.');
        setStep('amount');
      });
    },
    onError: (err: Error) => {
      Alert.alert('Failed', err.message ?? 'Could not initiate payment.');
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ data: { status: string; amountKobo: number; credited: boolean } }>(
        '/wallet/fund/verify',
        { reference }
      );
      return res.data.data;
    },
    onSuccess: (data) => {
      if (data.credited) {
        setBalance(balanceKobo + fundedAmount);
        setStep('success');
      } else {
        Alert.alert('Payment Status', 'Payment not yet verified. Please try again in a moment.');
      }
    },
    onError: (err: Error) => {
      Alert.alert('Verification Failed', err.message ?? 'Could not verify payment.');
    },
  });

  function handleSelectPreset(amount: number) {
    setAmountNgn(String(amount));
  }

  function handleInitiate() {
    if (!amountValid) {
      Alert.alert('Invalid Amount', `Enter amount between ₦${MIN_AMOUNT_NGN} and ₦${MAX_AMOUNT_NGN.toLocaleString('en-NG')}.`);
      return;
    }
    initiateMutation.mutate();
  }

  if (step === 'success') {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={[styles.successWrap, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.successIcon}>
            <Text style={styles.successIconText}>✅</Text>
          </View>
          <Text style={styles.successTitle}>Payment Verified!</Text>
          <Text style={styles.successAmount}>{formatAmount(fundedAmount)}</Text>
          <Text style={styles.successSub}>Added to your Tori Wallet</Text>
          <TouchableOpacity
            style={styles.doneBtn}
            onPress={() => router.replace('/(tabs)/wallet')}
          >
            <Text style={styles.doneBtnText}>Done</Text>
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
          <Text style={styles.headerTitle}>Add Money</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
          {step === 'amount' && (
            <>
              {/* Amount input */}
              <View style={styles.section}>
                <Text style={styles.label}>How much do you want to add?</Text>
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

              {/* Preset amounts */}
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Quick Add</Text>
                <View style={styles.grid}>
                  {PRESET_AMOUNTS_NGN.map((amt) => (
                    <TouchableOpacity
                      key={amt}
                      style={[
                        styles.chip,
                        amountNgn === String(amt) && styles.chipActive,
                      ]}
                      onPress={() => handleSelectPreset(amt)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          amountNgn === String(amt) && styles.chipTextActive,
                        ]}
                      >
                        ₦{amt.toLocaleString('en-NG')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Info */}
              {amountNgn && (
                <View style={styles.infoCard}>
                  <Text style={styles.infoLabel}>You will add</Text>
                  <Text style={styles.infoAmount}>{formatAmount(amountKobo)}</Text>
                </View>
              )}
            </>
          )}

          {step === 'pending' && (
            <View style={styles.section}>
              <View style={styles.pendingCard}>
                <Text style={styles.pendingIcon}>🔗</Text>
                <Text style={styles.pendingTitle}>Payment in Progress</Text>
                <Text style={styles.pendingText}>Browser opened for Paystack payment. Come back after paying.</Text>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Bottom CTA */}
        {step === 'amount' && (
          <View style={[styles.ctaBar, { paddingBottom: insets.bottom + 12 }]}>
            <TouchableOpacity
              style={[styles.ctaBtn, !amountValid && styles.ctaBtnDisabled]}
              onPress={handleInitiate}
              disabled={!amountValid || initiateMutation.isPending}
            >
              {initiateMutation.isPending ? (
                <ActivityIndicator size="small" color="#0D0D0D" />
              ) : (
                <Text style={styles.ctaBtnText}>Pay with Paystack</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {step === 'pending' && (
          <View style={[styles.ctaBar, { paddingBottom: insets.bottom + 12, gap: 8, flexDirection: 'row' }]}>
            <TouchableOpacity
              style={[styles.ctaBtn, styles.ctaBtnSecondary, { flex: 1 }]}
              onPress={() => {
                setStep('amount');
                setAmountNgn('');
                setPaymentUrl('');
                setReference('');
              }}
            >
              <Text style={styles.ctaBtnTextSecondary}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.ctaBtn, { flex: 1 }]}
              onPress={() => verifyMutation.mutate()}
              disabled={verifyMutation.isPending}
            >
              {verifyMutation.isPending ? (
                <ActivityIndicator size="small" color="#0D0D0D" />
              ) : (
                <Text style={styles.ctaBtnText}>I've Paid — Verify</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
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
  sectionLabel: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: '#555555',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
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
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 32,
    fontFamily: 'Syne_700Bold',
    paddingVertical: 16,
    marginLeft: 8,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flex: 1,
    minWidth: '30%',
    backgroundColor: '#1A1A1A',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  chipActive: { backgroundColor: '#00C896', borderColor: '#00C896' },
  chipText: { fontFamily: 'DMSans_600SemiBold', fontSize: 14, color: '#FFFFFF' },
  chipTextActive: { color: '#0D0D0D' },

  infoCard: {
    marginTop: 24,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#00C89630',
    padding: 20,
    alignItems: 'center',
  },
  infoLabel: { fontFamily: 'DMSans_400Regular', fontSize: 12, color: '#555555', marginBottom: 4 },
  infoAmount: { fontFamily: 'Syne_700Bold', fontSize: 28, color: '#00C896' },

  pendingCard: {
    marginTop: 40,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#FFAA0030',
    padding: 24,
    alignItems: 'center',
  },
  pendingIcon: { fontSize: 48, marginBottom: 12 },
  pendingTitle: { fontFamily: 'Syne_700Bold', fontSize: 18, color: '#FFFFFF', marginBottom: 8 },
  pendingText: { fontFamily: 'DMSans_400Regular', fontSize: 14, color: '#888888', textAlign: 'center', lineHeight: 20 },

  successWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#00C89620',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  successIconText: { fontSize: 40 },
  successTitle: { fontFamily: 'Syne_700Bold', fontSize: 24, color: '#FFFFFF', marginBottom: 12, textAlign: 'center' },
  successAmount: { fontFamily: 'Syne_700Bold', fontSize: 32, color: '#00C896', marginBottom: 4 },
  successSub: { fontFamily: 'DMSans_400Regular', fontSize: 14, color: '#888888', marginBottom: 32 },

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

  doneBtn: {
    backgroundColor: '#00C896',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 40,
  },
  doneBtnText: { fontFamily: 'DMSans_600SemiBold', fontSize: 16, color: '#0D0D0D' },
});
