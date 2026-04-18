/**
 * OTP Verification screen
 * 6-digit code, 60s countdown, resend, auto-submit on complete
 * Dev mode: shows test OTP and auto-fill button
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../src/services/api';
import { saveTokens } from '../../src/services/keychain';
import { syncPushToken } from '../../src/services/notifications';
import { useAuthStore } from '../../src/stores/authStore';
import type { ApiResponse } from '@toriapp/shared';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 60;

interface VerifyResponse {
  accessToken: string;
  refreshToken: string;
  isNewUser: boolean;
  user: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
    language: string;
    phoneMasked: string;
  };
}

export default function OtpScreen() {
  const insets = useSafeAreaInsets();
  const { phone, phoneMasked, devOtp } = useLocalSearchParams<{
    phone: string;
    phoneMasked: string;
    devOtp?: string;
  }>();

  const lang = useAuthStore((s) => s.language);
  const login = useAuthStore((s) => s.login);
  const isPidgin = lang === 'pcm';

  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(RESEND_COOLDOWN);
  const inputRef = useRef<TextInput>(null);

  // Countdown timer
  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setTimeout(() => setResendTimer((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [resendTimer]);

  const verify = useCallback(
    async (code: string) => {
      if (code.length < OTP_LENGTH) return;
      setError('');
      setLoading(true);

      try {
        // Call API to verify OTP
        const res = await api.post<ApiResponse<VerifyResponse>>('/auth/phone/verify-otp', {
          phone,
          otp: code,
        });

        const { accessToken, refreshToken, isNewUser, user } = res.data.data!;

        // Save tokens to secure storage with proper error handling
        try {
          await saveTokens(accessToken, refreshToken);
          console.log('[OTP] ✓ Tokens saved to secure storage');
        } catch (tokenErr) {
          console.error('[OTP] Failed to save tokens:', tokenErr);
          setError(
            isPidgin
              ? 'We no fit save your login. Try again.'
              : 'Failed to save login. Please try again.'
          );
          setLoading(false);
          return;
        }

        // Save auth state to storage and update store
        await login(accessToken, {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          language: user.language as any,
          phoneMasked: user.phoneMasked,
        });

        // Register push token in background (non-blocking)
        syncPushToken().catch(() => undefined);

        // Wait for Zustand persist middleware to write to disk (100ms buffer)
        await new Promise((resolve) => setTimeout(resolve, 100));

        // Navigate to root which will redirect based on auth state
        // Root index will see isAuthenticated=true and send to /(tabs)/chats
        console.log('[OTP] ✓ OTP verified, navigating to root...');
        router.replace('/');
      } catch (err: any) {
        const msg = err?.response?.data?.error?.message;
        setError(
          msg ??
            (isPidgin
              ? 'Wrong code. Check am and try again.'
              : 'Incorrect code. Please try again.')
        );
        setOtp('');
        inputRef.current?.focus();
      } finally {
        setLoading(false);
      }
    },
    [phone, isPidgin, lang, phoneMasked, login]
  );

  // Auto-submit when OTP is complete (6 digits)
  useEffect(() => {
    if (otp.length === OTP_LENGTH && !loading) {
      verify(otp);
    }
  }, [otp, verify, loading]);

  function handleChange(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setOtp(digits);
    setError('');
    if (digits.length === OTP_LENGTH) verify(digits);
  }

  async function handleResend() {
    if (resendTimer > 0) return;
    try {
      await api.post('/auth/request-otp', { phone });
      setResendTimer(RESEND_COOLDOWN);
      setOtp('');
      setError('');
    } catch {
      // Silent — user can try again
    }
  }

  // Render OTP boxes from hidden input value
  const boxes = Array.from({ length: OTP_LENGTH }, (_, i) => otp[i] ?? '');

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <TouchableOpacity onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>←</Text>
      </TouchableOpacity>

      <Text style={styles.headline}>
        {isPidgin ? 'Enter the code 🔢' : 'Enter verification code'}
      </Text>
      <Text style={styles.subtext}>
        {isPidgin
          ? `We don send 6-digit code go ${phoneMasked}`
          : `We sent a 6-digit code to ${phoneMasked}`}
      </Text>

      {/* Dev Mode: Show Generated OTP Code */}
      {devOtp && (
        <View style={styles.devModeBox}>
          <Text style={styles.devModeLabel}>🧪 DEV TEST CODE</Text>
          <Text style={styles.devModeCode}>{devOtp.split('').join(' ')}</Text>
          <TouchableOpacity
            style={styles.devModeCopyBtn}
            onPress={() => {
              setOtp(devOtp);
              inputRef.current?.focus();
            }}
          >
            <Text style={styles.devModeCopyText}>Copy & Fill</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Hidden text input + visual OTP boxes */}
      <View style={styles.otpWrap}>
        <TextInput
          ref={inputRef}
          value={otp}
          onChangeText={handleChange}
          keyboardType="number-pad"
          maxLength={OTP_LENGTH}
          autoFocus
          style={styles.hiddenInput}
          caretHidden
        />
        <View style={styles.boxRow} pointerEvents="none">
          {boxes.map((digit, i) => (
            <View
              key={i}
              style={[
                styles.box,
                digit ? styles.boxFilled : null,
                error ? styles.boxError : null,
                otp.length === i && !error ? styles.boxActive : null,
              ]}
            >
              {loading && otp.length === OTP_LENGTH ? (
                i === 2 ? <ActivityIndicator size="small" color="#00C896" /> : null
              ) : (
                <Text style={styles.boxText}>{digit}</Text>
              )}
            </View>
          ))}
        </View>
      </View>

      {/* Error */}
      {!!error && <Text style={styles.errorText}>{error}</Text>}

      {/* Resend */}
      <View style={styles.resendRow}>
        <Text style={styles.resendLabel}>
          {isPidgin ? "You no receive am?" : "Didn't receive it?"}
        </Text>
        <TouchableOpacity onPress={handleResend} disabled={resendTimer > 0}>
          <Text style={[styles.resendBtn, resendTimer > 0 && styles.resendDisabled]}>
            {resendTimer > 0
              ? `Resend in ${resendTimer}s`
              : isPidgin
              ? 'Send again'
              : 'Resend'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
    paddingHorizontal: 24,
  },
  back: { marginBottom: 32 },
  backText: { color: '#FFFFFF', fontSize: 24 },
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
    marginBottom: 40,
    lineHeight: 20,
  },
  otpWrap: {
    position: 'relative',
    marginBottom: 16,
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: '100%',
    height: 64,
  },
  boxRow: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
  },
  box: {
    flex: 1,
    height: 60,
    borderRadius: 12,
    backgroundColor: '#1A1A1A',
    borderWidth: 1.5,
    borderColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: {
    borderColor: '#00C896',
  },
  boxActive: {
    borderColor: '#00C89680',
  },
  boxError: {
    borderColor: '#FF4444',
  },
  boxText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 22,
    color: '#FFFFFF',
  },
  errorText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: '#FF4444',
    marginBottom: 24,
    textAlign: 'center',
  },
  resendRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resendLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#666666',
  },
  resendBtn: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#00C896',
  },
  resendDisabled: {
    color: '#444444',
  },
  devModeBox: {
    marginVertical: 24,
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#1a2e1a',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#00C853',
    gap: 12,
  },
  devModeLabel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    color: '#00C853',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  devModeCode: {
    fontFamily: 'Courier New',
    fontSize: 24,
    color: '#00C853',
    textAlign: 'center',
    letterSpacing: 8,
  },
  devModeCopyBtn: {
    backgroundColor: '#00C853',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  devModeCopyText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: '#0D0D0D',
  },
});
