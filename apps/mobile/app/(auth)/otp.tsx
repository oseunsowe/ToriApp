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
import { ArrowLeft, FlaskConical } from 'lucide-react-native';
import { api } from '../../src/services/api';
import { saveTokens } from '../../src/services/keychain';
import { syncPushToken } from '../../src/services/notifications';
import { useAuthStore } from '../../src/stores/authStore';
import type { ApiResponse, Language } from '@toriapp/shared';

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
  const canSkipOtp = __DEV__;

  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(RESEND_COOLDOWN);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setTimeout(() => setResendTimer((timer) => timer - 1), 1000);
    return () => clearTimeout(id);
  }, [resendTimer]);

  const verify = useCallback(
    async (code: string) => {
      if (code.length < OTP_LENGTH) return;
      setError('');
      setLoading(true);

      try {
        const res = await api.post<ApiResponse<VerifyResponse>>('/auth/phone/verify-otp', {
          phone,
          otp: code,
        });

        const { accessToken, refreshToken, user } = res.data.data!;
        await saveTokens(accessToken, refreshToken);

        await login(accessToken, {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          language: user.language as Language,
          phoneMasked: user.phoneMasked,
        });

        syncPushToken().catch(() => undefined);
        router.replace('/(tabs)/chats');
      } catch (err: any) {
        const msg = err?.response?.data?.error?.message;
        setError(
          msg ??
            (isPidgin ? 'Wrong code. Check am and try again.' : 'Incorrect code. Please try again.')
        );
        setOtp('');
        inputRef.current?.focus();
      } finally {
        setLoading(false);
      }
    },
    [phone, login, isPidgin]
  );

  const handleSkipOtp = useCallback(async () => {
    if (!canSkipOtp || loading) return;
    setError('');

    if (devOtp) {
      verify(devOtp);
      return;
    }

    setLoading(true);
    try {
      const devAccessToken = 'dev-skip-access-token';
      const devRefreshToken = 'dev-skip-refresh-token';
      await saveTokens(devAccessToken, devRefreshToken);

      await login(devAccessToken, {
        id: `dev-${String(phone ?? 'user')}`,
        username: 'dev-user',
        displayName: 'Dev User',
        language: (lang ?? 'en') as Language,
        phoneMasked: String(phoneMasked ?? phone ?? '08000000000'),
      });

      syncPushToken().catch(() => undefined);
      router.replace('/(tabs)/chats');
    } catch {
      setError(isPidgin ? 'Skip no work. Try again.' : 'Skip failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [canSkipOtp, loading, devOtp, verify, phone, phoneMasked, lang, login, isPidgin]);

  useEffect(() => {
    if (otp.length === OTP_LENGTH && !loading) verify(otp);
  }, [otp, verify, loading]);

  function handleChange(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setOtp(digits);
    setError('');
  }

  async function handleResend() {
    if (resendTimer > 0) return;
    try {
      await api.post('/auth/phone/request-otp', { phone });
      setResendTimer(RESEND_COOLDOWN);
      setOtp('');
      setError('');
    } catch {
      setError(isPidgin ? 'Resend no work now.' : 'Unable to resend code right now.');
    }
  }

  const boxes = Array.from({ length: OTP_LENGTH }, (_, index) => otp[index] ?? '');

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <TouchableOpacity onPress={() => router.back()} style={styles.back}>
        <ArrowLeft size={22} color="#FFFFFF" strokeWidth={2.2} />
      </TouchableOpacity>

      <Text style={styles.headline}>{isPidgin ? 'Enter the code' : 'Enter verification code'}</Text>
      <Text style={styles.subtext}>
        {isPidgin ? `We don send 6-digit code go ${phoneMasked}` : `We sent a 6-digit code to ${phoneMasked}`}
      </Text>

      {devOtp && (
        <View style={styles.devModeBox}>
          <View style={styles.devModeHeader}>
            <FlaskConical size={14} color="#00C853" strokeWidth={2.2} />
            <Text style={styles.devModeLabel}>Dev Test Code</Text>
          </View>
          <Text style={styles.devModeCode}>{devOtp.split('').join(' ')}</Text>
          <View style={styles.devModeButtons}>
            <TouchableOpacity
              style={[styles.devModeCopyBtn, { flex: 1 }]}
              onPress={() => {
                setOtp(devOtp);
                inputRef.current?.focus();
              }}
            >
              <Text style={styles.devModeCopyText}>Copy and Fill</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.devModeSkipBtn, { flex: 1 }]}
              onPress={handleSkipOtp}
              disabled={loading}
            >
              <Text style={styles.devModeSkipText}>Skip OTP</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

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
          {boxes.map((digit, index) => (
            <View
              key={index}
              style={[
                styles.box,
                digit ? styles.boxFilled : null,
                error ? styles.boxError : null,
                otp.length === index && !error ? styles.boxActive : null,
              ]}
            >
              {loading && otp.length === OTP_LENGTH ? (
                index === 2 ? <ActivityIndicator size="small" color="#00C896" /> : null
              ) : (
                <Text style={styles.boxText}>{digit}</Text>
              )}
            </View>
          ))}
        </View>
      </View>

      {!!error && <Text style={styles.errorText}>{error}</Text>}

      <View style={styles.resendRow}>
        <Text style={styles.resendLabel}>{isPidgin ? 'You no receive am?' : "Didn't receive it?"}</Text>
        <TouchableOpacity onPress={handleResend} disabled={resendTimer > 0}>
          <Text style={[styles.resendBtn, resendTimer > 0 && styles.resendDisabled]}>
            {resendTimer > 0 ? `Resend in ${resendTimer}s` : isPidgin ? 'Send again' : 'Resend'}
          </Text>
        </TouchableOpacity>
      </View>

      {canSkipOtp && (
        <TouchableOpacity style={styles.skipOtpBtn} onPress={handleSkipOtp} disabled={loading}>
          <Text style={styles.skipOtpText}>Skip OTP (Dev)</Text>
        </TouchableOpacity>
      )}
    </View>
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
    alignSelf: 'flex-start',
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
    backgroundColor: '#1A2E1A',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#00C853',
    gap: 12,
  },
  devModeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  devModeButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  devModeSkipBtn: {
    backgroundColor: '#FF6B6B',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  devModeSkipText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  skipOtpBtn: {
    marginTop: 18,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#3A3A3A',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  skipOtpText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: '#BBBBBB',
  },
});
