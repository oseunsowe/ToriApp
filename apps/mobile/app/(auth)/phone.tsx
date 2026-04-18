/**
 * Phone Number Entry screen
 * +234 prefix, Nigerian number validation, sends OTP
 */
import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/services/api';
import { normalizePhone, isValidNigerianPhone } from '../../src/utils/phone';
import { useAuthStore } from '../../src/stores/authStore';
import type { ApiResponse } from '@toriapp/shared';

export default function PhoneScreen() {
  const insets = useSafeAreaInsets();
  const lang = useAuthStore((s) => s.language);
  const isPidgin = lang === 'pcm';

  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSendOtp() {
    setError('');
    const normalized = normalizePhone(phone);

    if (!normalized || !isValidNigerianPhone(phone)) {
      setError(
        isPidgin
          ? 'E no look like correct naija number. Try again.'
          : 'Please enter a valid Nigerian phone number.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await api.post<ApiResponse<{ phoneMasked: string; devOtp?: string }>>('/auth/phone/request-otp', {
        phone: normalized,
      });

      // Navigate to OTP screen passing masked phone and dev OTP code (if available)
      const devOtp = res.data.data?.devOtp;
      router.push({
        pathname: '/(auth)/otp',
        params: {
          phone: normalized,
          phoneMasked: res.data.data?.phoneMasked ?? normalized,
          ...(devOtp ? { devOtp } : {}),
        },
      });
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message;
      setError(
        msg ??
          (isPidgin
            ? 'Something do. Try again small time.'
            : 'Something went wrong. Please try again.')
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, backgroundColor: '#0D0D0D' }}
    >
      <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
        {/* Back */}
        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>

        <Text style={styles.headline}>
          {isPidgin ? 'Enter your number 📱' : 'Enter your phone number'}
        </Text>
        <Text style={styles.subtext}>
          {isPidgin
            ? 'We go send OTP to this number. Normal SMS ting.'
            : "We'll send a verification code to this number."}
        </Text>

        {/* Phone input */}
        <View style={[styles.inputRow, error ? styles.inputRowError : null]}>
          <View style={styles.prefix}>
            <Text style={styles.prefixFlag}>🇳🇬</Text>
            <Text style={styles.prefixCode}>+234</Text>
          </View>
          <View style={styles.divider} />
          <TextInput
            style={styles.input}
            placeholder={isPidgin ? '080 1234 5678' : '080 1234 5678'}
            placeholderTextColor="#555555"
            value={phone}
            onChangeText={(t) => {
              setPhone(t);
              setError('');
            }}
            keyboardType="phone-pad"
            maxLength={15}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleSendOtp}
          />
        </View>

        {/* Error */}
        {!!error && <Text style={styles.errorText}>{error}</Text>}

        {/* Note */}
        <Text style={styles.note}>
          {isPidgin
            ? '🔒 We no go share your number with anybody'
            : '🔒 Your number is kept private and hashed on our servers'}
        </Text>

        <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleSendOtp}
            activeOpacity={0.8}
            disabled={loading || phone.length < 7}
          >
            {loading ? (
              <ActivityIndicator color="#0D0D0D" />
            ) : (
              <Text style={styles.btnText}>
                {isPidgin ? 'Send OTP' : 'Send Code'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
    paddingHorizontal: 24,
  },
  back: {
    marginBottom: 32,
  },
  backText: {
    color: '#FFFFFF',
    fontSize: 24,
  },
  headline: {
    fontFamily: 'Syne_700Bold',
    fontSize: 24,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#888888',
    marginBottom: 32,
    lineHeight: 20,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#2A2A2A',
    overflow: 'hidden',
    marginBottom: 12,
  },
  inputRowError: {
    borderColor: '#FF4444',
  },
  prefix: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 16,
    gap: 6,
  },
  prefixFlag: {
    fontSize: 18,
  },
  prefixCode: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#FFFFFF',
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: '#2A2A2A',
  },
  input: {
    flex: 1,
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 16,
    letterSpacing: 1,
  },
  errorText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#FF4444',
    marginBottom: 16,
  },
  note: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#555555',
    marginTop: 8,
    lineHeight: 18,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 24,
    right: 24,
  },
  btn: {
    backgroundColor: '#00C896',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#0D0D0D',
  },
});
