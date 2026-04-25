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
  ScrollView,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Camera, KeyRound, ShieldCheck } from 'lucide-react-native';
import { api } from '../../src/services/api';
import { useAuthStore } from '../../src/stores/authStore';
import { useEncryption } from '../../src/hooks/useEncryption';

export default function ProfileSetupScreen() {
  const insets = useSafeAreaInsets();
  const lang = useAuthStore((s) => s.language);
  const setUser = useAuthStore((s) => s.setUser);
  const currentUser = useAuthStore((s) => s.user);
  const isPidgin = lang === 'pcm';

  const { localPublicKey, isGenerating } = useEncryption();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ displayName?: string; username?: string }>({});

  function validate(): boolean {
    const validationErrors: typeof errors = {};

    if (!displayName.trim() || displayName.trim().length < 2) {
      validationErrors.displayName = isPidgin
        ? 'Enter your name (at least 2 letters)'
        : 'Display name must be at least 2 characters';
    }

    if (!username.trim() || username.trim().length < 3) {
      validationErrors.username = 'Username must be at least 3 characters';
    }

    if (!/^[a-z0-9_]+$/.test(username)) {
      validationErrors.username = 'Only lowercase letters, numbers, and underscores';
    }

    setErrors(validationErrors);
    return Object.keys(validationErrors).length === 0;
  }

  async function pickAvatar() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission needed',
        isPidgin
          ? 'We need access to your photos to set avatar.'
          : 'Camera roll permission is required to select a photo.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setAvatarUri(result.assets[0].uri);
    }
  }

  async function handleDone() {
    if (!validate()) return;
    setLoading(true);

    try {
      await api.post('/auth/setup-username', { username: username.trim() });
      await api.patch('/users/me', { displayName: displayName.trim() });

      if (avatarUri) {
        const formData = new FormData();
        formData.append('avatar', {
          uri: avatarUri,
          name: 'avatar.jpg',
          type: 'image/jpeg',
        } as any);
        await api.post('/users/me/avatar', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      if (currentUser) {
        setUser({
          ...currentUser,
          displayName: displayName.trim(),
          username: username.trim(),
        });
      }

      router.replace('/(tabs)/chats');
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message;
      if (msg?.includes('username')) {
        setErrors((state) => ({ ...state, username: msg }));
      } else {
        Alert.alert(
          isPidgin ? 'E no work' : 'Something went wrong',
          msg ?? (isPidgin ? 'Try again small time.' : 'Please try again.')
        );
      }
    } finally {
      setLoading(false);
    }
  }

  const initials = displayName.trim().slice(0, 2).toUpperCase() || '?';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: '#0D0D0D' }}
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.headline}>
          {isPidgin ? 'Set up your profile' : 'Set up your profile'}
        </Text>
        <Text style={styles.subtext}>
          {isPidgin ? 'Tell your padis who you be.' : 'This is how your contacts will see you.'}
        </Text>

        <TouchableOpacity style={styles.avatarWrap} onPress={pickAvatar} activeOpacity={0.8}>
          <View style={styles.avatar}>
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarInitials}>{initials}</Text>
            </View>
          </View>
          <View style={styles.avatarBadge}>
            <Camera size={14} color="#0D0D0D" strokeWidth={2.3} />
          </View>
        </TouchableOpacity>

        <View style={styles.field}>
          <Text style={styles.label}>{isPidgin ? 'Your name' : 'Display name'}</Text>
          <TextInput
            style={[styles.input, errors.displayName ? styles.inputError : null]}
            placeholder="E.g. Emeka Okafor"
            placeholderTextColor="#555555"
            value={displayName}
            onChangeText={(value) => {
              setDisplayName(value);
              setErrors((state) => ({ ...state, displayName: undefined }));
            }}
            maxLength={50}
          />
          {!!errors.displayName && <Text style={styles.errorText}>{errors.displayName}</Text>}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{isPidgin ? 'Username (@ handle)' : 'Username'}</Text>
          <View style={[styles.inputRow, errors.username ? styles.inputError : null]}>
            <Text style={styles.atSign}>@</Text>
            <TextInput
              style={styles.inputInner}
              placeholder="emeka_okafor"
              placeholderTextColor="#555555"
              value={username}
              onChangeText={(value) => {
                setUsername(value.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                setErrors((state) => ({ ...state, username: undefined }));
              }}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={30}
            />
          </View>
          {!!errors.username && <Text style={styles.errorText}>{errors.username}</Text>}
        </View>

        <View style={styles.keyStatus}>
          {isGenerating ? (
            <ActivityIndicator size="small" color="#00C896" />
          ) : localPublicKey ? (
            <ShieldCheck size={14} color="#00C896" strokeWidth={2.2} />
          ) : (
            <KeyRound size={14} color="#888888" strokeWidth={2.2} />
          )}
          <Text style={styles.keyStatusText}>
            {isGenerating
              ? 'Setting up your encryption keys...'
              : localPublicKey
              ? 'Encryption keys ready'
              : 'Preparing encryption...'}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.btn, (loading || isGenerating) && styles.btnDisabled]}
          onPress={handleDone}
          activeOpacity={0.8}
          disabled={loading || isGenerating}
        >
          {loading ? <ActivityIndicator color="#0D0D0D" /> : <Text style={styles.btnText}>Let&apos;s Go</Text>}
        </TouchableOpacity>

        <View style={{ height: insets.bottom + 24 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 24,
    paddingBottom: 24,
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
  avatarWrap: {
    alignSelf: 'center',
    marginBottom: 32,
    position: 'relative',
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderColor: '#00C896',
    overflow: 'hidden',
  },
  avatarPlaceholder: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: 'Syne_700Bold',
    fontSize: 32,
    color: '#00C896',
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#00C896',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: '#888888',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#2A2A2A',
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: '#FFFFFF',
  },
  inputError: {
    borderColor: '#FF4444',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#2A2A2A',
    paddingHorizontal: 16,
  },
  atSign: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 18,
    color: '#00C896',
    marginRight: 4,
  },
  inputInner: {
    flex: 1,
    paddingVertical: 14,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: '#FFFFFF',
  },
  errorText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#FF4444',
    marginTop: 6,
  },
  keyStatus: {
    marginBottom: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  keyStatusText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#555555',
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
