/**
 * Delete Account flow — 7-day grace period, PIN + biometric confirmation
 */
import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../../src/services/api';
import { useBiometric, biometricLabel } from '../../../src/hooks/useBiometric';
import { useAuthStore } from '../../../src/stores/authStore';
import { clearTokens } from '../../../src/services/keychain';

export default function DeleteAccountScreen() {
  const insets = useSafeAreaInsets();
  const { authenticate, biometricType } = useBiometric();
  const logout = useAuthStore((s) => s.logout);

  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'confirm' | 'pin' | 'biometric' | 'done'>('confirm');

  async function handleContinueToPin() {
    setStep('pin');
  }

  async function handlePinSubmit() {
    if (pin.length < 4) return;
    setStep('biometric');

    const ok = await authenticate(`Confirm deletion with ${biometricLabel(biometricType)}`);
    if (!ok) {
      setStep('pin');
      Alert.alert('Authentication failed', 'Please try again');
      return;
    }

    await submitDeletion();
  }

  async function submitDeletion() {
    setLoading(true);
    try {
      await api.post('/privacy/delete-account', { pin });
      setStep('done');
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message;
      Alert.alert('Error', msg ?? 'Something went wrong. Please try again.');
      setStep('pin');
    } finally {
      setLoading(false);
    }
  }

  async function handleDoneLogout() {
    await clearTokens();
    logout();
    router.replace('/(auth)');
  }

  if (step === 'done') {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.doneWrap}>
          <Text style={styles.doneIcon}>✅</Text>
          <Text style={styles.doneTitle}>Deletion Scheduled</Text>
          <Text style={styles.doneText}>
            Your account will be permanently deleted in 7 days. Your wallet balance will be
            returned before deletion. You can cancel within 7 days by logging back in.
          </Text>
          <Text style={styles.doneNote}>
            A cryptographic deletion certificate will be issued upon completion.
          </Text>
          <TouchableOpacity style={styles.btn} onPress={handleDoneLogout}>
            <Text style={styles.btnText}>Logout Now</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Delete Account</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        {step === 'confirm' && (
          <>
            <Text style={styles.warningIcon}>⚠️</Text>
            <Text style={styles.title}>Are you absolutely sure?</Text>
            <Text style={styles.bodyText}>
              Deleting your account will:
            </Text>

            <View style={styles.listCard}>
              {[
                '✅ Return your Tori Wallet balance first',
                '🗑️ Delete all your messages from our servers',
                '🗑️ Remove you from all groups',
                '🗑️ Delete your profile, stories, and Group Piggy records',
                '🔑 Issue a cryptographic deletion certificate',
                '⏳ Take 7 days to complete (cancelable)',
              ].map((item, i) => (
                <Text key={i} style={styles.listItem}>{item}</Text>
              ))}
            </View>

            <Text style={styles.importantNote}>
              This action is reversible within 7 days. After that, deletion is permanent and
              cannot be undone.
            </Text>

            <TouchableOpacity
              style={styles.btnRed}
              onPress={handleContinueToPin}
            >
              <Text style={styles.btnRedText}>I Understand — Continue</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.btnOutline}
              onPress={() => router.back()}
            >
              <Text style={styles.btnOutlineText}>Cancel, Keep My Account</Text>
            </TouchableOpacity>
          </>
        )}

        {(step === 'pin' || step === 'biometric') && (
          <>
            <Text style={styles.warningIcon}>🔒</Text>
            <Text style={styles.title}>Confirm with PIN</Text>
            <Text style={styles.bodyText}>
              Enter your account PIN to confirm this action.
            </Text>

            <TextInput
              style={styles.pinInput}
              value={pin}
              onChangeText={setPin}
              placeholder="••••••"
              placeholderTextColor="#555555"
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              autoFocus
            />

            <TouchableOpacity
              style={[styles.btnRed, (loading || pin.length < 4) && styles.btnDisabled]}
              onPress={handlePinSubmit}
              disabled={loading || pin.length < 4}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.btnRedText}>
                  Confirm with {biometricLabel(biometricType)}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.btnOutline} onPress={() => setStep('confirm')}>
              <Text style={styles.btnOutlineText}>Go Back</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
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
    color: '#FF4444',
    textAlign: 'center',
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 32,
    gap: 16,
  },
  warningIcon: { fontSize: 48, textAlign: 'center' },
  title: {
    fontFamily: 'Syne_700Bold',
    fontSize: 22,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  bodyText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#888888',
    lineHeight: 22,
  },
  listCard: {
    backgroundColor: '#111111',
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  listItem: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#CCCCCC',
    lineHeight: 20,
  },
  importantNote: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#FFAA00',
    lineHeight: 20,
    borderLeftWidth: 3,
    borderLeftColor: '#FFAA00',
    paddingLeft: 12,
  },
  pinInput: {
    backgroundColor: '#1A1A1A',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FF444450',
    paddingHorizontal: 20,
    paddingVertical: 16,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 24,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 8,
  },
  btnRed: {
    backgroundColor: '#FF4444',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  btnRedText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#FFFFFF',
  },
  btnOutline: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#00C896',
  },
  btnOutlineText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#00C896',
  },
  btnDisabled: {
    opacity: 0.4,
  },

  // Done screen
  doneWrap: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 80,
    alignItems: 'center',
    gap: 16,
  },
  doneIcon: { fontSize: 56 },
  doneTitle: {
    fontFamily: 'Syne_700Bold',
    fontSize: 24,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  doneText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#888888',
    lineHeight: 22,
    textAlign: 'center',
  },
  doneNote: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#555555',
    textAlign: 'center',
    lineHeight: 18,
  },
  btn: {
    backgroundColor: '#00C896',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 32,
    marginTop: 16,
  },
  btnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#0D0D0D',
  },
});
