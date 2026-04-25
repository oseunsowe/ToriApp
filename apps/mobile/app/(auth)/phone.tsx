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
import { ArrowLeft, FlaskConical, Lock, Phone } from 'lucide-react-native';
import { api } from '../../src/services/api';
import { saveTokens } from '../../src/services/keychain';
import { normalizePhone } from '../../src/utils/phone';
import { useAuthStore } from '../../src/stores/authStore';
import type { ApiResponse, Language } from '@toriapp/shared';

export default function PhoneScreen() {
  const insets = useSafeAreaInsets();
  const lang = useAuthStore((s) => s.language);
  const isPidgin = lang === 'pcm';
  const showSkipOtp = __DEV__ || process.env.EXPO_PUBLIC_ENABLE_SKIP_OTP === 'true';

  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function loginWithDevBackend() {
    const res = await api.post<ApiResponse<{
      accessToken: string;
      refreshToken: string;
      user: { id: string; username: string; displayName: string; avatarUrl?: string; language: string; phoneMasked: string };
    }>>('/auth/dev-login', {});

    const { accessToken, refreshToken, user } = res.data.data!;
    await saveTokens(accessToken, refreshToken);
    await useAuthStore.getState().login(accessToken, {
      ...user,
      language: (user.language ?? 'en') as Language,
    });
  }

  async function handleSendOtp() {
    setError('');
    const phoneWithPrefix = phone.startsWith('+') || phone.startsWith('0') ? phone : `+234${phone}`;
    const normalized = normalizePhone(phoneWithPrefix);

    if (!normalized) {
      setError(
        isPidgin
          ? 'E no look like correct Naija number. Try again.'
          : 'Please enter a valid Nigerian phone number.'
      );
      return;
    }

    setLoading(true);
    try {
      if (__DEV__) {
        await loginWithDevBackend();
        router.replace('/(tabs)/chats');
        return;
      }

      const res = await api.post<ApiResponse<{ phoneMasked: string; devOtp?: string }>>(
        '/auth/phone/request-otp',
        { phone: normalized }
      );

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

  async function handleDemoLogin() {
    setLoading(true);
    try {
      if (__DEV__) {
        await loginWithDevBackend();
        router.replace('/(tabs)/chats');
        return;
      }

      const res = await api.post<ApiResponse<{
        accessToken: string;
        refreshToken: string;
        user: { id: string; username: string; displayName: string; language: string; phoneMasked: string };
      }>>('/auth/dev-login', {});

      const { accessToken, refreshToken, user } = res.data.data!;
      await saveTokens(accessToken, refreshToken);
      await useAuthStore.getState().login(accessToken, {
        ...user,
        language: (user.language ?? 'en') as Language,
      });
      router.replace('/(tabs)/chats');
    } catch {
      setError('Demo login failed. Ensure backend API is running, then try again.');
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
        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <ArrowLeft size={22} color="#FFFFFF" strokeWidth={2.2} />
        </TouchableOpacity>

        <Text style={styles.headline}>
          {isPidgin ? 'Enter your number' : 'Enter your phone number'}
        </Text>
        <Text style={styles.subtext}>
          {isPidgin
            ? 'We go send OTP to this number with SMS.'
            : "We'll send a verification code to this number."}
        </Text>

        <View style={[styles.inputRow, error ? styles.inputRowError : null]}>
          <View style={styles.prefix}>
            <Phone size={18} color="#00C896" strokeWidth={2.1} />
            <Text style={styles.prefixCode}>+234</Text>
          </View>
          <View style={styles.divider} />
          <TextInput
            style={styles.input}
            placeholder="080 1234 5678"
            placeholderTextColor="#555555"
            value={phone}
            onChangeText={(value) => {
              setPhone(value);
              setError('');
            }}
            keyboardType="phone-pad"
            maxLength={15}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleSendOtp}
          />
        </View>

        {!!error && <Text style={styles.errorText}>{error}</Text>}

        <View style={styles.noteRow}>
          <Lock size={14} color="#666666" strokeWidth={2.2} />
          <Text style={styles.note}>
            {isPidgin
              ? 'We no go share your number with anybody.'
              : 'Your number is kept private and hashed on our servers.'}
          </Text>
        </View>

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
              <Text style={styles.btnText}>{isPidgin ? 'Send OTP' : 'Send Code'}</Text>
            )}
          </TouchableOpacity>

          {showSkipOtp && (
            <TouchableOpacity
              style={styles.demoBtnWrapper}
              onPress={handleDemoLogin}
              disabled={loading}
              activeOpacity={0.8}
            >
              <FlaskConical size={14} color="#00C896" strokeWidth={2.3} />
              <Text style={styles.demoBtnText}>Demo Login (Skip OTP)</Text>
            </TouchableOpacity>
          )}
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
    gap: 8,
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
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  note: {
    flex: 1,
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#666666',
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
  demoBtnWrapper: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#1A1A2E',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#00C896',
  },
  demoBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#00C896',
  },
});
